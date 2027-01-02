"""The transfer_split_group_ownership MCP tool: transfer ownership of a Shared group to another registered member."""

from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.core.ids import RecordId
from app.modules import splits
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import CONFIRM_ARGUMENT, ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import CHANGES_DATA, require_arguments, tool_errors

NOT_CONFIRMED = f"Ownership was not transferred: pass {CONFIRM_ARGUMENT}=true only after explicit confirmation."


def register_transfer_split_group_ownership(server: MCPServer, context: ToolContext) -> None:
    """Register `transfer_split_group_ownership` on `server`."""
    bus = context.bus

    # Transfers ownership of a Shared split group to another active registered member.
    @server.tool(
        name=ToolName.TRANSFER_SPLIT_GROUP_OWNERSHIP,
        annotations=CHANGES_DATA,
        description=(
            f"Transfer ownership of a Shared split group you own to another active registered member "
            f"(see {ToolName.GET_SPLIT_GROUP}). Requires {CONFIRM_ARGUMENT}=true."
        ),
    )
    def transfer_split_group_ownership(
        group_id: Annotated[RecordId, Field(description="Shared split group id.")],
        target_member_id: Annotated[RecordId, Field(description="Active registered member_id to make group owner.")],
        confirmed: Annotated[bool, Field(description="Set to true only after explicit user confirmation.")] = False,
    ) -> splits.GroupDetailRead:
        with tool_errors():
            if confirmed is not True:
                raise ValueError(NOT_CONFIRMED)
            owner = current_caller()
            bus.execute(
                splits.TransferGroupOwnership(owner_id=owner, group_id=group_id, target_member_id=target_member_id)
            )
            return bus.ask(splits.GetGroupDetail(user_id=owner, group_id=group_id))

    require_arguments(transfer_split_group_ownership, "group_id", "target_member_id", CONFIRM_ARGUMENT)
