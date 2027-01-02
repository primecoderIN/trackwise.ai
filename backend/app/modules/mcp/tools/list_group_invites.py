"""The list_group_invites MCP tool: list active and historical invite links for a Shared group owned by the caller."""

from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.core.ids import RecordId
from app.modules import splits
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import SplitInviteList, ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import READS_ONLY, tool_errors


def register_list_group_invites(server: MCPServer, context: ToolContext) -> None:
    """Register `list_group_invites` on `server`."""
    bus = context.bus

    # Lists invite audit metadata (hint, target guest seat, uses, expiry; never raw tokens).
    @server.tool(
        name=ToolName.LIST_GROUP_INVITES,
        annotations=READS_ONLY,
        description="List invite links for a Shared split group you own (metadata and 4-char hints only).",
    )
    def list_group_invites(
        group_id: Annotated[RecordId, Field(description="Shared split group id.")],
    ) -> SplitInviteList:
        with tool_errors():
            invites = bus.ask(splits.ListGroupInvites(owner_id=current_caller(), group_id=group_id))
            return SplitInviteList(group_id=group_id, count=len(invites), invites=invites)
