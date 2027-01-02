"""The list_categories MCP tool: list all categories with icons and the caller's monthly spending per category."""

from decimal import Decimal
from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.core.clock import clock_today
from app.core.months import YearMonth
from app.modules import categories, expenses
from app.modules.mcp.caller import current_caller, current_display_currency, current_timezone
from app.modules.mcp.contracts import CategoryListResult, CategorySummaryItem, ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import READS_ONLY, given, tool_errors


def register_list_categories(server: MCPServer, context: ToolContext) -> None:
    """Register `list_categories` on `server`."""
    bus, clock = context.bus, context.clock

    # Lists all categories with icons and the caller's spending per category for the requested (or current) month.
    @server.tool(
        name=ToolName.LIST_CATEGORIES,
        annotations=READS_ONLY,
        description=(
            "List every expense category (id, name, icon) alongside the user's spending and transaction count in "
            "their display currency for the given month (defaults to the current month)."
        ),
    )
    def list_categories(
        month: Annotated[str, Field(description="Optional month as YYYY-MM (leave empty for current month).")] = "",
    ) -> CategoryListResult:
        with tool_errors():
            owner = current_caller()
            raw_month = given(month)
            ym = YearMonth.parse(raw_month) if raw_month else YearMonth.of(clock_today(clock, current_timezone()))
            all_cats = bus.ask(categories.ListCategories())
            display_currency = current_display_currency()
            summary = bus.ask(expenses.GetMonthlySummary(owner_id=owner, month=ym, display_currency=display_currency))
            by_id = {row.category_id: (row.total, row.expense_count) for row in summary.by_category}
            items = [
                CategorySummaryItem(
                    id=cat.id,
                    name=cat.name,
                    icon=cat.icon,
                    month_spent=by_id.get(cat.id, (Decimal("0.00"), 0))[0],
                    expense_count=by_id.get(cat.id, (Decimal("0.00"), 0))[1],
                )
                for cat in all_cats
            ]
            return CategoryListResult(month=str(ym), currency=display_currency, categories=items)
