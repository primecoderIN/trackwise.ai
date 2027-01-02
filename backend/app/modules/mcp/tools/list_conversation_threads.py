"""The list_conversation_threads MCP tool: list the caller's stored chat conversation threads."""

from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.modules import conversations
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import ConversationThreadList, ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import READS_ONLY, tool_errors


def register_list_conversation_threads(server: MCPServer, context: ToolContext) -> None:
    """Register `list_conversation_threads` on `server`."""
    bus = context.bus

    # Lists the signed-in caller's stored chat threads (thread_id, turn_count, updated_at).
    @server.tool(
        name=ToolName.LIST_CONVERSATION_THREADS,
        annotations=READS_ONLY,
        description="List the user's stored AI chat conversation threads, most recently active first.",
    )
    def list_conversation_threads(
        limit: Annotated[int, Field(description="Max threads to list (1-100, default 20).", ge=1, le=100)] = 20,
    ) -> ConversationThreadList:
        with tool_errors():
            owner = current_caller()
            threads = bus.ask(conversations.ListThreads(owner_id=owner, limit=limit))
            return ConversationThreadList(count=len(threads), threads=threads)
