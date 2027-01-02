"""The get_split_profile MCP tool: inspect the caller's optional UPI ID and group-sharing opt-in."""

from mcp.server.mcpserver import MCPServer

from app.modules import splits
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import READS_ONLY, tool_errors


def register_get_split_profile(server: MCPServer, context: ToolContext) -> None:
    """Register `get_split_profile` on `server`."""
    bus = context.bus

    # Reads the caller's optional UPI receive ID and share_upi_with_groups flag.
    @server.tool(
        name=ToolName.GET_SPLIT_PROFILE,
        annotations=READS_ONLY,
        description="Get the signed-in user's Splits UPI receive profile (upi_id and share_upi_with_groups).",
    )
    def get_split_profile() -> splits.SplitProfileRead:
        with tool_errors():
            return bus.ask(splits.GetSplitProfile(owner_id=current_caller()))
