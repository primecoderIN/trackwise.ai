"""Approval kinds, shared limits, and the personal-expense snapshot for pending approval cards.

The approvals' shared constants and base snapshot model. Other domain snapshots live in snapshots.py so each file
stays compact; persistence/tables.py reads the column lengths here, and __init__.py re-exports the public contract.
"""

from enum import StrEnum
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.modules.mcp import ExpenseView

# An unanswered card stops working after this long, and at most this many are remembered per user.
TTL_MINUTES = 15
MAX_PENDING = 200

# Column and validation bounds for approval_id and kind on pending_approval.
APPROVAL_ID_LENGTH = 64
APPROVAL_KIND_LENGTH = 48

# The card's surface id (what the browser sends back with a click).
ApprovalId = Annotated[str, Field(min_length=1, max_length=APPROVAL_ID_LENGTH)]


# Every destructive or shared-ledger mutation that waits for an explicit Approve click in the web panel.
class ApprovalKind(StrEnum):
    DELETE_EXPENSE = "delete_expense"
    DELETE_SPLIT_CONTACT = "delete_split_contact"
    DELETE_SPLIT_GROUP = "delete_split_group"
    LEAVE_SPLIT_GROUP = "leave_split_group"
    TRANSFER_GROUP_OWNERSHIP = "transfer_group_ownership"
    REVOKE_GROUP_INVITE = "revoke_group_invite"
    DELETE_SPLIT_EXPENSE = "delete_split_expense"
    VOID_SETTLEMENT = "void_settlement"
    REVOKE_ACCESS_TOKEN = "revoke_access_token"
    DELETE_CONVERSATION = "delete_conversation"


class ExpenseSnapshot(BaseModel):
    """The personal expense exactly as an approval card showed it, including optimistic-lock `version`."""

    model_config = ConfigDict(frozen=True, extra="ignore")

    kind: Literal[ApprovalKind.DELETE_EXPENSE] = Field(default=ApprovalKind.DELETE_EXPENSE)
    id: int
    version: int
    amount: str
    currency: str
    category: str
    merchant: str
    note: str | None
    spent_on: str
    payment_method: str

    @classmethod
    def of(cls, expense: ExpenseView) -> ExpenseSnapshot:
        """Build a JSON-normalized snapshot from an MCP `ExpenseView`."""
        return cls.model_validate(expense.model_dump(mode="json"))
