"""The get_account_profile MCP tool: inspect the signed-in caller's profile and stored preferences.

Part of the mcp adapter. Returns `AccountProfileFound` (`CurrentUser`: name, email, preferred_language,
default_currency, timezone, and terms acceptance metadata).
"""

from mcp.server.mcpserver import MCPServer

from app.modules import accounts
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import AccountProfileFound, ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import READS_ONLY, tool_errors


def register_get_account_profile(server: MCPServer, context: ToolContext) -> None:
    """Register `get_account_profile` on `server`."""
    bus = context.bus

    # Reads the caller's profile and persisted preferences (language, default currency, IANA timezone).
    @server.tool(
        name=ToolName.GET_ACCOUNT_PROFILE,
        annotations=READS_ONLY,
        description="Get the signed-in user's account profile and stored preferences (language, default currency, "
        "permanently locked display currency, and IANA timezone).",
    )
    def get_account_profile() -> AccountProfileFound:
        with tool_errors():
            owner = current_caller()
            user = bus.ask(accounts.GetCurrentUser(user_id=owner))
            return AccountProfileFound(profile=user)
