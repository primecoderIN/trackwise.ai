"""The trackwise.ai MCP server: tools (actions) and resources (read-only data) for any MCP client.

Part of the mcp adapter. Every tool turns an MCP call into CQRS commands, queries, or application use cases for
`expenses`, `categories`, `reports`, `budgets`, `splits`, `accounts`, and `conversations`, enforcing identical rules
and `owner_id` / membership boundaries as the REST API.
"""

from collections.abc import Callable

from mcp.server.mcpserver import MCPServer

from app.core.clock import Clock
from app.core.cqrs import MessageBus
from app.core.money import BASE_CURRENCY
from app.modules import budgets, expenses, reports, splits
from app.modules.mcp.contracts import SERVER_NAME
from app.modules.mcp.resources import register_resources
from app.modules.mcp.split_views import SplitViews
from app.modules.mcp.tools.add_expense import register_add_expense
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.create_split_expense import register_create_split_expense
from app.modules.mcp.tools.create_split_group import register_create_split_group
from app.modules.mcp.tools.delete_conversation_history import register_delete_conversation_history
from app.modules.mcp.tools.delete_expense import register_delete_expense
from app.modules.mcp.tools.delete_split_contact import register_delete_split_contact
from app.modules.mcp.tools.delete_split_expense import register_delete_split_expense
from app.modules.mcp.tools.delete_split_group import register_delete_split_group
from app.modules.mcp.tools.get_account_profile import register_get_account_profile
from app.modules.mcp.tools.get_budgets import register_get_budgets
from app.modules.mcp.tools.get_expense import register_get_expense
from app.modules.mcp.tools.get_monthly_report import register_get_monthly_report
from app.modules.mcp.tools.get_spending_trend import register_get_spending_trend
from app.modules.mcp.tools.get_split_expense import register_get_split_expense
from app.modules.mcp.tools.get_split_group import register_get_split_group
from app.modules.mcp.tools.get_split_profile import register_get_split_profile
from app.modules.mcp.tools.get_splits_overview import register_get_splits_overview
from app.modules.mcp.tools.get_summary import register_get_summary
from app.modules.mcp.tools.leave_split_group import register_leave_split_group
from app.modules.mcp.tools.list_access_tokens import register_list_access_tokens
from app.modules.mcp.tools.list_categories import register_list_categories
from app.modules.mcp.tools.list_conversation_threads import register_list_conversation_threads
from app.modules.mcp.tools.list_expenses import register_list_expenses
from app.modules.mcp.tools.list_group_invites import register_list_group_invites
from app.modules.mcp.tools.list_settlements import register_list_settlements
from app.modules.mcp.tools.list_split_contacts import register_list_split_contacts
from app.modules.mcp.tools.list_split_expenses import register_list_split_expenses
from app.modules.mcp.tools.list_split_groups import register_list_split_groups
from app.modules.mcp.tools.manage_split_expense_link import register_manage_split_expense_link
from app.modules.mcp.tools.record_settlement import register_record_settlement
from app.modules.mcp.tools.remove_budget import register_remove_budget
from app.modules.mcp.tools.revoke_access_token import register_revoke_access_token
from app.modules.mcp.tools.revoke_group_invite import register_revoke_group_invite
from app.modules.mcp.tools.save_split_contact import register_save_split_contact
from app.modules.mcp.tools.set_budget import register_set_budget
from app.modules.mcp.tools.transfer_split_group_ownership import register_transfer_split_group_ownership
from app.modules.mcp.tools.update_account_preferences import register_update_account_preferences
from app.modules.mcp.tools.update_expense import register_update_expense
from app.modules.mcp.tools.update_split_expense import register_update_split_expense
from app.modules.mcp.tools.update_split_group import register_update_split_group
from app.modules.mcp.tools.update_split_profile import register_update_split_profile
from app.modules.mcp.tools.void_settlement import register_void_settlement
from app.modules.mcp.views import ExpenseViews

INSTRUCTIONS = (
    f"Tools and resources for trackwise.ai: personal expenses, summaries, trends, categories, budgets, monthly "
    f"reports, personal & shared bill splits, settlements, and account preferences. Personal totals, budgets, and "
    f"reports are in {BASE_CURRENCY}; splits track balances independently per currency and per group/contact."
)

ToolRegistrar = Callable[[MCPServer, ToolContext], None]

# Deterministic tool registration order exposed to MCP clients and the in-process AI assistant.
TOOL_REGISTRARS: tuple[ToolRegistrar, ...] = (
    register_add_expense,
    register_list_expenses,
    register_get_expense,
    register_get_summary,
    register_get_spending_trend,
    register_list_categories,
    register_update_expense,
    register_delete_expense,
    register_get_monthly_report,
    register_get_budgets,
    register_set_budget,
    register_remove_budget,
    register_get_splits_overview,
    register_get_split_profile,
    register_update_split_profile,
    register_list_split_contacts,
    register_save_split_contact,
    register_delete_split_contact,
    register_list_split_groups,
    register_get_split_group,
    register_create_split_group,
    register_update_split_group,
    register_delete_split_group,
    register_leave_split_group,
    register_transfer_split_group_ownership,
    register_list_group_invites,
    register_revoke_group_invite,
    register_list_split_expenses,
    register_get_split_expense,
    register_create_split_expense,
    register_update_split_expense,
    register_delete_split_expense,
    register_manage_split_expense_link,
    register_list_settlements,
    register_record_settlement,
    register_void_settlement,
    register_get_account_profile,
    register_update_account_preferences,
    register_list_access_tokens,
    register_revoke_access_token,
    register_list_conversation_threads,
    register_delete_conversation_history,
)


def create_server(
    bus: MessageBus,
    recorder: expenses.ExpenseRecorder,
    monthly_reports: reports.MonthlyReports,
    clock: Clock,
    budget_watch: budgets.BudgetWatch,
) -> MCPServer:
    """Build the MCP server with every domain tool and resource registered in `TOOL_REGISTRARS` order."""
    server = MCPServer(SERVER_NAME, instructions=INSTRUCTIONS)
    views = ExpenseViews(bus)
    split_views = SplitViews(bus)
    split_recorder = splits.SplitRecorder(bus, recorder, budget_watch)
    context = ToolContext(
        bus=bus,
        views=views,
        split_views=split_views,
        recorder=recorder,
        split_recorder=split_recorder,
        monthly_reports=monthly_reports,
        clock=clock,
        budget_watch=budget_watch,
    )
    for register in TOOL_REGISTRARS:
        register(server, context)
    register_resources(server, bus, views)
    return server
