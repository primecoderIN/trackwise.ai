"""Approval A2UI cards for every destructive or shared-ledger mutation awaiting Approve / Cancel.

Presentation layer. Uses the server's persisted `ApprovalPayload` snapshot (never untrusted client text) and sets
the card's `surfaceId` to `approval_id` so clicking Approve or Cancel resolves strictly against `pending_approval`.
"""

from datetime import date
from decimal import Decimal
from functools import partial
from typing import assert_never

from app.core.i18n import Language, format_day, text
from app.core.money import format_money
from app.modules.assistant.a2ui.models import (
    ROOT_ID,
    Action,
    ActionName,
    Button,
    Card,
    Column,
    Component,
    CreateSurfaceMessage,
    Divider,
    EventAction,
    Row,
    Text,
)
from app.modules.assistant.a2ui.parts import expense_ref, surface
from app.modules.assistant.approvals import (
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


def _button(id: str, label: str, name: ActionName, user_message: str, primary: bool = False) -> list[Component]:
    """Build an A2UI Button and its child Text label."""
    event = EventAction(name=name, user_message=user_message)
    return [
        Button(id=id, child=f"{id}_label", action=Action(event=event), variant="primary" if primary else None),
        Text(id=f"{id}_label", text=label),
    ]


def _decision_buttons(
    language: Language,
    approve_action: ActionName,
    cancel_action: ActionName,
    approve_msg: str,
    cancel_msg: str,
) -> list[Component]:
    """Build the horizontal Approve / Cancel button row."""
    t = partial(text, language)
    return [
        Row(id="decision", children=["approve", "cancel"]),
        *_button("approve", t(ChatText.DELETE_APPROVE), approve_action, approve_msg, primary=True),
        *_button("cancel", t(ChatText.DELETE_CANCEL), cancel_action, cancel_msg),
    ]


def _expense_approval_card(approval_id: str, expense: ExpenseSnapshot, language: Language) -> CreateSurfaceMessage:
    """Render the classic personal-expense delete confirmation card."""
    t = partial(text, language)
    ref = expense_ref(expense.id)
    buttons = _decision_buttons(
        language,
        ActionName.APPROVE_DELETE,
        ActionName.CANCEL_DELETE,
        t(ChatText.DELETE_APPROVE_MESSAGE, ref=ref),
        t(ChatText.DELETE_CANCEL_MESSAGE, ref=ref),
    )
    components: list[Component] = [
        Card(id=ROOT_ID, child="body"),
        Column(id="body", children=["header", "amount", "merchant", "divider", "details", "footer", "decision"]),
        Row(id="header", children=["title", "reference"], justify="spaceBetween"),
        Text(id="title", text=t(ChatText.DELETE_TITLE), variant="caption"),
        Text(id="reference", text=ref, variant="caption"),
        Text(id="amount", text=format_money(Decimal(expense.amount), expense.currency, language)),
        Text(id="merchant", text=expense.merchant),
        Divider(id="divider"),
        Row(id="details", children=["category", "date"], justify="spaceBetween"),
        Text(id="category", text=expense.category, variant="caption"),
        Text(id="date", text=format_day(date.fromisoformat(expense.spent_on), language), variant="caption"),
        Text(id="footer", text=t(ChatText.DELETE_FOOTER), variant="caption"),
        *buttons,
    ]
    return surface(approval_id, components)


def _summary_approval_card(
    approval_id: str,
    title: str,
    ref_label: str,
    headline: str,
    subtitle: str,
    language: Language,
) -> CreateSurfaceMessage:
    """Render a structured confirmation card for non-expense destructive or shared-ledger actions."""
    t = partial(text, language)
    target = f"{headline} ({ref_label})" if ref_label else headline
    buttons = _decision_buttons(
        language,
        ActionName.APPROVE_ACTION,
        ActionName.CANCEL_ACTION,
        t(ChatText.APPROVAL_APPROVE_MESSAGE, target=target[:80]),
        t(ChatText.APPROVAL_CANCEL_MESSAGE, target=target[:80]),
    )
    children = ["header", "headline"] + (["subtitle"] if subtitle else []) + ["divider", "footer", "decision"]
    components: list[Component] = [
        Card(id=ROOT_ID, child="body"),
        Column(id="body", children=children),
        Row(id="header", children=["title", "reference"], justify="spaceBetween"),
        Text(id="title", text=title, variant="caption"),
        Text(id="reference", text=ref_label, variant="caption"),
        Text(id="headline", text=headline),
        *([Text(id="subtitle", text=subtitle, variant="caption")] if subtitle else []),
        Divider(id="divider"),
        Text(id="footer", text=t(ChatText.APPROVAL_FOOTER), variant="caption"),
        *buttons,
    ]
    return surface(approval_id, components)


def approval_card(approval_id: str, payload: ApprovalPayload, language: Language) -> CreateSurfaceMessage:
    """Build the localized A2UI confirmation card for any `ApprovalPayload`."""
    t = partial(text, language)
    match payload:
        case ExpenseSnapshot():
            return _expense_approval_card(approval_id, payload, language)
        case SplitContactSnapshot():
            return _summary_approval_card(
                approval_id,
                t(ChatText.APPROVAL_DELETE_CONTACT),
                expense_ref(payload.contact_id),
                payload.name,
                payload.upi_id or "",
                language,
            )
        case SplitGroupActionSnapshot():
            title_key = (
                ChatText.APPROVAL_DELETE_GROUP
                if payload.kind == ApprovalKind.DELETE_SPLIT_GROUP
                else ChatText.APPROVAL_LEAVE_GROUP
            )
            return _summary_approval_card(
                approval_id,
                t(title_key),
                expense_ref(payload.group_id),
                payload.name,
                f"{payload.group_kind} · {payload.default_currency}",
                language,
            )
        case TransferOwnershipSnapshot():
            return _summary_approval_card(
                approval_id,
                t(ChatText.APPROVAL_TRANSFER_OWNER),
                expense_ref(payload.group_id),
                payload.group_name,
                t(ChatText.APPROVAL_TRANSFER_TARGET, member=payload.target_member_name),
                language,
            )
        case RevokeInviteSnapshot():
            return _summary_approval_card(
                approval_id,
                t(ChatText.APPROVAL_REVOKE_INVITE),
                expense_ref(payload.invite_id),
                payload.group_name,
                t(ChatText.APPROVAL_TOKEN_HINT, hint=payload.hint),
                language,
            )
        case SplitExpenseSnapshot():
            money = format_money(Decimal(payload.amount), payload.currency, language)
            day = format_day(date.fromisoformat(payload.spent_on), language)
            return _summary_approval_card(
                approval_id,
                t(ChatText.APPROVAL_DELETE_SPLIT),
                expense_ref(payload.split_id),
                f"{money} · {payload.description}",
                f"{payload.context_label} · {day}",
                language,
            )
        case VoidSettlementSnapshot():
            money = format_money(Decimal(payload.amount), payload.currency, language)
            day = format_day(date.fromisoformat(payload.settled_on), language)
            flow = t(ChatText.APPROVAL_SETTLEMENT_FLOW, payer=payload.payer_name, payee=payload.payee_name)
            return _summary_approval_card(
                approval_id,
                t(ChatText.APPROVAL_VOID_SETTLEMENT),
                expense_ref(payload.settlement_id),
                f"{money} · {flow}",
                f"{payload.context_label} · {day}",
                language,
            )
        case RevokeTokenSnapshot():
            return _summary_approval_card(
                approval_id,
                t(ChatText.APPROVAL_REVOKE_TOKEN),
                expense_ref(payload.token_id),
                payload.name,
                t(ChatText.APPROVAL_TOKEN_HINT, hint=payload.hint),
                language,
            )
        case DeleteConversationSnapshot():
            label = (
                t(ChatText.APPROVAL_DELETE_ALL_CHATS)
                if payload.delete_all
                else t(ChatText.APPROVAL_DELETE_ONE_CHAT, thread=(payload.target_thread_id or "")[:12])
            )
            return _summary_approval_card(approval_id, t(ChatText.APPROVAL_DELETE_CHAT), "", label, "", language)
        case _:
            assert_never(payload)
