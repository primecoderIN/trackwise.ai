"""The MCP server's contract: tool names, argument names, resource addresses, and every tool's result.

Each tool returns one of the models below. The MCP SDK publishes its JSON Schema as the tool's
`outputSchema` and sends the result as `structuredContent`, so any client (the assistant included)
gets typed data instead of guessing at keys inside a JSON string.

This file has no server code, so a client can import it without loading the server. It is the mcp
module's contract layer: the package's __init__.py exports all of it. Used by the server's own files
and by the assistant, which calls the tools by these names and reads their typed results.

The Pydantic models and enums below are part of the published schemas (their docstrings become schema
descriptions), so notes for people reading the code are `#` comments.
"""

from datetime import date
from decimal import Decimal
from enum import StrEnum

from pydantic import BaseModel, ConfigDict

from app.modules.accounts import AccessTokenRead, CurrentUser
from app.modules.budgets import BudgetAlert
from app.modules.conversations import ThreadSummaryRead
from app.modules.expenses import MonthlySummary, MonthlyTrend, MonthTotal, PaymentMethod
from app.modules.mcp.split_contracts import (
    SplitContactDeleted,
    SplitContactList,
    SplitExpenseDeleted,
    SplitExpenseResult,
    SplitGroupList,
    SplitGroupRemoved,
    SplitInviteList,
    SplitInviteRevoked,
)

# How a client authenticates to /mcp/ over HTTP: "Authorization: Bearer <personal access token>" (D191).
AUTHORIZATION_HEADER = "Authorization"
BEARER_SCHEME = "Bearer"

# The name the server gives clients when they connect.
SERVER_NAME = "spendwise"


# Every tool's name, in one place: the server registers the tools under these names, and the assistant
# calls them, labels them and picks their cards by them.
class ToolName(StrEnum):
    ADD_EXPENSE = "add_expense"
    LIST_EXPENSES = "list_expenses"
    GET_EXPENSE = "get_expense"
    GET_SUMMARY = "get_summary"
    GET_SPENDING_TREND = "get_spending_trend"
    LIST_CATEGORIES = "list_categories"
    UPDATE_EXPENSE = "update_expense"
    DELETE_EXPENSE = "delete_expense"
    GET_MONTHLY_REPORT = "get_monthly_report"
    GET_BUDGETS = "get_budgets"
    SET_BUDGET = "set_budget"
    REMOVE_BUDGET = "remove_budget"
    GET_ACCOUNT_PROFILE = "get_account_profile"
    UPDATE_ACCOUNT_PREFERENCES = "update_account_preferences"
    LIST_ACCESS_TOKENS = "list_access_tokens"
    REVOKE_ACCESS_TOKEN = "revoke_access_token"
    LIST_CONVERSATION_THREADS = "list_conversation_threads"
    DELETE_CONVERSATION_HISTORY = "delete_conversation_history"
    GET_SPLITS_OVERVIEW = "get_splits_overview"
    GET_SPLIT_PROFILE = "get_split_profile"
    UPDATE_SPLIT_PROFILE = "update_split_profile"
    LIST_SPLIT_CONTACTS = "list_split_contacts"
    SAVE_SPLIT_CONTACT = "save_split_contact"
    DELETE_SPLIT_CONTACT = "delete_split_contact"
    LIST_SPLIT_GROUPS = "list_split_groups"
    GET_SPLIT_GROUP = "get_split_group"
    CREATE_SPLIT_GROUP = "create_split_group"
    UPDATE_SPLIT_GROUP = "update_split_group"
    DELETE_SPLIT_GROUP = "delete_split_group"
    LEAVE_SPLIT_GROUP = "leave_split_group"
    TRANSFER_SPLIT_GROUP_OWNERSHIP = "transfer_split_group_ownership"
    LIST_GROUP_INVITES = "list_group_invites"
    REVOKE_GROUP_INVITE = "revoke_group_invite"
    LIST_SPLIT_EXPENSES = "list_split_expenses"
    GET_SPLIT_EXPENSE = "get_split_expense"
    CREATE_SPLIT_EXPENSE = "create_split_expense"
    UPDATE_SPLIT_EXPENSE = "update_split_expense"
    DELETE_SPLIT_EXPENSE = "delete_split_expense"
    MANAGE_SPLIT_EXPENSE_LINK = "manage_split_expense_link"
    LIST_SETTLEMENTS = "list_settlements"
    RECORD_SETTLEMENT = "record_settlement"
    VOID_SETTLEMENT = "void_settlement"


# Argument names other code refers to. The server checks at start-up that its tools really have them.
EXPENSE_ID_ARGUMENT = "expense_id"
# delete_expense's required interlock: only a real `true` deletes.
CONFIRM_ARGUMENT = "confirmed"
# delete_expense's optional precondition: delete only if the expense is still at this version.
EXPECTED_VERSION_ARGUMENT = "expected_version"
# update_expense's switch for removing the note.
CLEAR_NOTE_ARGUMENT = "clear_note"


# Where each resource lives. The assistant reads CATEGORIES to learn the category names.
class ResourceUri(StrEnum):
    CATEGORIES = "expenses://categories"
    RECENT = "expenses://recent"


# How every tool and the "recent" resource show an expense (views.to_view builds it from ExpenseRead).
class ExpenseView(BaseModel):
    """An expense as the tools show it: the category by name, the amount in major units."""

    model_config = ConfigDict(frozen=True)

    id: int
    amount: Decimal
    currency: str
    # The same amount in the base currency (D204): what totals count. Equal to `amount` when already in the base
    # currency; null only for an expense in another currency saved before it could be converted.
    base_amount: Decimal | None
    category: str
    merchant: str
    note: str | None
    spent_on: date
    payment_method: PaymentMethod
    version: int  # raised on every change; pass it to delete_expense as expected_version


# add_expense's result: the expense as stored, and the budgets the save pushed near (80%) or over their monthly limit
# (Phase 27, D211; empty when none).
class ExpenseSaved(BaseModel):
    saved: ExpenseView
    budget_alerts: list[BudgetAlert] = []


# get_expense's result.
class ExpenseFound(BaseModel):
    expense: ExpenseView


# update_expense's result: the expense after the change (its version raised by one), and the budgets the change pushed
# near or over their limit, as for add_expense.
class ExpenseUpdated(BaseModel):
    updated: ExpenseView
    budget_alerts: list[BudgetAlert] = []


# delete_expense's result: the expense as it was just before it was deleted.
class ExpenseDeleted(BaseModel):
    deleted: ExpenseView


# list_expenses's result: at most MAX_ROWS (tools/list_expenses.py) expenses, newest first.
class ExpenseSearch(BaseModel):
    # How many match in total; `expenses` holds at most the newest few of them.
    count: int
    expenses: list[ExpenseView]
    # True when more matched than `expenses` holds, so the model knows to narrow the filters.
    truncated: bool


# get_summary's result. Built on the expenses module's own summary, so both answers stay the same shape.
class MonthSpending(MonthlySummary):
    """One month's spending (see expenses.MonthlySummary), plus the month before, for comparison."""

    previous_month: MonthTotal


# get_account_profile's result.
class AccountProfileFound(BaseModel):
    profile: CurrentUser


# update_account_preferences's result: updated profile and optional newly switched UI language code.
class AccountPreferencesUpdated(BaseModel):
    profile: CurrentUser
    switched_language: str | None = None


# list_access_tokens's result: metadata only, never raw token values.
class AccessTokenList(BaseModel):
    count: int
    tokens: list[AccessTokenRead]


# revoke_access_token's result.
class AccessTokenRevoked(BaseModel):
    revoked_token_id: int


# One category with its monthly spending figure for list_categories.
class CategorySummaryItem(BaseModel):
    id: int
    name: str
    icon: str
    month_spent: Decimal
    expense_count: int


# list_categories's result.
class CategoryListResult(BaseModel):
    month: str
    currency: str
    categories: list[CategorySummaryItem]


# list_conversation_threads's result.
class ConversationThreadList(BaseModel):
    count: int
    threads: list[ThreadSummaryRead]


# delete_conversation_history's result.
class ConversationHistoryDeleted(BaseModel):
    deleted_messages: int
    delete_all: bool
    thread_id: str | None = None


__all__ = [
    "AUTHORIZATION_HEADER",
    "BEARER_SCHEME",
    "CLEAR_NOTE_ARGUMENT",
    "CONFIRM_ARGUMENT",
    "EXPECTED_VERSION_ARGUMENT",
    "EXPENSE_ID_ARGUMENT",
    "SERVER_NAME",
    "AccessTokenList",
    "AccessTokenRevoked",
    "AccountPreferencesUpdated",
    "AccountProfileFound",
    "CategoryListResult",
    "CategorySummaryItem",
    "ConversationHistoryDeleted",
    "ConversationThreadList",
    "ExpenseDeleted",
    "ExpenseFound",
    "ExpenseSaved",
    "ExpenseSearch",
    "ExpenseUpdated",
    "ExpenseView",
    "MonthSpending",
    "MonthlyTrend",
    "ResourceUri",
    "SplitContactDeleted",
    "SplitContactList",
    "SplitExpenseDeleted",
    "SplitExpenseResult",
    "SplitGroupList",
    "SplitGroupRemoved",
    "SplitInviteList",
    "SplitInviteRevoked",
    "ToolName",
]
