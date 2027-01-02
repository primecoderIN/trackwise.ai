"""The AG-UI adapter's input side: POST /agent's RunAgentInput, checked and read into an AgentRequest.

Adapter layer. routes.py uses read_request as a FastAPI dependency, so a bad run is refused with an
ordinary 422 problem before anything is streamed; agui_stream.stream then gets the checked AgentRequest.
"""

from dataclasses import dataclass
from typing import Any

from ag_ui.core import RunAgentInput
from pydantic import TypeAdapter, ValidationError

from app.core.errors import BusinessRuleError
from app.core.i18n import translatable
from app.modules import receipts
from app.modules.assistant import a2ui
from app.modules.assistant.api.protocol import (
    FORWARDED_A2UI_ACTION,
    RECEIPT_PROVIDER,
    STATE_DATA_VERSION,
    STATE_UI_CONTEXT,
    UiContextSnapshot,
)
from app.modules.assistant.api.schemas import MAX_MESSAGE_LENGTH
from app.modules.assistant.i18n import ChatText
from app.modules.conversations import THREAD_ID_MAX_LENGTH, ThreadId

USER_ROLE = "user"
TEXT_PART = "text"
RECEIPT_PARTS = ("image", "document")
FILE_SOURCE = "file"
NO_DATA_VERSION = 0

_THREAD_ID = TypeAdapter(ThreadId)
_RECEIPT_ID = TypeAdapter(receipts.ReceiptId)

APPROVE_ACTIONS = frozenset((a2ui.ActionName.APPROVE_DELETE, a2ui.ActionName.APPROVE_ACTION))
CANCEL_ACTIONS = frozenset((a2ui.ActionName.CANCEL_DELETE, a2ui.ActionName.CANCEL_ACTION))
_DECISIONS = APPROVE_ACTIONS | CANCEL_ACTIONS


@dataclass(frozen=True)
class AgentRequest:
    """A checked run: thread, optional validated UI snapshot, and either an approval decision or a user message."""

    thread_id: str
    run_id: str
    data_version: int
    text: str | None = None
    decision: a2ui.UserAction | None = None
    receipt_id: int | None = None
    is_form_submission: bool = False
    ui_context: UiContextSnapshot | None = None


def read_request(run: RunAgentInput) -> AgentRequest:
    """Check a run before anything is streamed (a FastAPI dependency of POST /agent)."""
    try:
        thread_id = _THREAD_ID.validate_python(run.thread_id)
    except ValidationError as exc:
        raise BusinessRuleError(translatable(ChatText.THREAD_ID_LENGTH, max=THREAD_ID_MAX_LENGTH)) from exc
    data_version = _data_version(run.state)
    ui_context = _ui_context(run.state)
    click = _button_click(run)
    if click is not None and click.name in _DECISIONS:
        return AgentRequest(thread_id, run.run_id, data_version, decision=click, ui_context=ui_context)
    if click is not None:
        text = a2ui.describe_action(click)
        if len(text) > MAX_MESSAGE_LENGTH:
            raise BusinessRuleError(translatable(ChatText.FORM_TOO_LONG, max=MAX_MESSAGE_LENGTH))
        return AgentRequest(
            thread_id, run.run_id, data_version, text=text, is_form_submission=True, ui_context=ui_context
        )
    text, receipt_id = _newest_user_message(run)
    return AgentRequest(thread_id, run.run_id, data_version, text=text, receipt_id=receipt_id, ui_context=ui_context)


def _newest_user_message(run: RunAgentInput) -> tuple[str, int | None]:
    """The newest user message's validated text and optional uploaded receipt handle."""
    user_messages = [m for m in run.messages if m.role == USER_ROLE]
    if not user_messages:
        raise BusinessRuleError(translatable(ChatText.NO_USER_MESSAGE))
    content: Any = user_messages[-1].content
    parts = [] if isinstance(content, str) else list(content)
    if parts:
        content = "".join(part.text for part in parts if part.type == TEXT_PART)
    receipt_id = _receipt_in([part for part in parts if part.type != TEXT_PART])
    text = content.strip()
    shortest = 0 if receipt_id is not None else 1
    if not shortest <= len(text) <= MAX_MESSAGE_LENGTH:
        raise BusinessRuleError(translatable(ChatText.MESSAGE_LENGTH, max=MAX_MESSAGE_LENGTH))
    return text, receipt_id


def _receipt_in(media: list[Any]) -> int | None:
    """The receipt id a message's non-text parts point at, or None if there are none."""
    if not media:
        return None
    if len(media) > 1:
        raise BusinessRuleError(translatable(ChatText.ONE_RECEIPT))
    source = getattr(media[0], "source", None)
    if (
        source is None
        or media[0].type not in RECEIPT_PARTS
        or getattr(source, "type", None) != FILE_SOURCE
        or getattr(source, "provider", None) != RECEIPT_PROVIDER
    ):
        raise BusinessRuleError(translatable(ChatText.INVALID_ATTACHMENT))
    try:
        return _RECEIPT_ID.validate_python(source.value)
    except ValidationError as exc:
        raise BusinessRuleError(translatable(ChatText.INVALID_ATTACHMENT)) from exc


def _button_click(run: RunAgentInput) -> a2ui.UserAction | None:
    """A button click (a form's Save, a card's Approve) sent with the run, or None if there's none."""
    props = run.forwarded_props
    if not isinstance(props, dict) or FORWARDED_A2UI_ACTION not in props:
        return None
    try:
        return a2ui.ActionMessage.model_validate(props[FORWARDED_A2UI_ACTION]).action
    except ValidationError as exc:
        raise BusinessRuleError(translatable(ChatText.INVALID_ACTION)) from exc


def _data_version(state: Any) -> int:
    """`dataVersion` from the state the client sent with the run; `NO_DATA_VERSION` if missing or non-integer."""
    value = state.get(STATE_DATA_VERSION) if isinstance(state, dict) else None
    return value if isinstance(value, int) and not isinstance(value, bool) else NO_DATA_VERSION


def _ui_context(state: Any) -> UiContextSnapshot | None:
    """Validated browser UI state from `state.ui`, or None when absent or malformed."""
    raw = state.get(STATE_UI_CONTEXT) if isinstance(state, dict) else None
    if not isinstance(raw, dict):
        return None
    try:
        return UiContextSnapshot.model_validate(raw)
    except ValidationError:
        return None
