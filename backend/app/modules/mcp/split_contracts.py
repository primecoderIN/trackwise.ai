"""Typed MCP result contracts for the Splits tool suite.

Separated from `mcp/contracts.py` so both contract files remain under 180 lines; re-exported from `mcp/contracts.py`
and `mcp/__init__.py`.
"""

from pydantic import BaseModel

from app.modules import budgets, splits


# list_split_contacts's result.
class SplitContactList(BaseModel):
    count: int
    contacts: list[splits.ContactRead]


# delete_split_contact's result.
class SplitContactDeleted(BaseModel):
    deleted_contact_id: int


# list_split_groups's result.
class SplitGroupList(BaseModel):
    count: int
    groups: list[splits.GroupSummaryRead]


# delete_split_group's / leave_split_group's result.
class SplitGroupRemoved(BaseModel):
    group_id: int
    action: str


# list_group_invites's result.
class SplitInviteList(BaseModel):
    group_id: int
    count: int
    invites: list[splits.InviteRead]


# revoke_group_invite's result.
class SplitInviteRevoked(BaseModel):
    group_id: int
    revoked_invite_id: int


# create_split_expense's / update_split_expense's / manage_split_expense_link's result.
class SplitExpenseResult(BaseModel):
    split: splits.SplitExpenseRead
    budget_alerts: list[budgets.BudgetAlert] = []
    recorded_personal_expense: bool = False


# delete_split_expense's result.
class SplitExpenseDeleted(BaseModel):
    deleted_split_id: int


__all__ = [
    "SplitContactDeleted",
    "SplitContactList",
    "SplitExpenseDeleted",
    "SplitExpenseResult",
    "SplitGroupList",
    "SplitGroupRemoved",
    "SplitInviteList",
    "SplitInviteRevoked",
]
