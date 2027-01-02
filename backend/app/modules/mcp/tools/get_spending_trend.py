"""The get_spending_trend MCP tool: monthly totals in BASE_CURRENCY across the last 1..24 months."""

from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.core.clock import clock_today
from app.modules import expenses
from app.modules.mcp.caller import current_caller, current_display_currency, current_timezone
from app.modules.mcp.contracts import ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import READS_ONLY, tool_errors


def register_get_spending_trend(server: MCPServer, context: ToolContext) -> None:
    """Register `get_spending_trend` on `server`."""
    bus, clock = context.bus, context.clock

    # Returns month-by-month spending totals in the caller's display currency ending at the caller's current month.
    @server.tool(
        name=ToolName.GET_SPENDING_TREND,
        annotations=READS_ONLY,
        description=(
            "Get month-by-month spending totals in the user's display currency across the last N months (1 to "
            f"{expenses.MAX_TREND_MONTHS}, default {expenses.DEFAULT_TREND_MONTHS}), oldest first, including 0-spend "
            "months. Shown as a bar chart card in the web panel."
        ),
    )
    def get_spending_trend(
        months: Annotated[
            int,
            Field(
                description=(
                    f"Number of months to include (1-{expenses.MAX_TREND_MONTHS}, "
                    f"default {expenses.DEFAULT_TREND_MONTHS})."
                ),
                ge=1,
                le=expenses.MAX_TREND_MONTHS,
            ),
        ] = expenses.DEFAULT_TREND_MONTHS,
    ) -> expenses.MonthlyTrend:
        with tool_errors():
            owner = current_caller()
            today = clock_today(clock, current_timezone())
            return bus.ask(
                expenses.GetMonthlyTrend(
                    owner_id=owner,
                    months=months,
                    until=today,
                    display_currency=current_display_currency(),
                )
            )
