"""The void_settlement MCP tool: soft-void a recorded settlement while preserving the audit trail."""

from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.core.ids import RecordId
from app.modules import splits
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import CONFIRM_ARGUMENT, ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import CHANGES_DATA, require_arguments, tool_errors

NOT_CONFIRMED = f"Settlement was not voided: pass {CONFIRM_ARGUMENT}=true only after explicit confirmation."


def register_void_settlement(server: MCPServer, context: ToolContext) -> None:
    """Register `void_settlement` on `server`."""
    bus = context.bus

    # Soft-voids a settlement (settlement creator or group owner only; reverses balance effect).
    @server.tool(
        name=ToolName.VOID_SETTLEMENT,
        annotations=CHANGES_DATA,
        description=(
            f"Soft-void a recorded split settlement (reversing its balance effect while preserving the audit trail; "
            f"settlement creator or group owner only). Requires {CONFIRM_ARGUMENT}=true."
        ),
    )
    def void_settlement(
        settlement_id: Annotated[RecordId, Field(description=f"Settlement id from {ToolName.LIST_SETTLEMENTS}.")],
        confirmed: Annotated[bool, Field(description="Set to true only after explicit user confirmation.")] = False,
    ) -> splits.SettlementRead:
        with tool_errors():
            if confirmed is not True:
                raise ValueError(NOT_CONFIRMED)
            user = current_caller()
            bus.execute(splits.VoidSettlement(user_id=user, settlement_id=settlement_id))
            return bus.ask(splits.GetSettlement(user_id=user, settlement_id=settlement_id))

    require_arguments(void_settlement, "settlement_id", CONFIRM_ARGUMENT)
