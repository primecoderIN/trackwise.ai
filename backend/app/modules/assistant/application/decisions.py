"""The user's Approve or Cancel on a confirmation card, carried out without asking the model.

Application layer. Assistant.decide takes the card's record (`approvals.TakeApproval`) and hands its typed
`ApprovalPayload` here; `approval_turn` executes the snapshotted tool or bus command with zero LLM tokens spent.
"""

import logging
from collections.abc import Callable, Generator, Iterator
from dataclasses import dataclass, field
from typing import Any, assert_never

from app.core import llm
from app.core.i18n import Language, text
from app.core.llm import UserText
from app.modules.assistant import a2ui
from app.modules.assistant.agent.events import AgentEvent, TextDelta, ToolCallSummary, TurnFinished
from app.modules.assistant.agent.tool_runs import expense_in, look_up, run_and_report
from app.modules.assistant.approvals import (
    TTL_MINUTES,
    ApprovalKind,
    ApprovalPayload,
    DeleteConversationSnapshot,
    ExpenseSnapshot,
    RevokeInviteSnapshot,
    RevokeTokenSnapshot,
    SplitContactSnapshot,
    SplitExpenseSnapshot,
    SplitGroupActionSnapshot,
    TransferOwnershipSnapshot,
    VoidSettlementSnapshot,
)
from app.modules.assistant.i18n import ChatText
from app.modules.assistant.tools.port import ExpenseTools
from app.modules.mcp import CONFIRM_ARGUMENT, EXPECTED_VERSION_ARGUMENT, EXPENSE_ID_ARGUMENT, ToolName

logger = logging.getLogger(__name__)

STALE_SAID = "I pressed a button on an expired approval card."
CANCEL_EXPENSE_SAID = "I pressed Cancel: don't delete expense {ref}."
APPROVE_EXPENSE_SAID = "I pressed Approve: delete expense {ref}."
CANCEL_GENERIC_SAID = "I pressed Cancel on '{target}'."
APPROVE_GENERIC_SAID = "I pressed Approve on '{target}'."
APPROVED_CALL_PREFIX = "approved"


@dataclass(frozen=True)
class _Outcome:
    """How a decision ended: what the user's click reads as in history, the localized reply, and tools run."""

    said: str
    reply: str
    tool_calls: list[ToolCallSummary] = field(default_factory=list)


def _target_label(payload: ApprovalPayload) -> str:
    """Concise label identifying `payload` in localized replies and English turn history."""
    match payload:
        case ExpenseSnapshot():
            return a2ui.expense_ref(payload.id)
        case SplitContactSnapshot():
            return f"{payload.name} ({a2ui.expense_ref(payload.contact_id)})"
        case SplitGroupActionSnapshot():
            return f"{payload.name} ({a2ui.expense_ref(payload.group_id)})"
        case TransferOwnershipSnapshot():
            return f"{payload.group_name} -> {payload.target_member_name}"
        case RevokeInviteSnapshot():
            return f"{payload.group_name} (...{payload.hint})"
        case SplitExpenseSnapshot():
            return f"{payload.description} ({a2ui.expense_ref(payload.split_id)})"
        case VoidSettlementSnapshot():
            return f"{payload.payer_name} -> {payload.payee_name} ({a2ui.expense_ref(payload.settlement_id)})"
        case RevokeTokenSnapshot():
            return f"{payload.name} (...{payload.hint})"
        case DeleteConversationSnapshot():
            return "all conversations" if payload.delete_all else f"thread {payload.target_thread_id}"
        case _:
            assert_never(payload)


def _tool_call_for(payload: ApprovalPayload) -> tuple[str, dict[str, Any]]:
    """Map a non-expense `ApprovalPayload` to its MCP tool name and confirmed arguments."""
    match payload:
        case SplitContactSnapshot():
            return "delete_split_contact", {"contact_id": payload.contact_id, CONFIRM_ARGUMENT: True}
        case SplitGroupActionSnapshot():
            tool = "delete_split_group" if payload.kind == ApprovalKind.DELETE_SPLIT_GROUP else "leave_split_group"
            return tool, {"group_id": payload.group_id, CONFIRM_ARGUMENT: True}
        case TransferOwnershipSnapshot():
            return "transfer_split_group_ownership", {
                "group_id": payload.group_id,
                "target_member_id": payload.target_member_id,
                CONFIRM_ARGUMENT: True,
            }
        case RevokeInviteSnapshot():
            return "revoke_group_invite", {
                "group_id": payload.group_id,
                "invite_id": payload.invite_id,
                CONFIRM_ARGUMENT: True,
            }
        case SplitExpenseSnapshot():
            return "delete_split_expense", {"split_id": payload.split_id, CONFIRM_ARGUMENT: True}
        case VoidSettlementSnapshot():
            return "void_settlement", {"settlement_id": payload.settlement_id, CONFIRM_ARGUMENT: True}
        case RevokeTokenSnapshot():
            return "revoke_access_token", {"token_id": payload.token_id, CONFIRM_ARGUMENT: True}
        case DeleteConversationSnapshot():
            return "delete_conversation_history", {
                "thread_id": payload.target_thread_id or "",
                "delete_all": payload.delete_all,
                CONFIRM_ARGUMENT: True,
            }
        case ExpenseSnapshot():
            return ToolName.DELETE_EXPENSE.value, {
                EXPENSE_ID_ARGUMENT: payload.id,
                CONFIRM_ARGUMENT: True,
                EXPECTED_VERSION_ARGUMENT: payload.version,
            }
        case _:
            assert_never(payload)


def approval_turn(
    payload: ApprovalPayload | None,
    approved: bool,
    tools: ExpenseTools,
    language: Language,
    *,
    direct_executor: Callable[[ApprovalPayload], bool] | None = None,
) -> Iterator[AgentEvent]:
    """Carry out Approve or Cancel on any persisted `ApprovalPayload` without calling the model."""
    if payload is None:
        outcome = _Outcome(said=STALE_SAID, reply=text(language, ChatText.STALE_APPROVAL, count=TTL_MINUTES))
    elif isinstance(payload, ExpenseSnapshot):
        outcome = (
            (yield from _approved_expense(payload, tools, language))
            if approved
            else _cancelled_expense(payload, language)
        )
    elif not approved:
        target = _target_label(payload)
        outcome = _Outcome(
            said=CANCEL_GENERIC_SAID.format(target=target),
            reply=text(language, ChatText.ACTION_CANCELLED, target=target),
        )
    else:
        outcome = yield from _approved_generic(payload, tools, language, direct_executor)
    logger.info("approval decided: %s", "approved" if approved else "cancelled")
    yield TextDelta(outcome.reply)
    messages: list[llm.Message] = [UserText(text=outcome.said), llm.AssistantText(text=outcome.reply)]
    yield TurnFinished(reply=outcome.reply, tool_calls=outcome.tool_calls, messages=messages)


def _cancelled_expense(expense: ExpenseSnapshot, language: Language) -> _Outcome:
    """Cancel on a personal expense delete card."""
    ref = a2ui.expense_ref(expense.id)
    return _Outcome(said=CANCEL_EXPENSE_SAID.format(ref=ref), reply=text(language, ChatText.CANCELLED, ref=ref))


def _approved_expense(
    expense: ExpenseSnapshot, tools: ExpenseTools, language: Language
) -> Generator[AgentEvent, None, _Outcome]:
    """Approve on a personal expense delete card, verifying optimistic concurrency version."""
    ref = a2ui.expense_ref(expense.id)
    said = APPROVE_EXPENSE_SAID.format(ref=ref)
    current = expense_in(look_up(tools, expense.id))
    if (ExpenseSnapshot.of(current) if current is not None else None) != expense:
        return _Outcome(said=said, reply=text(language, ChatText.CHANGED_SINCE, ref=ref))
    arguments = {EXPENSE_ID_ARGUMENT: expense.id, CONFIRM_ARGUMENT: True, EXPECTED_VERSION_ARGUMENT: expense.version}
    output = yield from run_and_report(
        tools, f"{APPROVED_CALL_PREFIX}_{expense.id}", ToolName.DELETE_EXPENSE, arguments
    )
    summary = ToolCallSummary(name=ToolName.DELETE_EXPENSE, arguments=arguments, ok=output.ok)
    if output.ok:
        return _Outcome(said=said, reply=text(language, ChatText.DELETED, ref=ref), tool_calls=[summary])
    logger.warning("approved delete of expense %s failed: %s", expense.id, output.text)
    return _Outcome(said=said, reply=text(language, ChatText.DELETE_FAILED, ref=ref), tool_calls=[summary])


def _approved_generic(
    payload: ApprovalPayload,
    tools: ExpenseTools,
    language: Language,
    direct_executor: Callable[[ApprovalPayload], bool] | None,
) -> Generator[AgentEvent, None, _Outcome]:
    """Approve on a non-expense confirmation card via its confirmed MCP tool (or optional direct executor)."""
    target = _target_label(payload)
    said = APPROVE_GENERIC_SAID.format(target=target)
    if direct_executor is not None and isinstance(payload, DeleteConversationSnapshot):
        ok = direct_executor(payload)
        reply = text(language, ChatText.ACTION_APPROVED if ok else ChatText.ACTION_FAILED, target=target)
        return _Outcome(said=said, reply=reply)
    tool_name, arguments = _tool_call_for(payload)
    output = yield from run_and_report(tools, f"{APPROVED_CALL_PREFIX}_{payload.kind}", tool_name, arguments)
    summary = ToolCallSummary(name=tool_name, arguments=arguments, ok=output.ok)
    if not output.ok:
        logger.warning("approved %s failed: %s", tool_name, output.text)
    reply = text(language, ChatText.ACTION_APPROVED if output.ok else ChatText.ACTION_FAILED, target=target)
    return _Outcome(said=said, reply=reply, tool_calls=[summary])
