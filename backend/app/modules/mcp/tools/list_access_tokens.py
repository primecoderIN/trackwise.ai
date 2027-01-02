"""The list_access_tokens MCP tool: list the signed-in caller's Personal Access Tokens (metadata only).

Part of the mcp adapter. Never exposes raw token strings (only SHA-256 hashes and 4-char hints exist in storage).
"""

from mcp.server.mcpserver import MCPServer

from app.modules import accounts
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import AccessTokenList, ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import READS_ONLY, tool_errors


def register_list_access_tokens(server: MCPServer, context: ToolContext) -> None:
    """Register `list_access_tokens` on `server`."""
    bus = context.bus

    # Lists personal access tokens (id, name, 4-char hint, timestamps, expired flag; never raw secrets).
    @server.tool(
        name=ToolName.LIST_ACCESS_TOKENS,
        annotations=READS_ONLY,
        description="List the signed-in user's Personal Access Tokens (id, name, 4-character hint, expiry, and "
        "last-used time; plaintext secrets are never stored).",
    )
    def list_access_tokens() -> AccessTokenList:
        with tool_errors():
            owner = current_caller()
            tokens = bus.ask(accounts.ListAccessTokens(owner_id=owner))
            return AccessTokenList(count=len(tokens), tokens=tokens)
