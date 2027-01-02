"""The update_split_expense MCP tool: update split description/note or (when unlocked) financial terms."""

from typing import Annotated, Any

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.core.ids import RecordId
from app.modules import splits
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import SplitExpenseResult, ToolName
from app.modules.mcp.split_views import SELF_ALIASES
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import ADDS_DATA, given, tool_errors


def register_update_split_expense(server: MCPServer, context: ToolContext) -> None:
    """Register `update_split_expense` on `server`."""
    bus, sviews = context.bus, context.split_views

    # Updates metadata or financial fields on a split (financial fields fail with 422 if locked by a settlement).
    @server.tool(
        name=ToolName.UPDATE_SPLIT_EXPENSE,
        annotations=ADDS_DATA,
        description=(
            "Update an existing split expense (creator or group owner only). Financial fields cannot change after a "
            "later non-voided settlement involving a participant in the same currency."
        ),
    )
    def update_split_expense(
        split_id: Annotated[RecordId, Field(description=f"Split id from {ToolName.LIST_SPLIT_EXPENSES}.")],
        description: Annotated[str, Field(description="Optional new description.")] = "",
        note: Annotated[str, Field(description="Optional new note.")] = "",
        clear_note: Annotated[bool, Field(description="Set to true to clear the note.")] = False,
        amount: Annotated[str, Field(description="Optional new total amount in major units.")] = "",
        currency: Annotated[str, Field(description="Optional new 3-letter ISO currency code.")] = "",
        spent_on: Annotated[str, Field(description="Optional new date YYYY-MM-DD.")] = "",
        split_method: Annotated[str, Field(description="Optional 'equal' or 'exact'.")] = "",
        paid_by: Annotated[str, Field(description="Optional new payer ('me', or member/contact name or id).")] = "",
        participants: Annotated[str, Field(description="Optional comma-separated participants for equal split.")] = "",
        exact_shares_json: Annotated[str, Field(description="Optional JSON array of exact shares.")] = "",
    ) -> SplitExpenseResult:
        with tool_errors():
            user = current_caller()
            existing = bus.ask(splits.GetSplitExpense(user_id=user, split_id=split_id))
            payload: dict[str, Any] = {}
            if (desc := given(description)) is not None:
                payload["description"] = desc
            if clear_note:
                payload["note"] = None
            elif (new_note := given(note)) is not None:
                payload["note"] = new_note
            if (amt := given(amount)) is not None:
                payload["amount"] = amt
            if (curr := given(currency)) is not None:
                payload["currency"] = curr.upper()
            if (day := given(spent_on)) is not None:
                payload["spent_on"] = day
            if (sm := given(split_method)) is not None:
                payload["split_method"] = sm.lower()

            if existing.group_id is not None:
                detail = bus.ask(splits.GetGroupDetail(user_id=user, group_id=existing.group_id))
                if given(paid_by) is not None:
                    payload["paid_by_member_id"] = sviews.member_id(detail, paid_by)
                if given(participants) is not None:
                    payload["participant_member_ids"] = sviews.group_participants(detail, participants)
                if given(exact_shares_json) is not None:
                    payload["exact_shares"] = sviews.parse_group_exact_shares(detail, exact_shares_json)
            else:
                if (tok := given(paid_by)) is not None:
                    payload["paid_by_contact_id"] = (
                        None
                        if tok.casefold() in SELF_ALIASES
                        else (int(tok) if tok.isdigit() else sviews.contact_id(user, contact_name=tok))
                    )
                if given(participants) is not None:
                    payload["participant_contact_ids"] = sviews.contact_ids(user, participants)
                if given(exact_shares_json) is not None:
                    payload["exact_shares"] = sviews.parse_direct_exact_shares(user, exact_shares_json)

            if not payload:
                raise ValueError("Provide at least one field to update on the split expense.")
            changes = splits.SplitExpenseChanges.model_validate(payload)
            bus.execute(splits.UpdateSplitExpense(user_id=user, split_id=split_id, changes=changes))
            updated = bus.ask(splits.GetSplitExpense(user_id=user, split_id=split_id))
            return SplitExpenseResult(split=updated)
