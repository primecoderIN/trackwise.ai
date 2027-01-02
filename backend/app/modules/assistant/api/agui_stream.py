"""The AG-UI adapter's output side: POST /agent's events, translated from the use cases' AgentEvents.

Adapter layer. Translates domain `AgentEvent` items into AG-UI SSE events (`TEXT_MESSAGE_*`, `TOOL_CALL_*`,
`STATE_SNAPSHOT` with `dataVersion` and `changedScopes`, `CUSTOM` `"a2ui"`, `CUSTOM` `"ui_effect"`, and `RUN_ERROR`).
"""

import json
import logging
from collections.abc import Iterator
from datetime import date
from typing import assert_never
from uuid import uuid4

from ag_ui.core import (
    BaseEvent,
    CustomEvent,
    RunErrorEvent,
    RunFinishedEvent,
    RunStartedEvent,
    StateSnapshotEvent,
    TextMessageContentEvent,
    TextMessageEndEvent,
    TextMessageStartEvent,
    ToolCallArgsEvent,
    ToolCallEndEvent,
    ToolCallResultEvent,
    ToolCallStartEvent,
)

from app.core.clock import DEFAULT_TIMEZONE
from app.core.errors import AppError, ExternalServiceError
from app.core.i18n import Language, text
from app.core.money import DEFAULT_USER_CURRENCY
from app.modules.assistant import a2ui
from app.modules.assistant.agent.events import (
    AgentEvent,
    ApprovalRequested,
    FormRequested,
    TextDelta,
    ToolFinished,
    ToolIntent,
    ToolStarted,
    TurnFinished,
    UiEffectRequested,
)
from app.modules.assistant.api.agui_request import APPROVE_ACTIONS, AgentRequest
from app.modules.assistant.api.chip_labels import labels_for, task_detail
from app.modules.assistant.api.protocol import (
    STATE_CHANGED_SCOPES,
    STATE_DATA_VERSION,
    CustomEventName,
    DataScopeName,
    MetadataKey,
    UiEffectKind,
)
from app.modules.assistant.application.assistant import Assistant
from app.modules.assistant.i18n import ChatText

logger = logging.getLogger(__name__)

ASSISTANT_ROLE = "assistant"
NO_TOOL_CONTENT = ""

# Maps mutating MCP tool names to the frontend TanStack Query scopes they invalidate.
_TOOL_SCOPES: dict[str, tuple[str, ...]] = {
    "set_budget": (DataScopeName.BUDGETS.value,),
    "remove_budget": (DataScopeName.BUDGETS.value,),
    "update_account_preferences": (DataScopeName.ACCOUNT.value,),
    "revoke_access_token": (DataScopeName.ACCESS_TOKENS.value,),
}


def register_tool_scopes(tool_name: str, *scopes: DataScopeName) -> None:
    """Register which frontend `DataScopeName` caches a mutating tool invalidates."""
    _TOOL_SCOPES[tool_name] = tuple(scope.value for scope in scopes)


def _scopes_for(event: ToolFinished) -> list[str]:
    """Resolve the `changedScopes` list for a mutating `ToolFinished` event."""
    if event.changed_scopes:
        return list(event.changed_scopes)
    if event.name in _TOOL_SCOPES:
        return list(_TOOL_SCOPES[event.name])
    if "split" in event.name or "settlement" in event.name or "invite" in event.name:
        if isinstance(event.data, dict) and event.data.get("recorded_personal_expense"):
            return [DataScopeName.SPLITS.value, DataScopeName.EXPENSES.value]
        return [DataScopeName.SPLITS.value]
    return [DataScopeName.EXPENSES.value]


def _events_for(
    request: AgentRequest,
    owner_id: int,
    assistant: Assistant,
    today: date,
    language: Language,
    *,
    timezone: str = DEFAULT_TIMEZONE,
    default_currency: str = DEFAULT_USER_CURRENCY,
    display_currency: str = DEFAULT_USER_CURRENCY,
) -> Iterator[AgentEvent]:
    """Dispatch the checked run to `decide`, `read_receipt`, or `run_turn`."""
    thread = request.thread_id
    if request.decision is not None:
        approved = request.decision.name in APPROVE_ACTIONS
        return assistant.decide(
            owner_id,
            thread,
            request.decision.surface_id,
            approved=approved,
            language=language,
            timezone=timezone,
            default_currency=default_currency,
            display_currency=display_currency,
        )
    assert request.text is not None
    if request.receipt_id is not None:
        return assistant.read_receipt(
            owner_id,
            thread,
            request.receipt_id,
            request.text,
            today,
            language,
            timezone=timezone,
            default_currency=default_currency,
            display_currency=display_currency,
        )
    return assistant.run_turn(
        owner_id,
        thread,
        request.text,
        today,
        language,
        is_user_text=not request.is_form_submission,
        timezone=timezone,
        default_currency=default_currency,
        display_currency=display_currency,
        ui_context=request.ui_context,
    )


class _Writer:
    """Turns `AgentEvent` items into AG-UI events, tracking open text messages and `dataVersion`."""

    def __init__(self, data_version: int, language: Language) -> None:
        self.text_id: str | None = None
        self.data_version = data_version
        self.language = language

    def close_text(self) -> Iterator[BaseEvent]:
        """End the open text message, if there is one."""
        if self.text_id is not None:
            yield TextMessageEndEvent(message_id=self.text_id)
            self.text_id = None

    def write(self, event: AgentEvent) -> Iterator[BaseEvent]:
        """The AG-UI events for one agent event (none for TurnFinished)."""
        match event:
            case TextDelta(text=piece):
                if self.text_id is None:
                    self.text_id = uuid4().hex
                    yield TextMessageStartEvent(message_id=self.text_id, role=ASSISTANT_ROLE)
                yield TextMessageContentEvent(message_id=self.text_id, delta=piece)
            case ToolStarted():
                yield from self.close_text()
                labels = labels_for(event.name, event.intent, self.language)
                yield ToolCallStartEvent(
                    tool_call_id=event.call_id,
                    tool_call_name=event.name,
                    metadata={MetadataKey.LABELS: labels.model_dump()},
                )
                yield ToolCallArgsEvent(tool_call_id=event.call_id, delta=json.dumps(event.arguments))
                yield ToolCallEndEvent(tool_call_id=event.call_id)
            case ToolFinished():
                yield from self._tool_finished(event)
            case ApprovalRequested(approval_id=approval_id, payload=payload):
                card = a2ui.approval_card(approval_id, payload, self.language)
                yield CustomEvent(name=CustomEventName.A2UI, value=card.to_json())
            case FormRequested(form=form, source=source):
                yield CustomEvent(
                    name=CustomEventName.A2UI, value=form.to_json(), metadata={MetadataKey.SOURCE: source}
                )
            case UiEffectRequested(effect=effect):
                yield CustomEvent(name=CustomEventName.UI_EFFECT, value=effect)
            case TurnFinished():
                pass
            case _:
                assert_never(event)

    def _tool_finished(self, event: ToolFinished) -> Iterator[BaseEvent]:
        """Emit `TOOL_CALL_RESULT`, optional `STATE_SNAPSHOT`, live language sync effect, and optional A2UI card."""
        metadata: dict[str, object] = {MetadataKey.OK: event.ok}
        if event.task_id is not None:
            metadata[MetadataKey.DETAIL] = task_detail(event.task_id, self.language, event.waiting)
        yield ToolCallResultEvent(
            message_id=uuid4().hex, tool_call_id=event.call_id, content=NO_TOOL_CONTENT, metadata=metadata
        )
        if event.changed_data:
            self.data_version += 1
            yield StateSnapshotEvent(
                snapshot={STATE_DATA_VERSION: self.data_version, STATE_CHANGED_SCOPES: _scopes_for(event)}
            )
        if event.ok and event.intent == ToolIntent.RUN:
            if event.name == "update_account_preferences" and isinstance(event.data, dict):
                switched = event.data.get("switched_language")
                if isinstance(switched, str) and switched:
                    yield CustomEvent(
                        name=CustomEventName.UI_EFFECT,
                        value={"kind": UiEffectKind.SET_LANGUAGE.value, "language": switched},
                    )
            card = a2ui.card_for(event.name, event.data, self.language)
            if card is not None:
                yield CustomEvent(name=CustomEventName.A2UI, value=card.to_json())


def _message_for_people(error: AppError, language: Language) -> str:
    """Return a localized user-facing error message, falling back to generic text per D180."""
    message = error.message_in(language)
    if message is not None:
        return message
    return text(language, ChatText.SERVICE_FAILED if isinstance(error, ExternalServiceError) else ChatText.RUN_FAILED)


def stream(
    request: AgentRequest,
    owner_id: int,
    assistant: Assistant,
    today: date,
    language: Language,
    *,
    timezone: str = DEFAULT_TIMEZONE,
    default_currency: str = DEFAULT_USER_CURRENCY,
    display_currency: str = DEFAULT_USER_CURRENCY,
) -> Iterator[BaseEvent]:
    """Stream the complete AG-UI SSE run for `owner_id`."""
    yield RunStartedEvent(thread_id=request.thread_id, run_id=request.run_id)
    writer = _Writer(request.data_version, language)
    try:
        for event in _events_for(
            request,
            owner_id,
            assistant,
            today,
            language,
            timezone=timezone,
            default_currency=default_currency,
            display_currency=display_currency,
        ):
            yield from writer.write(event)
    except AppError as exc:
        logger.warning("agent run %s failed: %s", request.run_id, exc)
        yield RunErrorEvent(message=_message_for_people(exc, language), code=exc.slug)
        return
    except Exception:
        logger.exception("agent run %s failed", request.run_id)
        yield RunErrorEvent(message=text(language, ChatText.RUN_FAILED), code=AppError.slug)
        return
    yield from writer.close_text()
    yield RunFinishedEvent(thread_id=request.thread_id, run_id=request.run_id)
