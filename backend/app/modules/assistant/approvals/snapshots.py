"""Typed discriminated snapshots for every approval-gated action (`ApprovalPayload`) and `PendingCard`.

Stored as JSON in `pending_approval.payload` alongside `pending_approval.kind` so Approve executes strictly against
what the card displayed to the signed-in owner, with zero LLM calls on decision turns.
"""

from datetime import datetime
from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, TypeAdapter

from app.modules.assistant.approvals.models import ApprovalKind, ExpenseSnapshot


# Snapshot of a private split contact awaiting deletion.
class SplitContactSnapshot(BaseModel):
    model_config = ConfigDict(frozen=True, extra="ignore")

    kind: Literal[ApprovalKind.DELETE_SPLIT_CONTACT] = Field(default=ApprovalKind.DELETE_SPLIT_CONTACT)
    contact_id: int
    name: str
    upi_id: str | None = Field(default=None)


# Snapshot of a split group awaiting permanent deletion or member departure.
class SplitGroupActionSnapshot(BaseModel):
    model_config = ConfigDict(frozen=True, extra="ignore")

    kind: Literal[ApprovalKind.DELETE_SPLIT_GROUP, ApprovalKind.LEAVE_SPLIT_GROUP]
    group_id: int
    name: str
    group_kind: str
    default_currency: str


# Snapshot of an irreversible shared-group ownership transfer.
class TransferOwnershipSnapshot(BaseModel):
    model_config = ConfigDict(frozen=True, extra="ignore")

    kind: Literal[ApprovalKind.TRANSFER_GROUP_OWNERSHIP] = Field(default=ApprovalKind.TRANSFER_GROUP_OWNERSHIP)
    group_id: int
    group_name: str
    target_member_id: int
    target_member_name: str


# Snapshot of an active shared-group invite link awaiting revocation.
class RevokeInviteSnapshot(BaseModel):
    model_config = ConfigDict(frozen=True, extra="ignore")

    kind: Literal[ApprovalKind.REVOKE_GROUP_INVITE] = Field(default=ApprovalKind.REVOKE_GROUP_INVITE)
    group_id: int
    group_name: str
    invite_id: int
    hint: str


# Snapshot of a direct or group split expense awaiting deletion.
class SplitExpenseSnapshot(BaseModel):
    model_config = ConfigDict(frozen=True, extra="ignore")

    kind: Literal[ApprovalKind.DELETE_SPLIT_EXPENSE] = Field(default=ApprovalKind.DELETE_SPLIT_EXPENSE)
    split_id: int
    description: str
    amount: str
    currency: str
    spent_on: str
    context_label: str


# Snapshot of a recorded settlement awaiting soft-voiding.
class VoidSettlementSnapshot(BaseModel):
    model_config = ConfigDict(frozen=True, extra="ignore")

    kind: Literal[ApprovalKind.VOID_SETTLEMENT] = Field(default=ApprovalKind.VOID_SETTLEMENT)
    settlement_id: int
    amount: str
    currency: str
    settled_on: str
    payer_name: str
    payee_name: str
    context_label: str


# Snapshot of a Personal Access Token awaiting revocation.
class RevokeTokenSnapshot(BaseModel):
    model_config = ConfigDict(frozen=True, extra="ignore")

    kind: Literal[ApprovalKind.REVOKE_ACCESS_TOKEN] = Field(default=ApprovalKind.REVOKE_ACCESS_TOKEN)
    token_id: int
    name: str
    hint: str


# Snapshot of stored chat conversation history awaiting deletion (one thread or all threads of the owner).
class DeleteConversationSnapshot(BaseModel):
    model_config = ConfigDict(frozen=True, extra="ignore")

    kind: Literal[ApprovalKind.DELETE_CONVERSATION] = Field(default=ApprovalKind.DELETE_CONVERSATION)
    target_thread_id: str | None = Field(default=None)
    delete_all: bool = Field(default=False)


ApprovalPayload = Annotated[
    ExpenseSnapshot
    | SplitContactSnapshot
    | SplitGroupActionSnapshot
    | TransferOwnershipSnapshot
    | RevokeInviteSnapshot
    | SplitExpenseSnapshot
    | VoidSettlementSnapshot
    | RevokeTokenSnapshot
    | DeleteConversationSnapshot,
    Field(discriminator="kind"),
]

_APPROVAL_PAYLOAD: TypeAdapter[ApprovalPayload] = TypeAdapter(ApprovalPayload)


def parse_approval_payload(kind: str, raw: dict[str, Any]) -> ApprovalPayload:
    """Validate stored `(kind, payload)` database columns back into a typed `ApprovalPayload`."""
    return _APPROVAL_PAYLOAD.validate_python({**raw, "kind": kind})


# What TakeApproval returns: the card's typed payload, plus when it was originally shown.
class PendingCard(BaseModel):
    model_config = ConfigDict(frozen=True)

    payload: ApprovalPayload
    created_at: datetime
