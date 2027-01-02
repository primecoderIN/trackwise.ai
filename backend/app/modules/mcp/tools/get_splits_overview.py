"""The get_splits_overview MCP tool: directional per-currency totals, groups summary, and per-person obligations."""

from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.modules import splits
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import READS_ONLY, tool_errors


def register_get_splits_overview(server: MCPServer, context: ToolContext) -> None:
    """Register `get_splits_overview` on `server`."""
    bus = context.bus

    # Returns non-netted directional totals per currency, active/archived groups, People balances, and UPI profile.
    @server.tool(
        name=ToolName.GET_SPLITS_OVERVIEW,
        annotations=READS_ONLY,
        description=(
            "Get the user's bill-splitting overview: directional per-currency totals (owed_to_you and you_owe), "
            "all split groups, per-person obligations by context, private contacts, and UPI profile."
        ),
    )
    def get_splits_overview(
        include_archived: Annotated[bool, Field(description="Include archived groups and contacts.")] = False,
    ) -> splits.SplitsOverviewRead:
        with tool_errors():
            return bus.ask(splits.GetSplitsOverview(user_id=current_caller(), include_archived=include_archived))
