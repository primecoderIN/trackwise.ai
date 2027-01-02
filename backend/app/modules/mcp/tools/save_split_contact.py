"""The save_split_contact MCP tool: create a new private split contact or update/archive an existing one."""

from typing import Annotated, Any

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.modules import splits
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import ADDS_DATA, given, tool_errors


def register_save_split_contact(server: MCPServer, context: ToolContext) -> None:
    """Register `save_split_contact` on `server`."""
    bus = context.bus

    # Creates a private contact when contact_id == 0, or updates/archives contact_id > 0.
    @server.tool(
        name=ToolName.SAVE_SPLIT_CONTACT,
        annotations=ADDS_DATA,
        description=(
            "Create a new private split contact (leave contact_id=0) or update/archive/unarchive an existing contact "
            "(pass contact_id > 0)."
        ),
    )
    def save_split_contact(
        name: Annotated[
            str, Field(description="Contact display name (required when creating; optional on update).")
        ] = "",
        contact_id: Annotated[
            int, Field(description="0 to create a new contact, or existing contact_id to update.", ge=0)
        ] = 0,
        upi_id: Annotated[str, Field(description="Optional private UPI ID for this contact.")] = "",
        clear_upi_id: Annotated[
            bool, Field(description="Set to true on update to clear the contact's UPI ID.")
        ] = False,
        note: Annotated[str, Field(description="Optional private note about this contact.")] = "",
        clear_note: Annotated[bool, Field(description="Set to true on update to clear the contact's note.")] = False,
        archived: Annotated[str, Field(description="Optional 'true' or 'false' on update to archive/unarchive.")] = "",
    ) -> splits.ContactRead:
        with tool_errors():
            owner = current_caller()
            if contact_id == 0:
                cleaned_name = given(name)
                if not cleaned_name:
                    raise ValueError("name is required when creating a contact.")
                new_c = splits.NewContact.model_validate(
                    {"name": cleaned_name, "upi_id": given(upi_id), "note": given(note)}
                )
                cid = bus.execute(splits.CreateContact(owner_id=owner, contact=new_c))
                return bus.ask(splits.GetContact(owner_id=owner, contact_id=cid))

            payload: dict[str, Any] = {}
            if given(name) is not None:
                payload["name"] = given(name)
            if clear_upi_id:
                payload["upi_id"] = None
            elif given(upi_id) is not None:
                payload["upi_id"] = given(upi_id)
            if clear_note:
                payload["note"] = None
            elif given(note) is not None:
                payload["note"] = given(note)
            raw_arch = given(archived)
            if raw_arch is not None:
                if raw_arch.lower() in ("true", "1", "yes"):
                    payload["archived"] = True
                elif raw_arch.lower() in ("false", "0", "no"):
                    payload["archived"] = False
                else:
                    raise ValueError("archived must be 'true', 'false', or empty.")
            if not payload:
                raise ValueError("Provide at least one field to update on the contact.")
            changes = splits.ContactChanges.model_validate(payload)
            bus.execute(splits.UpdateContact(owner_id=owner, contact_id=contact_id, changes=changes))
            return bus.ask(splits.GetContact(owner_id=owner, contact_id=contact_id))
