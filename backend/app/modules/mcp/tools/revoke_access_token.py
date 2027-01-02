"""The revoke_access_token MCP tool: revoke a Personal Access Token so it stops working immediately.

Part of the mcp adapter. Requires `confirmed=True` (`WebPanel` intercepts calls and shows an Approve/Cancel card).
"""

from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.core.ids import RecordId
from app.modules import accounts
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import CONFIRM_ARGUMENT, AccessTokenRevoked, ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import CHANGES_DATA, require_arguments, tool_errors

NOT_CONFIRMED = f"Nothing was revoked: pass {CONFIRM_ARGUMENT}=true only after the user explicitly confirms."


def register_revoke_access_token(server: MCPServer, context: ToolContext) -> None:
    """Register `revoke_access_token` on `server`."""
    bus = context.bus

    # Revokes one personal access token belonging to the caller.
    @server.tool(
        name=ToolName.REVOKE_ACCESS_TOKEN,
        annotations=CHANGES_DATA,
        description=f"Revoke one of the user's Personal Access Tokens (see {ToolName.LIST_ACCESS_TOKENS}). "
        f"Requires {CONFIRM_ARGUMENT}=true.",
    )
    def revoke_access_token(
        token_id: Annotated[RecordId, Field(description=f"The token id from {ToolName.LIST_ACCESS_TOKENS}.")],
        confirmed: Annotated[
            bool,
            Field(description="Set to true only after the user explicitly confirms revoking this token."),
        ] = False,
    ) -> AccessTokenRevoked:
        with tool_errors():
            if confirmed is not True:
                raise ValueError(NOT_CONFIRMED)
            owner = current_caller()
            bus.execute(accounts.RevokeAccessToken(owner_id=owner, token_id=token_id))
            return AccessTokenRevoked(revoked_token_id=token_id)

    require_arguments(revoke_access_token, "token_id", CONFIRM_ARGUMENT)
