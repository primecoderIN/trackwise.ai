"""The get_split_expense MCP tool: inspect one split expense and its per-participant shares."""

from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.core.ids import RecordId
from app.modules import splits
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import READS_ONLY, tool_errors


def register_get_split_expense(server: MCPServer, context: ToolContext) -> None:
    """Register `get_split_expense` on `server`."""
    bus = context.bus

    # Reads one split expense, its shares, settlement lock status, and the caller's private personal expense link.
    @server.tool(
        name=ToolName.GET_SPLIT_EXPENSE,
        annotations=READS_ONLY,
        description="Get one split expense by split_id, including every participant's share and your personal link.",
    )
    def get_split_expense(
        split_id: Annotated[RecordId, Field(description=f"Split expense id from {ToolName.LIST_SPLIT_EXPENSES}.")],
    ) -> splits.SplitExpenseRead:
        with tool_errors():
            return bus.ask(splits.GetSplitExpense(user_id=current_caller(), split_id=split_id))
