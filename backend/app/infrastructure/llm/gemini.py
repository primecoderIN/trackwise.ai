"""The Gemini adapter: Google's Gemini answering the core/llm language-model port (infrastructure, adapter).

The only code that calls Google's SDK. It sends each request (with our timeout, retry, and ordered multi-model
fallback rules), turns every SDK failure into LlmError, and reads streamed answers. The wire format lives in
gemini_wire.py and model-chain parsing/classification in gemini_models.py. Swapping providers means writing another
adapter like this one.

An LlmError raised here carries Google's own words, a plain string: they reach the server log, never a person
(D180: web/problems.py and the AG-UI stream send a generic text instead).

The composition root (bootstrap.py) builds one GeminiModel with the API key and model chain from the settings
and injects it; nothing else imports this file.
"""

import logging
import threading
from collections.abc import Callable, Iterator, Sequence
from typing import Any

from google import genai
from google.genai import types
from pydantic import SecretStr

from app.core.llm.messages import Message, ReasoningEffort, ToolSpec, Usage
from app.core.llm.port import Attachment, LlmError
from app.infrastructure.llm.gemini_models import parse_model_chain, should_try_next_model
from app.infrastructure.llm.gemini_wire import EventType, StepAssembler, to_declaration, to_input, to_steps

logger = logging.getLogger(__name__)

# The SDK's defaults (5 attempts, waits of up to 60 s) can leave a request hanging for many minutes while
# Gemini is down. Give up on an attempt after 60 s and try at most twice. 60 s, not less: a function-calling
# step can take 20-30 s while the model thinks.
TIMEOUT_MS = 60_000
TIMEOUT_SECONDS = TIMEOUT_MS / 1000
ATTEMPTS = 2
# Retry only transient gateway/server errors without unbounded Retry-After waits. Never retry 429 or 503 inside
# the SDK: google-genai sleeps for the full server Retry-After header on both with no upper cap. Instead,
# GeminiModel immediately fails over to the next configured fallback model when available.
RETRY_STATUS_CODES = (500, 502, 504)
JSON_MIME_TYPE = "application/json"

# Say exactly what to fix, instead of letting a vague SDK error surface later.
MISSING_KEY = "GEMINI_API_KEY is not set. Add it to .env in the project folder (see .env.example)."
MISSING_MODEL = "GEMINI_MODEL is not set. Add it to .env in the project folder (see .env.example)."
NO_TEXT = "Gemini returned no text."
STREAM_FAILED = "Gemini reported an error."
STREAM_INCOMPLETE = "Gemini stream ended before completion."

# Makes the SDK client from an API key. Replaceable, so the adapter can run against a fake client.
ClientFactory = Callable[[str], genai.Client]
StreamOpener = Callable[[str], Any]


def new_client(api_key: str) -> genai.Client:
    """A Gemini client with SpendWise's timeout and retry rules: GeminiModel's default client factory."""
    # The key is passed explicitly because the SDK would silently prefer GOOGLE_API_KEY over GEMINI_API_KEY
    # if both happened to be set on this machine.
    return genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(
            timeout=TIMEOUT_MS,
            retry_options=types.HttpRetryOptions(attempts=ATTEMPTS, http_status_codes=list(RETRY_STATUS_CODES)),
        ),
    )


class GeminiModel:
    """The language-model port (port.py), answered by Gemini with ordered multi-model failover.

    Built once by the composition root. Supports a primary model plus any number of ordered fallback models (via
    `fallback_models` or a comma-separated `model` string). When a model returns a transient/capacity error such as
    503 or 429, the adapter immediately tries the next model in the chain.
    """

    def __init__(
        self,
        api_key: SecretStr | None,
        model: str | None,
        client_factory: ClientFactory = new_client,
        *,
        fallback_models: str | Sequence[str] | None = None,
    ) -> None:
        """Remember the key, ordered model chain, and client factory; nothing is connected until first use."""
        self._api_key = api_key
        self._models = parse_model_chain(model, fallback_models)
        self._client_factory = client_factory
        self._client: genai.Client | None = None
        # Requests run in parallel worker threads: only one of them may make the shared client.
        self._client_lock = threading.Lock()

    @property
    def models(self) -> tuple[str, ...]:
        """The ordered Gemini models tried on each call (primary first, followed by fallbacks)."""
        return self._models

    def ask_for_json(
        self, prompt: str, schema: dict[str, Any], system_instruction: str, attachments: Sequence[Attachment] = ()
    ) -> str:
        """Structured output: Gemini's answer as JSON text shaped by `schema`, failing over across configured models."""
        request: dict[str, Any] = {
            "input": to_input(prompt, attachments),
            "system_instruction": system_instruction,
            "response_format": {"type": "text", "mime_type": JSON_MIME_TYPE, "schema": schema},
        }
        models = self._require_models()
        for index, model_name in enumerate(models):
            try:
                interaction = self._create_for(model_name, **request)
                usage = getattr(interaction, "usage", None)
                if usage is not None:
                    logger.info(
                        "structured call (%s) tokens: %s in, %s out",
                        model_name,
                        getattr(usage, "total_input_tokens", None),
                        getattr(usage, "total_output_tokens", None),
                    )
                if not interaction.output_text:
                    raise LlmError(NO_TEXT)
                return interaction.output_text
            except LlmError as exc:
                if index + 1 < len(models) and should_try_next_model(exc):
                    logger.warning(
                        "Gemini model %s failed (%s); falling back to %s", model_name, exc, models[index + 1]
                    )
                    continue
                raise
        raise RuntimeError(MISSING_MODEL)  # pragma: no cover

    def stream_with_tools(
        self,
        history: list[Message],
        tools: list[ToolSpec],
        system_instruction: str,
        effort: ReasoningEffort | None = None,
    ) -> GeminiStream:
        """One step of a tool-using conversation, streamed with automatic failover across configured models."""
        request: dict[str, Any] = {
            "input": to_steps(history),
            "tools": [to_declaration(tool) for tool in tools],
            "system_instruction": system_instruction,
        }
        if effort:
            request["generation_config"] = {"thinking_level": effort.value}
        models = self._require_models()

        def open_stream(model_name: str) -> Any:
            return self._create_for(model_name, stream=True, **request)

        active_model, events, remaining = _open_first_stream(models, open_stream)
        return GeminiStream(events, model_used=active_model, remaining_models=remaining, open_stream=open_stream)

    def _require_models(self) -> tuple[str, ...]:
        """Return the configured model chain, ensuring both API key and at least one model are set."""
        self._shared_client()
        if not self._models:
            raise RuntimeError(MISSING_MODEL)
        return self._models

    def _shared_client(self) -> genai.Client:
        """The client, made on first use and then reused. Raises RuntimeError if there's no API key."""
        with self._client_lock:
            if self._client is None:
                if self._api_key is None:
                    raise RuntimeError(MISSING_KEY)
                self._client = self._client_factory(self._api_key.get_secret_value())
            return self._client

    def close(self) -> None:
        """Close the shared Gemini client's HTTP pool on app shutdown."""
        with self._client_lock:
            client, self._client = self._client, None
        if client is not None and hasattr(client, "close"):
            client.close()

    def _create_for(self, model_name: str, **request: Any) -> Any:
        """Send one request to Gemini using `model_name`. Raises LlmError if the SDK call fails."""
        client = self._shared_client()
        try:
            return client.interactions.create(
                model=model_name,
                store=False,
                automatic_continuation=False,
                timeout=TIMEOUT_SECONDS,
                **request,
            )
        except Exception as exc:
            raise LlmError(str(exc)) from exc


def _open_first_stream(models: tuple[str, ...], open_stream: StreamOpener) -> tuple[str, Any, tuple[str, ...]]:
    """Open the first working model stream from `models`, returning `(active_model, events, remaining_models)`."""
    for index, model_name in enumerate(models):
        try:
            return model_name, open_stream(model_name), models[index + 1 :]
        except LlmError as exc:
            if index + 1 < len(models) and should_try_next_model(exc):
                logger.warning("Gemini model %s failed (%s); falling back to %s", model_name, exc, models[index + 1])
                continue
            raise
    raise RuntimeError(MISSING_MODEL)  # pragma: no cover


class GeminiStream:
    """One Gemini response, streamed: the port's LlmStream, with pre-output mid-stream failover across models."""

    def __init__(
        self,
        events: Any,
        *,
        model_used: str = "",
        remaining_models: tuple[str, ...] = (),
        open_stream: StreamOpener | None = None,
    ) -> None:
        """Wrap the active stream plus optional remaining fallback models for pre-output SSE errors."""
        self._events = events
        self.model_used = model_used
        self._remaining = remaining_models
        self._open_stream = open_stream
        self.text = ""
        self.messages: list[Message] = []
        self.usage = Usage()
        self._completed = False

    def __iter__(self) -> Iterator[str]:
        """Yield text chunks as they arrive; seamlessly fail over if an error arrives before any text is yielded."""
        current_model, current_events, remaining = self.model_used, self._events, self._remaining
        while True:
            assembler = StepAssembler()
            self._completed = False
            self.text = ""
            self.messages = []
            self.usage = Usage()
            yielded_any = False
            try:
                with current_events:
                    for event in current_events:
                        piece = self._read(event, assembler)
                        if piece is not None:
                            yielded_any = True
                            self.text += piece
                            yield piece
                if not self._completed:
                    raise LlmError(STREAM_INCOMPLETE)
                self.model_used = current_model
                self.messages = assembler.messages()
                return
            except Exception as exc:
                error = exc if isinstance(exc, LlmError) else LlmError(str(exc))
                can_failover = (
                    not yielded_any
                    and bool(remaining)
                    and self._open_stream is not None
                    and should_try_next_model(error)
                )
                if not can_failover:
                    if isinstance(exc, LlmError):
                        raise
                    raise error from exc
                logger.warning(
                    "Gemini model %s failed before output (%s); falling back to %s",
                    current_model,
                    error,
                    remaining[0],
                )
                assert self._open_stream is not None
                current_model, current_events, remaining = _open_first_stream(remaining, self._open_stream)

    def _read(self, event: Any, assembler: StepAssembler) -> str | None:
        """Take in one streamed event. Returns text of the answer to pass on, or None."""
        match getattr(event, "event_type", None):
            case EventType.STEP_START:
                assembler.start(event.index, event.step.model_dump())
            case EventType.STEP_DELTA:
                return assembler.add(event.index, event.delta)
            case EventType.COMPLETED:
                self._completed = True
                usage = event.interaction.usage
                if usage is not None:
                    self.usage = Usage(input_tokens=usage.total_input_tokens, output_tokens=usage.total_output_tokens)
            case EventType.ERROR:
                raise LlmError(event.error.message if event.error else STREAM_FAILED)
        return None
