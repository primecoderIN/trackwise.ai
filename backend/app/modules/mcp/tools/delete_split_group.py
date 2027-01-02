"""The delete_split_group MCP tool: permanently delete an empty split group owned by the caller."""

from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.core.ids import RecordId
from app.modules import splits
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import CONFIRM_ARGUMENT, SplitGroupRemoved, ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import CHANGES_DATA, require_arguments, tool_errors

NOT_CONFIRMED = f"Nothing was deleted: pass {CONFIRM_ARGUMENT}=true only after explicit confirmation."


def register_delete_split_group(server: MCPServer, context: ToolContext) -> None:
    """Register `delete_split_group` on `server`."""
    bus = context.bus

    # Deletes an empty split group (groups with splits or settlements must be archived instead).
    @server.tool(
        name=ToolName.DELETE_SPLIT_GROUP,
        annotations=CHANGES_DATA,
        description=(
            f"Permanently delete a split group you own that has zero splits and zero settlements (otherwise archive it "
            f"with {ToolName.UPDATE_SPLIT_GROUP}). Requires {CONFIRM_ARGUMENT}=true."
        ),
    )
    def delete_split_group(
        group_id: Annotated[RecordId, Field(description=f"Group id from {ToolName.LIST_SPLIT_GROUPS}.")],
        confirmed: Annotated[bool, Field(description="Set to true only after explicit user confirmation.")] = False,
    ) -> SplitGroupRemoved:
        with tool_errors():
            if confirmed is not True:
                raise ValueError(NOT_CONFIRMED)
            bus.execute(splits.DeleteGroup(owner_id=current_caller(), group_id=group_id))
            return SplitGroupRemoved(group_id=group_id, action="deleted")

    require_arguments(delete_split_group, "group_id", CONFIRM_ARGUMENT)
