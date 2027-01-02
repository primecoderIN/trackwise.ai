"""A2UI cards for Splits Overview, Group Detail & Simplified Transfers, Split Expenses, and Settlements.

Presentation layer. Every value comes from typed `splits` / `mcp` read models (already enforcing non-owner private
contact/UPI stripping per D226) and is placed into A2UI `Text` and `Stat` components.
"""

from functools import partial

from app.core.i18n import Language, format_day, text
from app.core.money import format_money
from app.modules import splits
from app.modules.assistant.a2ui.budget_card import alert_texts
from app.modules.assistant.a2ui.cards import register_card
from app.modules.assistant.a2ui.models import (
    ROOT_ID,
    Card,
    Column,
    Component,
    CreateSurfaceMessage,
    Divider,
    List,
    Row,
    Stat,
    Text,
)
from app.modules.assistant.a2ui.parts import expense_ref, new_surface_id, surface
from app.modules.assistant.i18n import ChatText
from app.modules.mcp import SplitExpenseResult, ToolName


def splits_overview_card(overview: splits.SplitsOverviewRead, language: Language) -> CreateSurfaceMessage:
    """Draw directional per-currency totals (`owed_to_you` and `you_owe`) and active group/people obligations."""
    t = partial(text, language)
    active_totals = [tot for tot in overview.totals if tot.owed_to_you_minor > 0 or tot.you_owe_minor > 0]
    components: list[Component] = [Text(id="title", text=t(ChatText.SPLITS_OVERVIEW_TITLE), variant="caption")]
    body = ["title"]

    if not active_totals:
        body.append("settled")
        components.append(Text(id="settled", text=t(ChatText.SPLITS_ALL_SETTLED)))
    else:
        stat_rows: list[str] = []
        for idx, tot in enumerate(active_totals[:4]):
            rid = f"tot_row_{idx}"
            stat_rows.append(rid)
            components += [
                Row(id=rid, children=[f"owed_{idx}", f"owe_{idx}"]),
                Stat(
                    id=f"owed_{idx}",
                    label=t(ChatText.SPLITS_OWED_TO_YOU, currency=tot.currency),
                    value=format_money(tot.owed_to_you, tot.currency, language),
                ),
                Stat(
                    id=f"owe_{idx}",
                    label=t(ChatText.SPLITS_YOU_OWE, currency=tot.currency),
                    value=format_money(tot.you_owe, tot.currency, language),
                ),
            ]
        body += stat_rows

    people_with_obs = [p for p in overview.people if p.obligations][:6]
    if people_with_obs:
        body += ["divider", "people"]
        components.append(Divider(id="divider"))
        p_ids = [f"person_{i}" for i in range(len(people_with_obs))]
        components.append(List(id="people", children=p_ids))
        for i, person in enumerate(people_with_obs):
            ob = person.obligations[0]
            ctx = ob.group_name or "Direct"
            amt = format_money(ob.amount, ob.currency, language)
            sign = "+" if ob.direction == splits.BalanceDirection.OWED_TO_YOU else "-"
            components += [
                Row(id=f"person_{i}", children=[f"p_name_{i}", f"p_amt_{i}"], justify="spaceBetween"),
                Text(id=f"p_name_{i}", text=f"{person.display_name} ({ctx})"),
                Text(id=f"p_amt_{i}", text=f"{sign}{amt}", variant="caption"),
            ]

    components += [Card(id=ROOT_ID, child="body"), Column(id="body", children=body)]
    return surface(new_surface_id("splits_overview"), components)


def split_group_card(detail: splits.GroupDetailRead, language: Language) -> CreateSurfaceMessage:
    """Draw a Personal or Shared split group's members, net balances, and simplified minimum-transfer plan."""
    t = partial(text, language)
    grp = detail.group
    title = t(ChatText.SPLITS_GROUP_TITLE, name=grp.name, kind=grp.kind.value)
    transfers = detail.simplified_transfers[:8]
    body = ["header"]
    components: list[Component] = [
        Row(id="header", children=["title", "ref"], justify="spaceBetween"),
        Text(id="title", text=title, variant="caption"),
        Text(id="ref", text=expense_ref(grp.id), variant="caption"),
    ]
    if not transfers:
        body.append("settled")
        components.append(Text(id="settled", text=t(ChatText.SPLITS_ALL_SETTLED)))
    else:
        body += ["tr_header", "transfers"]
        components.append(Text(id="tr_header", text=t(ChatText.SPLITS_TRANSFERS_HEADER), variant="caption"))
        t_ids = [f"tr_{i}" for i in range(len(transfers))]
        components.append(List(id="transfers", children=t_ids))
        for i, tr in enumerate(transfers):
            flow = t(ChatText.APPROVAL_SETTLEMENT_FLOW, payer=tr.from_name, payee=tr.to_name)
            upi = f" ({tr.to_upi_id})" if tr.to_upi_id else ""
            amt = format_money(tr.amount, tr.currency, language)
            components += [
                Row(id=f"tr_{i}", children=[f"tr_flow_{i}", f"tr_amt_{i}"], justify="spaceBetween"),
                Text(id=f"tr_flow_{i}", text=f"{flow}{upi}"),
                Text(id=f"tr_amt_{i}", text=amt),
            ]
    components += [Card(id=ROOT_ID, child="body"), Column(id="body", children=body)]
    return surface(new_surface_id("split_group"), components)


def _draw_split_expense(
    split: splits.SplitExpenseRead,
    title: ChatText,
    language: Language,
    alerts_footer: str | None = None,
) -> CreateSurfaceMessage:
    """Draw one split expense with payer, participant shares, caller's share, and linked personal expense."""
    t = partial(text, language)
    body = ["header", "amount", "desc", "paid_by", "divider", "shares"]
    shares = split.shares[:8]
    components: list[Component] = [
        Row(id="header", children=["title", "ref"], justify="spaceBetween"),
        Text(id="title", text=t(title), variant="caption"),
        Text(id="ref", text=expense_ref(split.id), variant="caption"),
        Text(id="amount", text=format_money(split.amount, split.currency, language)),
        Text(id="desc", text=f"{split.description} · {format_day(split.spent_on, language)}"),
        Text(
            id="paid_by",
            text=t(ChatText.SPLITS_PAID_BY, name=split.paid_by_name, method=split.split_method.value),
            variant="caption",
        ),
        Divider(id="divider"),
        List(id="shares", children=[f"sh_{i}" for i in range(len(shares))]),
    ]
    for i, sh in enumerate(shares):
        components += [
            Row(id=f"sh_{i}", children=[f"sh_n_{i}", f"sh_a_{i}"], justify="spaceBetween"),
            Text(id=f"sh_n_{i}", text=sh.display_name, variant="caption"),
            Text(id=f"sh_a_{i}", text=format_money(sh.share, sh.currency, language), variant="caption"),
        ]
    if split.my_linked_expense_id is not None:
        body.append("linked")
        components.append(
            Text(
                id="linked",
                text=t(ChatText.SPLITS_LINKED_EXPENSE, ref=expense_ref(split.my_linked_expense_id)),
                variant="caption",
            )
        )
    if alerts_footer:
        body.append("alerts")
        components.append(Text(id="alerts", text=alerts_footer, variant="caption"))
    components += [Card(id=ROOT_ID, child="body"), Column(id="body", children=body)]
    return surface(new_surface_id("split_expense"), components)


def settlement_card(item: splits.SettlementRead, language: Language) -> CreateSurfaceMessage:
    """Draw a recorded (or voided) settlement repayment card."""
    t = partial(text, language)
    flow = t(ChatText.APPROVAL_SETTLEMENT_FLOW, payer=item.from_name, payee=item.to_name)
    ctx = item.group_name or "Direct"
    components: list[Component] = [
        Card(id=ROOT_ID, child="body"),
        Column(id="body", children=["header", "amount", "flow", "divider", "meta"]),
        Row(id="header", children=["title", "ref"], justify="spaceBetween"),
        Text(id="title", text=t(ChatText.SPLITS_SETTLEMENT_SAVED), variant="caption"),
        Text(id="ref", text=expense_ref(item.id), variant="caption"),
        Text(id="amount", text=format_money(item.amount, item.currency, language)),
        Text(id="flow", text=flow),
        Divider(id="divider"),
        Row(id="meta", children=["ctx", "date"], justify="spaceBetween"),
        Text(id="ctx", text=ctx, variant="caption"),
        Text(id="date", text=format_day(item.settled_on, language), variant="caption"),
    ]
    return surface(new_surface_id("settlement"), components)


def _saved_split_builder(title: ChatText):
    """Build a card adapter for `SplitExpenseResult` including any budget alerts."""

    def build(result: SplitExpenseResult, language: Language) -> CreateSurfaceMessage:
        footer = " ".join(alert_texts(result.budget_alerts, language)) or None
        return _draw_split_expense(result.split, title, language, footer)

    return build


def register_split_cards() -> None:
    """Register all Splits A2UI result cards."""
    register_card(ToolName.GET_SPLITS_OVERVIEW, splits.SplitsOverviewRead, splits_overview_card)
    for group_tool in (
        ToolName.GET_SPLIT_GROUP,
        ToolName.CREATE_SPLIT_GROUP,
        ToolName.UPDATE_SPLIT_GROUP,
        ToolName.TRANSFER_SPLIT_GROUP_OWNERSHIP,
    ):
        register_card(group_tool, splits.GroupDetailRead, split_group_card)
    register_card(
        ToolName.CREATE_SPLIT_EXPENSE, SplitExpenseResult, _saved_split_builder(ChatText.SPLITS_EXPENSE_SAVED)
    )
    register_card(
        ToolName.UPDATE_SPLIT_EXPENSE, SplitExpenseResult, _saved_split_builder(ChatText.SPLITS_EXPENSE_UPDATED)
    )
    register_card(
        ToolName.MANAGE_SPLIT_EXPENSE_LINK, SplitExpenseResult, _saved_split_builder(ChatText.SPLITS_EXPENSE_UPDATED)
    )
    register_card(
        ToolName.GET_SPLIT_EXPENSE,
        splits.SplitExpenseRead,
        lambda item, lang: _draw_split_expense(item, ChatText.SPLITS_EXPENSE_FOUND, lang),
    )
    register_card(ToolName.RECORD_SETTLEMENT, splits.SettlementRead, settlement_card)
