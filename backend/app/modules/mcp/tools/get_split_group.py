"""The get_split_group MCP tool: inspect a group's members, balances, simplified transfers, splits, and settlements."""

from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.modules import splits
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import READS_ONLY, tool_errors


def register_get_split_group(server: MCPServer, context: ToolContext) -> None:
    """Register `get_split_group` on `server`."""
    bus, split_views = context.bus, context.split_views

    # Returns full group detail (members, balances, simplified min-cash-flow transfers, splits, and settlements).
    @server.tool(
        name=ToolName.GET_SPLIT_GROUP,
        annotations=READS_ONLY,
        description=(
            "Get full details of one Personal or Shared split group (by group_id or group_name): members, per-currency "
            "balances, simplified settlements (who pays whom), invites (for owner), splits, and settlements."
        ),
    )
    def get_split_group(
        group_id: Annotated[int, Field(description="Group id (or leave 0 and pass group_name).", ge=0)] = 0,
        group_name: Annotated[str, Field(description="Group name (case-insensitive) when group_id is 0.")] = "",
    ) -> splits.GroupDetailRead:
        with tool_errors():
            user = current_caller()
            gid = split_views.group_id(user, group_id=group_id, group_name=group_name)
            return bus.ask(splits.GetGroupDetail(user_id=user, group_id=gid))
