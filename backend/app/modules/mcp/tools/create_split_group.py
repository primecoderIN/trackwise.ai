"""The create_split_group MCP tool: create a Personal or Shared split group with initial contacts or guests."""

from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.modules import accounts, splits
from app.modules.mcp.caller import current_caller, current_currency
from app.modules.mcp.contracts import ToolName
from app.modules.mcp.split_views import split_csv
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import ADDS_DATA, given, tool_errors


def register_create_split_group(server: MCPServer, context: ToolContext) -> None:
    """Register `create_split_group` on `server`."""
    bus, split_views = context.bus, context.split_views

    # Creates a new Personal or Shared split group and returns its full detail view.
    @server.tool(
        name=ToolName.CREATE_SPLIT_GROUP,
        annotations=ADDS_DATA,
        description=(
            "Create a new Personal or Shared bill-splitting group with optional initial private contacts and/or "
            "guest member seats."
        ),
    )
    def create_split_group(
        name: Annotated[str, Field(description="Group name, e.g. 'Goa Trip' or 'Flatmates'.")],
        kind: Annotated[str, Field(description="Group kind: 'personal' (default) or 'shared'.")] = "personal",
        default_currency: Annotated[
            str, Field(description="Optional 3-letter ISO currency code (defaults to caller's default currency).")
        ] = "",
        contact_names: Annotated[
            str, Field(description="Optional comma-separated private contact names or IDs to add as members.")
        ] = "",
        guest_names: Annotated[
            str, Field(description="Optional comma-separated placeholder guest names to add as seats.")
        ] = "",
    ) -> splits.GroupDetailRead:
        with tool_errors():
            owner = current_caller()
            user = bus.ask(accounts.GetCurrentUser(user_id=owner))
            curr = (given(default_currency) or current_currency()).upper()
            contact_ids = split_views.contact_ids(owner, contact_names)
            guests = split_csv(guest_names)
            new_group = splits.NewGroup.model_validate(
                {
                    "name": name,
                    "kind": kind.strip().lower() or "personal",
                    "default_currency": curr,
                    "member_contact_ids": contact_ids,
                    "guest_names": guests,
                }
            )
            gid = bus.execute(splits.CreateGroup(owner_id=owner, owner_name=user.name, group=new_group))
            return bus.ask(splits.GetGroupDetail(user_id=owner, group_id=gid))
