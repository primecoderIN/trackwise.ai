"""The remove_budget MCP tool: clear the caller's monthly overall or per-category budget limit."""

from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.core.clock import clock_today
from app.core.months import YearMonth
from app.modules import budgets
from app.modules.mcp.caller import current_caller, current_display_currency, current_timezone
from app.modules.mcp.contracts import ResourceUri, ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import ADDS_DATA, given, tool_errors


def register_remove_budget(server: MCPServer, context: ToolContext) -> None:
    """Register `remove_budget` on `server`."""
    bus, views, clock = context.bus, context.views, context.clock

    # Removes a standing monthly budget limit (no expense history is lost; executes directly like set_budget).
    @server.tool(
        name=ToolName.REMOVE_BUDGET,
        annotations=ADDS_DATA,
        description=(
            "Remove (clear) one of the user's monthly budget limits: pass a category name to remove that category's "
            "limit, or leave category empty to remove the overall monthly limit. Answers with updated budget status."
        ),
    )
    def remove_budget(
        category: Annotated[
            str,
            Field(description=f"Category name (see {ResourceUri.CATEGORIES}); leave empty for the overall budget."),
        ] = "",
    ) -> budgets.BudgetStatus:
        with tool_errors():
            owner = current_caller()
            today = clock_today(clock, current_timezone())
            category_id = views.category_id(category) if given(category) else None
            bus.execute(budgets.RemoveBudget(owner_id=owner, category_id=category_id))
            return bus.ask(
                budgets.GetBudgetStatus(
                    owner_id=owner,
                    month=YearMonth.of(today),
                    today=today,
                    display_currency=current_display_currency(),
                )
            )
