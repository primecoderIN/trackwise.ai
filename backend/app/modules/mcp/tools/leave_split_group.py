"""The leave_split_group MCP tool: leave a Shared split group once the caller's balance across currencies is zero."""

from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.core.ids import RecordId
from app.modules import splits
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import CONFIRM_ARGUMENT, SplitGroupRemoved, ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import CHANGES_DATA, require_arguments, tool_errors

NOT_CONFIRMED = f"Did not leave group: pass {CONFIRM_ARGUMENT}=true only after explicit confirmation."


def register_leave_split_group(server: MCPServer, context: ToolContext) -> None:
    """Register `leave_split_group` on `server`."""
    bus = context.bus

    # Non-owner active members may leave once settled; owners must transfer ownership first.
    @server.tool(
        name=ToolName.LEAVE_SPLIT_GROUP,
        annotations=CHANGES_DATA,
        description=(
            f"Leave a Shared split group once your balance in every currency is zero (group owners must transfer "
            f"ownership first). Requires {CONFIRM_ARGUMENT}=true."
        ),
    )
    def leave_split_group(
        group_id: Annotated[RecordId, Field(description=f"Shared group id from {ToolName.LIST_SPLIT_GROUPS}.")],
        confirmed: Annotated[bool, Field(description="Set to true only after explicit user confirmation.")] = False,
    ) -> SplitGroupRemoved:
        with tool_errors():
            if confirmed is not True:
                raise ValueError(NOT_CONFIRMED)
            bus.execute(splits.LeaveGroup(user_id=current_caller(), group_id=group_id))
            return SplitGroupRemoved(group_id=group_id, action="left")

    require_arguments(leave_split_group, "group_id", CONFIRM_ARGUMENT)
