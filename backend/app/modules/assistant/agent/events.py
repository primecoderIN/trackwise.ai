"""What happens during one turn of the agent, as plain events.

Shapes passed between layers. The agent (agent.py, surfaces.py, tool_runs.py), the Approve/Cancel decision
(application/decisions.py) and the use cases (application/assistant.py) yield these. The AG-UI adapter
(api/agui_stream.py) translates them into AG-UI SSE events for the browser, and POST /chat reads TurnFinished.
"""

from dataclasses import dataclass, field
from enum import StrEnum
from typing import Any

from pydantic import BaseModel

from app.core.llm import Message
from app.modules.assistant.a2ui import CreateSurfaceMessage, FormSource
from app.modules.assistant.approvals import ApprovalPayload


# Why a tool call is shown. api/agui_stream.py picks the chip's labels by it, and draws a result card only for RUN.
class ToolIntent(StrEnum):
    RUN = "run"
    APPROVAL_CHECK = "approval_check"


# Returned in POST /chat's ChatResponse (`tool_calls`).
class ToolCallSummary(BaseModel):
    """One tool the agent ran while answering: what it called, with which arguments, and whether it worked."""

    name: str
    arguments: dict[str, Any]
    ok: bool


@dataclass(frozen=True)
class TextDelta:
    """A piece of the reply's text, as the model writes it."""

    text: str


@dataclass(frozen=True)
class ToolStarted:
    """A tool call is about to run. A ToolFinished with the same `call_id` follows it."""

    call_id: str
    name: str
    arguments: dict[str, Any]
    intent: ToolIntent = ToolIntent.RUN


@dataclass(frozen=True)
class ToolFinished:
    """A tool call has ended. `ok` is False if the tool reported an error or couldn't be reached."""

    call_id: str
    name: str
    ok: bool
    output: str
    data: dict[str, Any] | None
    changed_data: bool
    intent: ToolIntent = ToolIntent.RUN
    task_id: str | None = None
    waiting: bool = False
    changed_scopes: tuple[str, ...] = ()


@dataclass(frozen=True)
class ApprovalRequested:
    """A destructive or shared-ledger mutation waits for the user's Approve on a persisted card."""

    approval_id: str
    payload: ApprovalPayload


@dataclass(frozen=True)
class FormRequested:
    """Show the user an interactive A2UI form (`model`, `fallback`, or `receipt`)."""

    form: CreateSurfaceMessage
    source: FormSource


@dataclass(frozen=True)
class UiEffectRequested:
    """Emit a validated client-side UI effect (`CustomEventName.UI_EFFECT`) to the web browser."""

    effect: dict[str, Any]


@dataclass(frozen=True)
class TurnFinished:
    """Always the last event: the whole reply, the tools used, and the messages to store."""

    reply: str
    tool_calls: list[ToolCallSummary] = field(default_factory=list)
    messages: list[Message] = field(default_factory=list)


AgentEvent = (
    TextDelta | ToolStarted | ToolFinished | ApprovalRequested | FormRequested | UiEffectRequested | TurnFinished
)
