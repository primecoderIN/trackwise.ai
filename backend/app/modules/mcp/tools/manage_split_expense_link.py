"""The manage_split_expense_link MCP tool: record caller's share into personal expenses, link, or unlink."""

from typing import Annotated

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.core.i18n import Language
from app.core.ids import RecordId
from app.modules import splits
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import ResourceUri, SplitExpenseResult, ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import ADDS_DATA, PAYMENT_METHODS, given, tool_errors


def register_manage_split_expense_link(server: MCPServer, context: ToolContext) -> None:
    """Register `manage_split_expense_link` on `server`."""
    bus, views, srecorder, budget_watch = context.bus, context.views, context.split_recorder, context.budget_watch

    # Manages the caller's private personal-expense link for a split ('record_my_share', 'link', or 'unlink').
    @server.tool(
        name=ToolName.MANAGE_SPLIT_EXPENSE_LINK,
        annotations=ADDS_DATA,
        description=(
            "Manage your private personal-expense link on a split: action='record_my_share' creates a personal expense "
            "for strictly your share (requires category), action='link' links an existing expense_id, or "
            "action='unlink' removes the link without deleting the personal expense."
        ),
    )
    def manage_split_expense_link(
        split_id: Annotated[RecordId, Field(description="Split expense id.")],
        action: Annotated[str, Field(description="One of: 'record_my_share', 'link', 'unlink'.")],
        category: Annotated[
            str, Field(description=f"Category name when action='record_my_share' (see {ResourceUri.CATEGORIES}).")
        ] = "",
        payment_method: Annotated[
            str, Field(description=f"Payment method when action='record_my_share' ({PAYMENT_METHODS}; default 'card').")
        ] = "card",
        expense_id: Annotated[int, Field(description="Existing personal expense_id when action='link'.", ge=0)] = 0,
    ) -> SplitExpenseResult:
        with tool_errors():
            owner = current_caller()
            act = action.strip().lower()
            if act == "record_my_share":
                cat_name = given(category)
                if not cat_name:
                    raise ValueError("category is required when action='record_my_share'.")
                current = bus.ask(splits.GetSplitExpense(user_id=owner, split_id=split_id))
                share_input = splits.RecordMyShareInput.model_validate(
                    {"category_id": views.category_id(cat_name), "payment_method": given(payment_method) or "card"}
                )
                saved, alerts = budget_watch.around(
                    owner,
                    current.spent_on,
                    lambda: srecorder.record_my_share(owner, split_id, share_input, Language.EN),
                )
                return SplitExpenseResult(split=saved.split, budget_alerts=alerts, recorded_personal_expense=True)
            if act == "link":
                if expense_id <= 0:
                    raise ValueError("expense_id > 0 is required when action='link'.")
                bus.execute(splits.LinkSplitExpense(owner_id=owner, split_id=split_id, expense_id=expense_id))
                updated = bus.ask(splits.GetSplitExpense(user_id=owner, split_id=split_id))
                return SplitExpenseResult(split=updated, recorded_personal_expense=True)
            if act == "unlink":
                bus.execute(splits.UnlinkSplitExpense(owner_id=owner, split_id=split_id))
                updated = bus.ask(splits.GetSplitExpense(user_id=owner, split_id=split_id))
                return SplitExpenseResult(split=updated, recorded_personal_expense=True)
            raise ValueError("action must be 'record_my_share', 'link', or 'unlink'.")
