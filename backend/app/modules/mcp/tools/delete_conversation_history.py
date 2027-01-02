"""The delete_conversation_history MCP tool: permanently delete one stored chat thread or all chat history."""

from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.modules import conversations
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import CONFIRM_ARGUMENT, ConversationHistoryDeleted, ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import CHANGES_DATA, given, require_arguments, tool_errors

NOT_CONFIRMED = f"Nothing was deleted: pass {CONFIRM_ARGUMENT}=true only after the user explicitly confirms."


def register_delete_conversation_history(server: MCPServer, context: ToolContext) -> None:
    """Register `delete_conversation_history` on `server`."""
    bus = context.bus

    # Deletes one stored chat thread or every stored thread belonging to the caller.
    @server.tool(
        name=ToolName.DELETE_CONVERSATION_HISTORY,
        annotations=CHANGES_DATA,
        description=(
            "Permanently delete stored AI chat history: pass thread_id to delete one thread (or leave empty in web "
            f"chat to target the current thread), or set delete_all=true to wipe all threads. "
            f"Requires {CONFIRM_ARGUMENT}=true."
        ),
    )
    def delete_conversation_history(
        thread_id: Annotated[
            str, Field(description="Specific thread_id to delete (leave empty when delete_all=true).")
        ] = "",
        delete_all: Annotated[bool, Field(description="Set to true to delete every stored chat thread.")] = False,
        confirmed: Annotated[bool, Field(description="Set to true only after explicit user confirmation.")] = False,
    ) -> ConversationHistoryDeleted:
        with tool_errors():
            if confirmed is not True:
                raise ValueError(NOT_CONFIRMED)
            owner = current_caller()
            tid = None if delete_all else given(thread_id)
            deleted = bus.execute(
                conversations.DeleteConversation(owner_id=owner, thread_id=tid, delete_all=delete_all)
            )
            return ConversationHistoryDeleted(deleted_messages=deleted, delete_all=delete_all, thread_id=tid)

    require_arguments(delete_conversation_history, "thread_id", "delete_all", CONFIRM_ARGUMENT)
