"""The record_settlement MCP tool: record a direct or group repayment settlement."""

from typing import Annotated, Any

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.core.clock import clock_today
from app.modules import splits
from app.modules.mcp.caller import current_caller, current_currency, current_timezone
from app.modules.mcp.contracts import ToolName
from app.modules.mcp.split_views import SELF_ALIASES
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import ADDS_DATA, given, tool_errors


def register_record_settlement(server: MCPServer, context: ToolContext) -> None:
    """Register `record_settlement` on `server`."""
    bus, sviews, clock = context.bus, context.split_views, context.clock

    # Records a direct or group repayment settlement.
    @server.tool(
        name=ToolName.RECORD_SETTLEMENT,
        annotations=ADDS_DATA,
        description=(
            "Record a repayment settlement in a group (pass group_id or group_name, payer, and payee) or directly "
            "with a contact (leave group empty, pass payer and payee where one is 'me' and the other is the contact)."
        ),
    )
    def record_settlement(
        amount: Annotated[str | float, Field(description="Repayment amount in major units, e.g. '45.00'.")],
        payer: Annotated[str, Field(description="Who paid the settlement ('me', or member/contact name or id).")],
        payee: Annotated[str, Field(description="Who received the settlement ('me', or member/contact name or id).")],
        settled_on: Annotated[str, Field(description="Settlement date YYYY-MM-DD (defaults to today if empty).")] = "",
        currency: Annotated[str, Field(description="Optional 3-letter ISO currency code.")] = "",
        group_id: Annotated[
            int, Field(description="Group id for a group settlement (0 if direct or using group_name).", ge=0)
        ] = 0,
        group_name: Annotated[str, Field(description="Group name when group_id is 0.")] = "",
        note: Annotated[str, Field(description="Optional repayment note (e.g. 'Paid via UPI').")] = "",
    ) -> splits.SettlementRead:
        with tool_errors():
            if isinstance(amount, bool):
                raise ValueError("amount must be a number")
            owner = current_caller()
            day = given(settled_on) or clock_today(clock, current_timezone()).isoformat()
            payload: dict[str, Any] = {
                "amount": str(amount),
                "settled_on": day,
                "note": given(note),
            }
            if group_id > 0 or given(group_name):
                gid = sviews.group_id(owner, group_id=group_id, group_name=group_name)
                detail = bus.ask(splits.GetGroupDetail(user_id=owner, group_id=gid))
                payload["group_id"] = gid
                payload["currency"] = (given(currency) or detail.group.default_currency or current_currency()).upper()
                payload["from_member_id"] = sviews.member_id(detail, payer)
                payload["to_member_id"] = sviews.member_id(detail, payee)
            else:
                payload["currency"] = (given(currency) or current_currency()).upper()
                payer_self = payer.strip().casefold() in SELF_ALIASES
                payee_self = payee.strip().casefold() in SELF_ALIASES
                if payer_self == payee_self:
                    raise ValueError("In a direct settlement, one of payer/payee must be 'me' and the other a contact.")
                if not payer_self:
                    tok = payer.strip()
                    payload["from_contact_id"] = (
                        int(tok) if tok.isdigit() else sviews.contact_id(owner, contact_name=tok)
                    )
                if not payee_self:
                    tok = payee.strip()
                    payload["to_contact_id"] = int(tok) if tok.isdigit() else sviews.contact_id(owner, contact_name=tok)

            new_set = splits.NewSettlement.model_validate(payload)
            sid = bus.execute(splits.RecordSettlement(owner_id=owner, settlement=new_set))
            return bus.ask(splits.GetSettlement(user_id=owner, settlement_id=sid))
