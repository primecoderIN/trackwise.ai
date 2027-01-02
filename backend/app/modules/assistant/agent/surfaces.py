"""Where the user talks to the assistant, and what that changes: text chat (POST /chat) or the web panel.

Application layer. A Surface decides the prompt rules, the tool specs offered to the model, and which tool calls
are handled in-place (approval interceptors, interactive forms, and browser-only UI effects on `WebPanel`).
"""

from collections.abc import Callable, Generator, Mapping
from dataclasses import dataclass
from functools import partial
from typing import Protocol

from app.core.cqrs import MessageBus
from app.core.llm import ToolCall, ToolResult, ToolSpec
from app.modules.assistant import a2ui
from app.modules.assistant.agent.approval_interceptors import (
    INTERCEPTED_BUILDERS,
    SnapshotBuilder,
    run_intercepted_approval,
    strip_confirm_for_web,
)
from app.modules.assistant.agent.events import (
    AgentEvent,
    ApprovalRequested,
    ToolCallSummary,
    ToolFinished,
    ToolIntent,
    ToolStarted,
)
from app.modules.assistant.agent.prompts import (
    ASK_FOR_MISSING,
    CARDS_SHOW_DETAILS,
    CONFIRM_DELETE_IN_WORDS,
    DELETE_IN_WEB_PANEL,
    DELETE_NEEDS_APPROVAL,
    NO_CARDS,
    PromptRules,
)
from app.modules.assistant.agent.tool_runs import expense_in, look_up
from app.modules.assistant.agent.ui_models import UiContextSnapshot
from app.modules.assistant.agent.ui_tools import (
    CONTROL_WORKSPACE_UI,
    CREATE_GROUP_INVITE_WEB,
    UI_TOOL_SPECS,
    UPDATE_UI_APPEARANCE,
    handle_control_workspace,
    handle_create_group_invite,
    handle_update_appearance,
)
from app.modules.assistant.approvals import ApprovalPayload, ExpenseSnapshot
from app.modules.assistant.tools.port import ExpenseTools, ToolOutput
from app.modules.mcp import EXPENSE_ID_ARGUMENT, ToolName

AWAITING_APPROVAL = (
    "\n(Nothing was deleted. The user now sees this expense with Approve and Cancel buttons; only their "
    "Approve deletes it.)"
)
UNREADABLE_EXPENSE = "The expense couldn't be read, so it can't be deleted here."

RequestApprovalFn = Callable[[ApprovalPayload], str]


@dataclass(frozen=True)
class CallOutcome:
    """How one tool call ended, for the agent loop."""

    result: ToolResult
    summary: ToolCallSummary | None
    ends_turn: bool

    @classmethod
    def reported(cls, call: ToolCall, output: ToolOutput) -> CallOutcome:
        """The outcome of a call that ran (or was checked): its output for the model, and its summary."""
        return cls(
            result=ToolResult(call_id=call.call_id, name=call.name, output=output.text, is_error=not output.ok),
            summary=ToolCallSummary(name=call.name, arguments=call.arguments, ok=output.ok),
            ends_turn=False,
        )


CallHandler = Callable[[ToolCall], Generator[AgentEvent, None, CallOutcome]]


class Surface(Protocol):
    """What differs between text chat and the web panel. `agent.Agent.run` takes one per turn."""

    def prompt_rules(self, category_names: list[str]) -> PromptRules:
        """The surface's rules for the system instruction (forms, deleting, cards)."""
        ...

    def tool_specs(self, specs: list[ToolSpec]) -> list[ToolSpec]:
        """The tools as the model sees them here, given every tool the server offers."""
        ...

    def call_handlers(self, tools: ExpenseTools) -> Mapping[str, CallHandler]:
        """Tool name -> handler for calls this surface handles in-place."""
        ...


class TextChat:
    """POST /chat: replies are text only, so no forms, no cards, no UI effects, and no approval buttons."""

    def prompt_rules(self, category_names: list[str]) -> PromptRules:
        """Ask for missing details in words, and execute destructive actions only after explicit confirmation."""
        return PromptRules(missing=ASK_FOR_MISSING, deleting=CONFIRM_DELETE_IN_WORDS, cards=NO_CARDS)

    def tool_specs(self, specs: list[ToolSpec]) -> list[ToolSpec]:
        """Every domain MCP tool, exactly as the server describes it."""
        return specs

    def call_handlers(self, tools: ExpenseTools) -> Mapping[str, CallHandler]:
        """None: every call runs directly over MCP (`confirmed=true` enforced by destructive tools)."""
        return {}


@dataclass(frozen=True)
class WebPanel:
    """The web app's chat panel (POST /agent): forms, cards, UI controls, and Approve/Cancel for destructive calls."""

    request_approval: RequestApprovalFn
    bus: MessageBus | None = None
    owner_id: int | None = None
    thread_id: str | None = None
    ui_context: UiContextSnapshot | None = None

    def prompt_rules(self, category_names: list[str]) -> PromptRules:
        """The form rules, approval rules, and card rules for the web panel."""
        return PromptRules(
            missing=a2ui.form_instructions(category_names), deleting=DELETE_NEEDS_APPROVAL, cards=CARDS_SHOW_DETAILS
        )

    def tool_specs(self, specs: list[ToolSpec]) -> list[ToolSpec]:
        """Domain tools (with destructive `confirmed` stripped), browser UI tools, and interactive form tools."""
        shown = [
            _ask_only(spec) if spec.name == ToolName.DELETE_EXPENSE else strip_confirm_for_web(spec) for spec in specs
        ]
        form_tools = [a2ui.SHOW_FORM_TOOL]
        split_form = getattr(a2ui, "SHOW_SPLIT_FORM_TOOL", None)
        if split_form is not None:
            form_tools.append(split_form)
        return [*shown, *UI_TOOL_SPECS, *form_tools]

    def call_handlers(self, tools: ExpenseTools) -> Mapping[str, CallHandler]:
        """Map destructive tools to approval checks and browser UI tools to `UI_EFFECT` emitters."""
        handlers: dict[str, CallHandler] = {
            ToolName.DELETE_EXPENSE: partial(self._approval_check, tools),
            UPDATE_UI_APPEARANCE: self._wrap_pair(handle_update_appearance),
            CONTROL_WORKSPACE_UI: self._wrap_pair(handle_control_workspace),
            CREATE_GROUP_INVITE_WEB: self._wrap_pair(partial(handle_create_group_invite, self.bus, self.owner_id)),
        }
        for tool_name, builder in INTERCEPTED_BUILDERS.items():
            handlers[tool_name] = partial(self._intercept_approval, builder)
        return handlers

    def _wrap_pair(
        self, fn: Callable[[ToolCall], Generator[AgentEvent, None, tuple[ToolResult, ToolCallSummary]]]
    ) -> CallHandler:
        """Adapt a generator returning `(ToolResult, ToolCallSummary)` into a `CallOutcome` handler."""

        def run(call: ToolCall) -> Generator[AgentEvent, None, CallOutcome]:
            res, summ = yield from fn(call)
            return CallOutcome(result=res, summary=summ, ends_turn=False)

        return run

    def _intercept_approval(self, builder: SnapshotBuilder, call: ToolCall) -> Generator[AgentEvent, None, CallOutcome]:
        """Run a non-expense approval check against `self.bus` and emit `ApprovalRequested`."""
        res, summ = yield from run_intercepted_approval(
            self.bus, self.owner_id, self.thread_id, self.request_approval, builder, call
        )
        return CallOutcome(result=res, summary=summ, ends_turn=False)

    def _approval_check(self, tools: ExpenseTools, call: ToolCall) -> Generator[AgentEvent, None, CallOutcome]:
        """Look up `expense_id` and ask the user via an Approve/Cancel card (nothing deleted yet)."""
        intent = ToolIntent.APPROVAL_CHECK
        yield ToolStarted(call_id=call.call_id, name=call.name, arguments=call.arguments, intent=intent)
        output = look_up(tools, call.arguments.get(EXPENSE_ID_ARGUMENT))
        yield ToolFinished(
            call_id=call.call_id,
            name=call.name,
            ok=output.ok,
            output=output.text,
            data=output.data,
            changed_data=False,
            intent=intent,
        )
        if not output.ok:
            return CallOutcome.reported(call, output)
        expense = expense_in(output)
        if expense is None:
            return CallOutcome.reported(call, ToolOutput(text=UNREADABLE_EXPENSE, ok=False))
        snapshot = ExpenseSnapshot.of(expense)
        yield ApprovalRequested(approval_id=self.request_approval(snapshot), payload=snapshot)
        return CallOutcome.reported(call, ToolOutput(text=output.text + AWAITING_APPROVAL, ok=True, data=output.data))


def _ask_only(spec: ToolSpec) -> ToolSpec:
    """`delete_expense` as the web panel shows it: only `expense_id`."""
    parameters = spec.parameters
    return spec.model_copy(
        update={
            "description": DELETE_IN_WEB_PANEL,
            "parameters": {
                **parameters,
                "properties": {k: v for k, v in parameters.get("properties", {}).items() if k == EXPENSE_ID_ARGUMENT},
                "required": [r for r in parameters.get("required", []) if r == EXPENSE_ID_ARGUMENT],
            },
        }
    )
