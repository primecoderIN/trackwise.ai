"""Human in the loop: destructive and shared-ledger mutations the assistant executes only after user approval.

In the web panel the model never executes destructive actions directly: the target record is looked up, verified,
and shown on an Approve/Cancel card. Pressing Approve runs the exact snapshotted action from `pending_approval`
with zero LLM calls (no tokens spent, immune to client tampering).
"""

from app.modules.assistant.approvals.commands.request_approval import RequestApproval
from app.modules.assistant.approvals.commands.restore_approval import RestoreApproval
from app.modules.assistant.approvals.commands.take_approval import TakeApproval
from app.modules.assistant.approvals.models import (
    APPROVAL_ID_LENGTH,
    APPROVAL_KIND_LENGTH,
    MAX_PENDING,
    TTL_MINUTES,
    ApprovalId,
    ApprovalKind,
    ExpenseSnapshot,
)
from app.modules.assistant.approvals.snapshots import (
    ApprovalPayload,
    DeleteConversationSnapshot,
    PendingCard,
    RevokeInviteSnapshot,
    RevokeTokenSnapshot,
    SplitContactSnapshot,
    SplitExpenseSnapshot,
    SplitGroupActionSnapshot,
    TransferOwnershipSnapshot,
    VoidSettlementSnapshot,
    parse_approval_payload,
)

__all__ = [
    "APPROVAL_ID_LENGTH",
    "APPROVAL_KIND_LENGTH",
    "MAX_PENDING",
    "TTL_MINUTES",
    "ApprovalId",
    "ApprovalKind",
    "ApprovalPayload",
    "DeleteConversationSnapshot",
    "ExpenseSnapshot",
    "PendingCard",
    "RequestApproval",
    "RestoreApproval",
    "RevokeInviteSnapshot",
    "RevokeTokenSnapshot",
    "SplitContactSnapshot",
    "SplitExpenseSnapshot",
    "SplitGroupActionSnapshot",
    "TakeApproval",
    "TransferOwnershipSnapshot",
    "VoidSettlementSnapshot",
    "parse_approval_payload",
]
