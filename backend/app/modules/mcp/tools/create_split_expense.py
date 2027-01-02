"""The create_split_expense MCP tool: record a direct or group split (equal or exact) with optional personal link."""

from typing import Annotated, Any

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.core.clock import clock_today
from app.core.i18n import Language
from app.modules import splits
from app.modules.mcp.caller import current_caller, current_currency, current_timezone
from app.modules.mcp.contracts import SplitExpenseResult, ToolName
from app.modules.mcp.split_views import SELF_ALIASES
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import ADDS_DATA, PAYMENT_METHODS, given, tool_errors


def register_create_split_expense(server: MCPServer, context: ToolContext) -> None:
    """Register `create_split_expense` on `server`."""
    bus, views, sviews, srecorder = context.bus, context.views, context.split_views, context.split_recorder
    clock, budget_watch = context.clock, context.budget_watch

    # Records a direct or group split expense (equal or exact) and optionally logs the caller's own share in Expenses.
    @server.tool(
        name=ToolName.CREATE_SPLIT_EXPENSE,
        annotations=ADDS_DATA,
        description=(
            "Create a direct 1-on-1 or group split expense ('equal' or 'exact'). Pass group_id/group_name for a group "
            "split, or contact_id/contact_name for a direct split. Optionally pass record_my_share_category to also "
            "record strictly your own share into personal expenses."
        ),
    )
    def create_split_expense(
        description: Annotated[str, Field(description="What the bill was for, e.g. 'Beachside Dinner'.")],
        amount: Annotated[str | float, Field(description="Total bill amount in major units, e.g. '90.00'.")],
        spent_on: Annotated[str, Field(description="Date YYYY-MM-DD (defaults to today if empty).")] = "",
        currency: Annotated[str, Field(description="Optional 3-letter ISO currency code.")] = "",
        group_id: Annotated[
            int, Field(description="Group id for a group split (0 if using group_name or direct).", ge=0)
        ] = 0,
        group_name: Annotated[str, Field(description="Group name when group_id is 0.")] = "",
        contact_id: Annotated[int, Field(description="Direct contact id when not a group split.", ge=0)] = 0,
        contact_name: Annotated[
            str, Field(description="Direct contact name (or comma-separated names) when direct.")
        ] = "",
        split_method: Annotated[str, Field(description="Split method: 'equal' (default) or 'exact'.")] = "equal",
        paid_by: Annotated[str, Field(description="Who paid: 'me' (default), or member/contact name or id.")] = "me",
        participants: Annotated[
            str,
            Field(
                description=(
                    "Optional comma-separated group member names/IDs for equal split (empty = all active members)."
                )
            ),
        ] = "",
        exact_shares_json: Annotated[
            str,
            Field(description="Required when split_method='exact': JSON array of {'member'|'contact', 'amount'}."),
        ] = "",
        note: Annotated[str, Field(description="Optional note on the split.")] = "",
        record_my_share_category: Annotated[
            str, Field(description="Optional category name to also record your own share in personal expenses.")
        ] = "",
        record_my_share_payment_method: Annotated[
            str, Field(description=f"Payment method for personal expense ({PAYMENT_METHODS}; default 'card').")
        ] = "card",
        linked_expense_id: Annotated[
            int,
            Field(description="Optional existing personal expense_id to link instead of recording a new one.", ge=0),
        ] = 0,
    ) -> SplitExpenseResult:
        with tool_errors():
            if isinstance(amount, bool):
                raise ValueError("amount must be a number")
            owner = current_caller()
            today = clock_today(clock, current_timezone())
            day_str = given(spent_on) or today.isoformat()
            method = (given(split_method) or "equal").lower()
            payload: dict[str, Any] = {
                "description": description,
                "amount": str(amount),
                "spent_on": day_str,
                "note": given(note),
                "split_method": method,
            }
            if group_id > 0 or given(group_name):
                gid = sviews.group_id(owner, group_id=group_id, group_name=group_name)
                detail = bus.ask(splits.GetGroupDetail(user_id=owner, group_id=gid))
                curr = (given(currency) or detail.group.default_currency or current_currency()).upper()
                payload["currency"] = curr
                payload["group_id"] = gid
                payload["paid_by_member_id"] = sviews.member_id(detail, paid_by)
                if method == "equal":
                    payload["participant_member_ids"] = sviews.group_participants(detail, participants)
                else:
                    payload["exact_shares"] = sviews.parse_group_exact_shares(detail, exact_shares_json)
            else:
                payload["currency"] = (given(currency) or current_currency()).upper()
                payer_tok = (given(paid_by) or "me").strip()
                if payer_tok.casefold() not in SELF_ALIASES:
                    cid = int(payer_tok) if payer_tok.isdigit() else sviews.contact_id(owner, contact_name=payer_tok)
                    payload["paid_by_contact_id"] = cid
                if method == "equal":
                    cids = [contact_id] if contact_id > 0 else sviews.contact_ids(owner, contact_name)
                    if not cids and payload.get("paid_by_contact_id"):
                        cids = [payload["paid_by_contact_id"]]
                    payload["participant_contact_ids"] = cids
                    payload["include_self"] = True
                else:
                    payload["exact_shares"] = sviews.parse_direct_exact_shares(owner, exact_shares_json)

            rec_cat = given(record_my_share_category)
            if rec_cat:
                payload["record_my_share"] = {
                    "category_id": views.category_id(rec_cat),
                    "payment_method": given(record_my_share_payment_method) or "card",
                }
            if linked_expense_id > 0:
                payload["linked_expense_id"] = linked_expense_id

            new_split = splits.NewSplitExpense.model_validate(payload)
            if new_split.record_my_share is not None:
                saved, alerts = budget_watch.around(
                    owner, new_split.spent_on, lambda: srecorder.create_split(owner, new_split, Language.EN)
                )
                return SplitExpenseResult(split=saved.split, budget_alerts=alerts, recorded_personal_expense=True)
            saved = srecorder.create_split(owner, new_split, Language.EN)
            return SplitExpenseResult(
                split=saved.split,
                budget_alerts=[],
                recorded_personal_expense=linked_expense_id > 0,
            )
