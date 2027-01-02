"""The delete_split_contact MCP tool: permanently delete an unreferenced private split contact."""

from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.core.ids import RecordId
from app.modules import splits
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import CONFIRM_ARGUMENT, SplitContactDeleted, ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import CHANGES_DATA, require_arguments, tool_errors

NOT_CONFIRMED = f"Nothing was deleted: pass {CONFIRM_ARGUMENT}=true only after explicit confirmation."


def register_delete_split_contact(server: MCPServer, context: ToolContext) -> None:
    """Register `delete_split_contact` on `server`."""
    bus = context.bus

    # Deletes an unreferenced private contact (contacts with split/settlement/group history must be archived instead).
    @server.tool(
        name=ToolName.DELETE_SPLIT_CONTACT,
        annotations=CHANGES_DATA,
        description=(
            f"Permanently delete an unreferenced private split contact (contacts with history should be archived with "
            f"{ToolName.SAVE_SPLIT_CONTACT}). Requires {CONFIRM_ARGUMENT}=true."
        ),
    )
    def delete_split_contact(
        contact_id: Annotated[RecordId, Field(description=f"Contact id from {ToolName.LIST_SPLIT_CONTACTS}.")],
        confirmed: Annotated[bool, Field(description="Set to true only after explicit user confirmation.")] = False,
    ) -> SplitContactDeleted:
        with tool_errors():
            if confirmed is not True:
                raise ValueError(NOT_CONFIRMED)
            bus.execute(splits.DeleteContact(owner_id=current_caller(), contact_id=contact_id))
            return SplitContactDeleted(deleted_contact_id=contact_id)

    require_arguments(delete_split_contact, "contact_id", CONFIRM_ARGUMENT)
