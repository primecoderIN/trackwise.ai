"""The update_split_profile MCP tool: set or clear the caller's optional UPI ID and group-sharing preference."""

from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.modules import splits
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import ADDS_DATA, given, tool_errors


def register_update_split_profile(server: MCPServer, context: ToolContext) -> None:
    """Register `update_split_profile` on `server`."""
    bus = context.bus

    # Updates or clears the caller's UPI ID and/or share_upi_with_groups opt-in setting.
    @server.tool(
        name=ToolName.UPDATE_SPLIT_PROFILE,
        annotations=ADDS_DATA,
        description=(
            "Update the user's Splits UPI receive profile: set or clear upi_id (syntax-checked, e.g. 'name@upi') "
            "and/or toggle share_upi_with_groups."
        ),
    )
    def update_split_profile(
        upi_id: Annotated[str, Field(description="Optional UPI VPA (e.g. 'asha@okicici'); leave empty to keep.")] = "",
        clear_upi_id: Annotated[bool, Field(description="Set to true to remove the stored UPI ID.")] = False,
        share_upi_with_groups: Annotated[
            str,
            Field(description="Optional 'true' or 'false' to opt into/out of showing UPI ID to shared-group members."),
        ] = "",
    ) -> splits.SplitProfileRead:
        with tool_errors():
            owner = current_caller()
            current = bus.ask(splits.GetSplitProfile(owner_id=owner))
            next_upi = None if clear_upi_id else (given(upi_id) or current.upi_id)
            raw_share = given(share_upi_with_groups)
            if raw_share is None:
                next_share = False if next_upi is None else current.share_upi_with_groups
            elif raw_share.lower() in ("true", "1", "yes"):
                next_share = True
            elif raw_share.lower() in ("false", "0", "no"):
                next_share = False
            else:
                raise ValueError("share_upi_with_groups must be 'true', 'false', or empty.")
            update = splits.SplitProfileUpdate.model_validate({"upi_id": next_upi, "share_upi_with_groups": next_share})
            bus.execute(splits.UpdateSplitProfile(owner_id=owner, profile=update))
            return bus.ask(splits.GetSplitProfile(owner_id=owner))
