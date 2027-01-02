"""The revoke_group_invite MCP tool: revoke a Shared split group invite link so it can no longer be used."""

from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.core.ids import RecordId
from app.modules import splits
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import CONFIRM_ARGUMENT, SplitInviteRevoked, ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import CHANGES_DATA, require_arguments, tool_errors

NOT_CONFIRMED = f"Invite was not revoked: pass {CONFIRM_ARGUMENT}=true only after explicit confirmation."


def register_revoke_group_invite(server: MCPServer, context: ToolContext) -> None:
    """Register `revoke_group_invite` on `server`."""
    bus = context.bus

    # Soft-revokes one shared-group invite belonging to the group owner.
    @server.tool(
        name=ToolName.REVOKE_GROUP_INVITE,
        annotations=CHANGES_DATA,
        description=(
            f"Revoke a Shared split group invite link you created (see {ToolName.LIST_GROUP_INVITES}). "
            f"Requires {CONFIRM_ARGUMENT}=true."
        ),
    )
    def revoke_group_invite(
        group_id: Annotated[RecordId, Field(description="Shared split group id.")],
        invite_id: Annotated[RecordId, Field(description="Invite id to revoke.")],
        confirmed: Annotated[bool, Field(description="Set to true only after explicit user confirmation.")] = False,
    ) -> SplitInviteRevoked:
        with tool_errors():
            if confirmed is not True:
                raise ValueError(NOT_CONFIRMED)
            bus.execute(splits.RevokeGroupInvite(owner_id=current_caller(), group_id=group_id, invite_id=invite_id))
            return SplitInviteRevoked(group_id=group_id, revoked_invite_id=invite_id)

    require_arguments(revoke_group_invite, "group_id", "invite_id", CONFIRM_ARGUMENT)
