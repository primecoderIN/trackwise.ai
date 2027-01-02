"""WebPanel approval interceptors for destructive and shared-ledger tools across Accounts, Chat, and Splits.

On `WebPanel`, destructive tools never mutate data during the model's turn: we strip `confirmed` from their schema,
verify ownership/membership/preconditions against the CQRS bus, record a typed `ApprovalPayload` snapshot in
`pending_approval`, and emit `ApprovalRequested` so only the human's Approve click executes the change.
"""

from collections.abc import Callable, Generator
from typing import Any, Literal

from app.core.cqrs import MessageBus
from app.core.errors import AppError
from app.core.llm import ToolCall, ToolResult, ToolSpec
from app.core.money import minor_to_major
from app.modules import accounts, conversations, splits
from app.modules.assistant.agent.events import (
    AgentEvent,
    ApprovalRequested,
    ToolCallSummary,
    ToolFinished,
    ToolIntent,
    ToolStarted,
)
from app.modules.assistant.approvals import (
    ApprovalKind,
    ApprovalPayload,
    DeleteConversationSnapshot,
    RevokeInviteSnapshot,
    RevokeTokenSnapshot,
    SplitContactSnapshot,
    SplitExpenseSnapshot,
    SplitGroupActionSnapshot,
    TransferOwnershipSnapshot,
    VoidSettlementSnapshot,
)
from app.modules.mcp import CONFIRM_ARGUMENT, ToolName

AWAITING_NOTE = (
    "Nothing was changed yet. An Approve / Cancel confirmation card is now on the user's screen; ask them to press "
    "Approve to carry it out, and never claim it has already happened."
)

SnapshotBuilder = Callable[[MessageBus, int, str | None, dict[str, Any]], ApprovalPayload]


def _int_arg(args: dict[str, Any], key: str) -> int:
    """Read a positive integer argument or raise ValueError."""
    raw = args.get(key)
    if isinstance(raw, bool) or raw is None:
        raise ValueError(f"{key} is required")
    value = int(raw)
    if value <= 0:
        raise ValueError(f"{key} must be a positive integer")
    return value


def _revoke_token_snapshot(
    bus: MessageBus, owner_id: int, _thread: str | None, args: dict[str, Any]
) -> ApprovalPayload:
    """Look up `token_id` among `owner_id`'s tokens and build `RevokeTokenSnapshot`."""
    token_id = _int_arg(args, "token_id")
    tokens = bus.ask(accounts.ListAccessTokens(owner_id=owner_id))
    match = next((t for t in tokens if t.id == token_id), None)
    if match is None:
        raise ValueError(f"Access token #{token_id} not found.")
    return RevokeTokenSnapshot(token_id=match.id, name=match.name, hint=match.hint)


def _delete_chat_snapshot(
    bus: MessageBus, owner_id: int, active_thread: str | None, args: dict[str, Any]
) -> ApprovalPayload:
    """Verify conversation existence (when targeting one thread) and build `DeleteConversationSnapshot`."""
    delete_all = args.get("delete_all") is True
    raw_thread = str(args.get("thread_id", "")).strip() or (active_thread or "")
    if not delete_all:
        if not raw_thread:
            raise ValueError("Provide thread_id or set delete_all=true.")
        if bus.ask(conversations.GetLastTurn(owner_id=owner_id, thread_id=raw_thread)) is None:
            raise ValueError(f"Conversation '{raw_thread}' has no stored messages.")
    return DeleteConversationSnapshot(target_thread_id=None if delete_all else raw_thread, delete_all=delete_all)


def _delete_contact_snapshot(
    bus: MessageBus, owner_id: int, _thread: str | None, args: dict[str, Any]
) -> ApprovalPayload:
    """Look up `contact_id` for `owner_id` and build `SplitContactSnapshot`."""
    contact_id = _int_arg(args, "contact_id")
    contact = bus.ask(splits.GetContact(owner_id=owner_id, contact_id=contact_id))
    return SplitContactSnapshot(contact_id=contact.id, name=contact.name, upi_id=contact.upi_id)


def _group_action_snapshot(
    kind: Literal[ApprovalKind.DELETE_SPLIT_GROUP, ApprovalKind.LEAVE_SPLIT_GROUP],
    bus: MessageBus,
    owner_id: int,
    args: dict[str, Any],
) -> ApprovalPayload:
    """Look up `group_id` for `owner_id` and build `SplitGroupActionSnapshot`."""
    group_id = _int_arg(args, "group_id")
    detail = bus.ask(splits.GetGroupDetail(user_id=owner_id, group_id=group_id))
    group = detail.group
    if kind is ApprovalKind.DELETE_SPLIT_GROUP and (detail.splits or detail.settlements):
        raise ValueError("Only a group with zero splits and zero settlements can be deleted; archive it instead.")
    return SplitGroupActionSnapshot(
        kind=kind,
        group_id=group.id,
        name=group.name,
        group_kind=group.kind.value,
        default_currency=group.default_currency or "USD",
    )


def _transfer_owner_snapshot(
    bus: MessageBus, owner_id: int, _thread: str | None, args: dict[str, Any]
) -> ApprovalPayload:
    """Verify `group_id` and `target_member_id` for ownership transfer and build `TransferOwnershipSnapshot`."""
    group_id = _int_arg(args, "group_id")
    target_member_id = _int_arg(args, "target_member_id")
    detail = bus.ask(splits.GetGroupDetail(user_id=owner_id, group_id=group_id))
    member = next((m for m in detail.members if m.id == target_member_id and m.left_at is None), None)
    if member is None:
        raise ValueError(f"Active member #{target_member_id} not found in group '{detail.group.name}'.")
    return TransferOwnershipSnapshot(
        group_id=group_id,
        group_name=detail.group.name,
        target_member_id=member.id,
        target_member_name=member.display_name,
    )


def _revoke_invite_snapshot(
    bus: MessageBus, owner_id: int, _thread: str | None, args: dict[str, Any]
) -> ApprovalPayload:
    """Look up `invite_id` on `group_id` for `owner_id` and build `RevokeInviteSnapshot`."""
    group_id = _int_arg(args, "group_id")
    invite_id = _int_arg(args, "invite_id")
    detail = bus.ask(splits.GetGroupDetail(user_id=owner_id, group_id=group_id))
    invites = bus.ask(splits.ListGroupInvites(owner_id=owner_id, group_id=group_id))
    match = next((inv for inv in invites if inv.id == invite_id), None)
    if match is None:
        raise ValueError(f"Invite #{invite_id} not found in group '{detail.group.name}'.")
    return RevokeInviteSnapshot(group_id=group_id, group_name=detail.group.name, invite_id=match.id, hint=match.hint)


def _delete_split_snapshot(
    bus: MessageBus, owner_id: int, _thread: str | None, args: dict[str, Any]
) -> ApprovalPayload:
    """Look up `split_id` for `owner_id` and build `SplitExpenseSnapshot`."""
    split_id = _int_arg(args, "split_id")
    item = bus.ask(splits.GetSplitExpense(user_id=owner_id, split_id=split_id))
    label = item.group_name or "Direct split"
    return SplitExpenseSnapshot(
        split_id=item.id,
        description=item.description,
        amount=str(minor_to_major(item.amount_minor, item.currency)),
        currency=item.currency,
        spent_on=item.spent_on.isoformat(),
        context_label=label,
    )


def _void_settlement_snapshot(
    bus: MessageBus, owner_id: int, _thread: str | None, args: dict[str, Any]
) -> ApprovalPayload:
    """Look up `settlement_id` for `owner_id` and build `VoidSettlementSnapshot`."""
    settlement_id = _int_arg(args, "settlement_id")
    item = bus.ask(splits.GetSettlement(user_id=owner_id, settlement_id=settlement_id))
    if item.voided_at is not None:
        raise ValueError(f"Settlement #{settlement_id} is already voided.")
    return VoidSettlementSnapshot(
        settlement_id=item.id,
        amount=str(minor_to_major(item.amount_minor, item.currency)),
        currency=item.currency,
        settled_on=item.settled_on.isoformat(),
        payer_name=item.from_name,
        payee_name=item.to_name,
        context_label=item.group_name or "Direct settlement",
    )


INTERCEPTED_BUILDERS: dict[str, SnapshotBuilder] = {
    ToolName.REVOKE_ACCESS_TOKEN: _revoke_token_snapshot,
    ToolName.DELETE_CONVERSATION_HISTORY: _delete_chat_snapshot,
    ToolName.DELETE_SPLIT_CONTACT: _delete_contact_snapshot,
    ToolName.DELETE_SPLIT_GROUP: lambda b, o, _t, a: _group_action_snapshot(ApprovalKind.DELETE_SPLIT_GROUP, b, o, a),
    ToolName.LEAVE_SPLIT_GROUP: lambda b, o, _t, a: _group_action_snapshot(ApprovalKind.LEAVE_SPLIT_GROUP, b, o, a),
    ToolName.TRANSFER_SPLIT_GROUP_OWNERSHIP: _transfer_owner_snapshot,
    ToolName.REVOKE_GROUP_INVITE: _revoke_invite_snapshot,
    ToolName.DELETE_SPLIT_EXPENSE: _delete_split_snapshot,
    ToolName.VOID_SETTLEMENT: _void_settlement_snapshot,
}


def strip_confirm_for_web(spec: ToolSpec) -> ToolSpec:
    """Remove `confirmed` from an approval-intercepted tool's `WebPanel` schema."""
    if spec.name not in INTERCEPTED_BUILDERS:
        return spec
    params = spec.parameters
    props = {k: v for k, v in params.get("properties", {}).items() if k != CONFIRM_ARGUMENT}
    req = [r for r in params.get("required", []) if r != CONFIRM_ARGUMENT]
    return spec.model_copy(
        update={
            "description": spec.description + " Shows an Approve/Cancel card; nothing changes until Approve.",
            "parameters": {**params, "properties": props, "required": req},
        }
    )


def run_intercepted_approval(
    bus: MessageBus | None,
    owner_id: int | None,
    thread_id: str | None,
    request_approval: Callable[[ApprovalPayload], str],
    builder: SnapshotBuilder,
    call: ToolCall,
) -> Generator[AgentEvent, None, tuple[ToolResult, ToolCallSummary]]:
    """Look up the target record, record `pending_approval`, and emit `ApprovalRequested`."""
    intent = ToolIntent.APPROVAL_CHECK
    yield ToolStarted(call_id=call.call_id, name=call.name, arguments=call.arguments, intent=intent)
    if bus is None or owner_id is None:
        err = "Approval checks require an authenticated web panel session."
        yield ToolFinished(
            call_id=call.call_id, name=call.name, ok=False, output=err, data=None, changed_data=False, intent=intent
        )
        return (
            ToolResult(call_id=call.call_id, name=call.name, output=err, is_error=True),
            ToolCallSummary(name=call.name, arguments=call.arguments, ok=False),
        )
    try:
        snapshot = builder(bus, owner_id, thread_id, call.arguments)
    except (AppError, KeyError, TypeError, ValueError) as exc:
        err = str(exc)
        yield ToolFinished(
            call_id=call.call_id, name=call.name, ok=False, output=err, data=None, changed_data=False, intent=intent
        )
        return (
            ToolResult(call_id=call.call_id, name=call.name, output=err, is_error=True),
            ToolCallSummary(name=call.name, arguments=call.arguments, ok=False),
        )
    yield ToolFinished(
        call_id=call.call_id,
        name=call.name,
        ok=True,
        output=AWAITING_NOTE,
        data=None,
        changed_data=False,
        intent=intent,
    )
    yield ApprovalRequested(approval_id=request_approval(snapshot), payload=snapshot)
    return (
        ToolResult(call_id=call.call_id, name=call.name, output=AWAITING_NOTE, is_error=False),
        ToolCallSummary(name=call.name, arguments=call.arguments, ok=True),
    )
