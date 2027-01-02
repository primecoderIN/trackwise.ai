"""The list_split_contacts MCP tool: list the caller's private 1-on-1 split contacts."""

from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.modules import splits
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import SplitContactList, ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import READS_ONLY, tool_errors


def register_list_split_contacts(server: MCPServer, context: ToolContext) -> None:
    """Register `list_split_contacts` on `server`."""
    bus = context.bus

    # Lists private split contacts belonging to the caller.
    @server.tool(
        name=ToolName.LIST_SPLIT_CONTACTS,
        annotations=READS_ONLY,
        description="List the user's private 1-on-1 split contacts (id, name, optional upi_id, note, archived state).",
    )
    def list_split_contacts(
        include_archived: Annotated[bool, Field(description="Include archived contacts when true.")] = False,
    ) -> SplitContactList:
        with tool_errors():
            contacts = bus.ask(splits.ListContacts(owner_id=current_caller(), include_archived=include_archived))
            return SplitContactList(count=len(contacts), contacts=contacts)
