"""The update_split_group MCP tool: rename, change currency, upgrade to shared, edit members, or archive a group."""

from typing import Annotated, Any

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.core.ids import RecordId
from app.modules import splits
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import ToolName
from app.modules.mcp.split_views import split_csv
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import ADDS_DATA, given, tool_errors


def register_update_split_group(server: MCPServer, context: ToolContext) -> None:
    """Register `update_split_group` on `server`."""
    bus, split_views = context.bus, context.split_views

    # Owner-only update of group metadata, one-way Shared upgrade, member additions/removals, or archive state.
    @server.tool(
        name=ToolName.UPDATE_SPLIT_GROUP,
        annotations=ADDS_DATA,
        description=(
            "Update a split group you own: rename, change default_currency, upgrade 'personal' -> 'shared', add "
            "contacts or guest seats, remove settled non-owner members, or archive/unarchive."
        ),
    )
    def update_split_group(
        group_id: Annotated[RecordId, Field(description=f"Group id from {ToolName.LIST_SPLIT_GROUPS}.")],
        name: Annotated[str, Field(description="Optional new group name.")] = "",
        default_currency: Annotated[str, Field(description="Optional new 3-letter ISO currency code.")] = "",
        upgrade_to_shared: Annotated[
            bool, Field(description="Set to true for one-way upgrade from personal to shared.")
        ] = False,
        add_contact_names: Annotated[str, Field(description="Optional comma-separated contact names/IDs to add.")] = "",
        add_guest_names: Annotated[str, Field(description="Optional comma-separated guest names to add.")] = "",
        remove_member_ids: Annotated[
            str, Field(description="Optional comma-separated settled member_ids to remove.")
        ] = "",
        archived: Annotated[
            str, Field(description="Optional 'true' or 'false' to archive or unarchive the group.")
        ] = "",
    ) -> splits.GroupDetailRead:
        with tool_errors():
            owner = current_caller()
            payload: dict[str, Any] = {}
            if (new_name := given(name)) is not None:
                payload["name"] = new_name
            if (curr := given(default_currency)) is not None:
                payload["default_currency"] = curr.upper()
            if upgrade_to_shared:
                payload["upgrade_to_shared"] = True
            cids = split_views.contact_ids(owner, add_contact_names)
            if cids:
                payload["add_contact_ids"] = cids
            guests = split_csv(add_guest_names)
            if guests:
                payload["add_guest_names"] = guests
            rem_tokens = split_csv(remove_member_ids)
            if rem_tokens:
                detail = bus.ask(splits.GetGroupDetail(user_id=owner, group_id=group_id))
                payload["remove_member_ids"] = [split_views.member_id(detail, tok) for tok in rem_tokens]
            raw_arch = given(archived)
            if raw_arch is not None:
                if raw_arch.lower() in ("true", "1", "yes"):
                    payload["archived"] = True
                elif raw_arch.lower() in ("false", "0", "no"):
                    payload["archived"] = False
                else:
                    raise ValueError("archived must be 'true', 'false', or empty.")
            if not payload:
                raise ValueError("Provide at least one change to apply to the group.")
            changes = splits.GroupChanges.model_validate(payload)
            bus.execute(splits.UpdateGroup(owner_id=owner, group_id=group_id, changes=changes))
            return bus.ask(splits.GetGroupDetail(user_id=owner, group_id=group_id))
