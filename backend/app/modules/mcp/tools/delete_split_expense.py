"""The delete_split_expense MCP tool: delete an unlocked split expense (creator or group owner only)."""

from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.core.ids import RecordId
from app.modules import splits
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import CONFIRM_ARGUMENT, SplitExpenseDeleted, ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import CHANGES_DATA, require_arguments, tool_errors

NOT_CONFIRMED = f"Nothing was deleted: pass {CONFIRM_ARGUMENT}=true only after explicit confirmation."


def register_delete_split_expense(server: MCPServer, context: ToolContext) -> None:
    """Register `delete_split_expense` on `server`."""
    bus = context.bus

    # Deletes an unlocked split expense (creator or group owner only).
    @server.tool(
        name=ToolName.DELETE_SPLIT_EXPENSE,
        annotations=CHANGES_DATA,
        description=(
            f"Delete a split expense (creator or group owner only; blocked if locked by a later settlement). "
            f"Requires {CONFIRM_ARGUMENT}=true."
        ),
    )
    def delete_split_expense(
        split_id: Annotated[RecordId, Field(description=f"Split id from {ToolName.LIST_SPLIT_EXPENSES}.")],
        confirmed: Annotated[bool, Field(description="Set to true only after explicit user confirmation.")] = False,
    ) -> SplitExpenseDeleted:
        with tool_errors():
            if confirmed is not True:
                raise ValueError(NOT_CONFIRMED)
            bus.execute(splits.DeleteSplitExpense(user_id=current_caller(), split_id=split_id))
            return SplitExpenseDeleted(deleted_split_id=split_id)

    require_arguments(delete_split_expense, "split_id", CONFIRM_ARGUMENT)
