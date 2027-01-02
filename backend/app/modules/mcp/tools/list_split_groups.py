"""The list_split_groups MCP tool: list Personal and Shared split groups the caller belongs to."""

from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.modules import splits
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import SplitGroupList, ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import READS_ONLY, tool_errors


def register_list_split_groups(server: MCPServer, context: ToolContext) -> None:
    """Register `list_split_groups` on `server`."""
    bus = context.bus

    # Lists Personal and Shared groups the caller actively belongs to, with per-currency balances.
    @server.tool(
        name=ToolName.LIST_SPLIT_GROUPS,
        annotations=READS_ONLY,
        description=(
            "List all Personal and Shared split groups the user belongs to, including their per-currency balances."
        ),
    )
    def list_split_groups(
        include_archived: Annotated[bool, Field(description="Include archived groups when true.")] = False,
    ) -> SplitGroupList:
        with tool_errors():
            groups = bus.ask(splits.ListGroups(user_id=current_caller(), include_archived=include_archived))
            return SplitGroupList(count=len(groups), groups=groups)
