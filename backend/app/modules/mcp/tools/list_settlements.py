"""The list_settlements MCP tool: list active and voided split settlements visible to the caller."""

from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.modules import splits
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import READS_ONLY, given, tool_errors


def register_list_settlements(server: MCPServer, context: ToolContext) -> None:
    """Register `list_settlements` on `server`."""
    bus = context.bus

    # Lists settlements newest-first, optionally filtered by group, contact, currency, or voided status.
    @server.tool(
        name=ToolName.LIST_SETTLEMENTS,
        annotations=READS_ONLY,
        description=(
            "List split settlements (repayments), newest first, optionally filtered by group, contact, or currency."
        ),
    )
    def list_settlements(
        group_id: Annotated[int, Field(description="Optional group_id filter (0 for all).", ge=0)] = 0,
        contact_id: Annotated[int, Field(description="Optional direct contact_id filter (0 for all).", ge=0)] = 0,
        currency: Annotated[str, Field(description="Optional 3-letter ISO currency filter.")] = "",
        include_voided: Annotated[bool, Field(description="Include soft-voided settlements when true.")] = False,
        limit: Annotated[int, Field(description="Max rows (1-50, default 25).", ge=1, le=50)] = 25,
        offset: Annotated[int, Field(description="Rows to skip (default 0).", ge=0)] = 0,
    ) -> splits.SettlementList:
        with tool_errors():
            curr = given(currency)
            filters = splits.SettlementFilters.model_validate(
                {
                    "group_id": group_id if group_id > 0 else None,
                    "contact_id": contact_id if contact_id > 0 else None,
                    "currency": curr.upper() if curr else None,
                    "include_voided": include_voided,
                    "limit": limit,
                    "offset": offset,
                }
            )
            return bus.ask(splits.ListSettlements(user_id=current_caller(), filters=filters))
