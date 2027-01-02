"""Ready-made A2UI cards, built by code from the tools' typed results (not by the model), in the request's language.

Presentation layer. The AG-UI adapter (api/agui_stream.py) asks card_for() for a card after each successful tool call,
and approval_card() (re-exported from approval_cards.py) for an action awaiting Approve / Cancel.
"""

import logging
from collections.abc import Callable
from functools import partial
from typing import Any

from pydantic import BaseModel, ValidationError

from app.core.i18n import Language, format_day, text
from app.core.money import format_money
from app.modules import budgets, reports
from app.modules.assistant.a2ui.approval_cards import approval_card
from app.modules.assistant.a2ui.budget_card import alert_texts, budget_card
from app.modules.assistant.a2ui.models import (
    ROOT_ID,
    Card,
    Column,
    Component,
    CreateSurfaceMessage,
    Divider,
    List,
    Row,
    Text,
)
from app.modules.assistant.a2ui.parts import expense_ref, new_surface_id, surface
from app.modules.assistant.a2ui.report_card import report_card
from app.modules.assistant.a2ui.summary_card import summary_card
from app.modules.assistant.i18n import ChatText
from app.modules.mcp import (
    ExpenseDeleted,
    ExpenseFound,
    ExpenseSaved,
    ExpenseSearch,
    ExpenseUpdated,
    ExpenseView,
    MonthSpending,
    ToolName,
)

logger = logging.getLogger(__name__)

MAX_LIST_ROWS = 10
CardBuilder = Callable[[Any, Language], CreateSurfaceMessage]


def _expense_card(
    surface_id: str,
    title: str,
    expense: ExpenseView,
    language: Language,
    footer: str | None = None,
) -> CreateSurfaceMessage:
    """One expense: a small title with its id, the amount, the merchant, then category and date."""
    body = ["header", "amount", "merchant", "divider", "details"] + (["footer"] if footer else [])
    components: list[Component] = [
        Card(id=ROOT_ID, child="body"),
        Column(id="body", children=body),
        Row(id="header", children=["title", "reference"], justify="spaceBetween"),
        Text(id="title", text=title, variant="caption"),
        Text(id="reference", text=expense_ref(expense.id), variant="caption"),
        Text(id="amount", text=format_money(expense.amount, expense.currency, language)),
        Text(id="merchant", text=expense.merchant),
        Divider(id="divider"),
        Row(id="details", children=["category", "date"], justify="spaceBetween"),
        Text(id="category", text=expense.category, variant="caption"),
        Text(id="date", text=format_day(expense.spent_on, language), variant="caption"),
    ]
    if footer:
        components.append(Text(id="footer", text=footer, variant="caption"))
    return surface(surface_id, components)


def expense_list_card(search: ExpenseSearch, language: Language) -> CreateSurfaceMessage:
    """The expenses a search found, newest first: merchant, id, category and date, and the amount."""
    t = partial(text, language)
    count = search.count
    shown = search.expenses[:MAX_LIST_ROWS]
    title = t(ChatText.LIST_NONE) if count == 0 else t(ChatText.LIST_FOUND, count=count)
    body = ["title"] + (["expenses"] if shown else []) + (["more"] if count > len(shown) else [])
    components: list[Component] = [
        Card(id=ROOT_ID, child="body"),
        Column(id="body", children=body),
        Text(id="title", text=title, variant="caption"),
    ]
    if shown:
        components.append(List(id="expenses", children=[f"expense_{i}" for i in range(len(shown))]))
        for i, expense in enumerate(shown):
            ref, day = expense_ref(expense.id), format_day(expense.spent_on, language)
            details = t(ChatText.LIST_ROW_DETAILS, ref=ref, category=expense.category, date=day)
            components += [
                Row(id=f"expense_{i}", children=[f"expense_{i}_info", f"expense_{i}_amount"], justify="spaceBetween"),
                Column(id=f"expense_{i}_info", children=[f"expense_{i}_merchant", f"expense_{i}_meta"]),
                Text(id=f"expense_{i}_merchant", text=expense.merchant),
                Text(id=f"expense_{i}_meta", text=details, variant="caption"),
                Text(id=f"expense_{i}_amount", text=format_money(expense.amount, expense.currency, language)),
            ]
    if count > len(shown):
        more = t(ChatText.LIST_MORE, shown=len(shown), total=count)
        components.append(Text(id="more", text=more, variant="caption"))
    return surface(new_surface_id("expense_list"), components)


def _single(prefix: str, title: ChatText, pick: Callable[[Any], ExpenseView]) -> CardBuilder:
    """A card builder for a result holding one expense."""
    return lambda result, language: _expense_card(new_surface_id(prefix), text(language, title), pick(result), language)


def _saved(prefix: str, title: ChatText, pick: Callable[[Any], ExpenseView]) -> CardBuilder:
    """Like _single, for a save (`add_expense`, `update_expense`) with budget alerts in the footer (D211)."""

    def build(result: ExpenseSaved | ExpenseUpdated, language: Language) -> CreateSurfaceMessage:
        footer = " ".join(alert_texts(result.budget_alerts, language)) or None
        return _expense_card(new_surface_id(prefix), text(language, title), pick(result), language, footer)

    return build


# Registry of tool result cards; later slices register additional cards via register_card().
_CARDS: dict[str, tuple[type[BaseModel], CardBuilder]] = {
    ToolName.ADD_EXPENSE: (ExpenseSaved, _saved("expense_saved", ChatText.EXPENSE_SAVED, lambda r: r.saved)),
    ToolName.UPDATE_EXPENSE: (
        ExpenseUpdated,
        _saved("expense_updated", ChatText.EXPENSE_UPDATED, lambda r: r.updated),
    ),
    ToolName.DELETE_EXPENSE: (
        ExpenseDeleted,
        _single("expense_deleted", ChatText.EXPENSE_DELETED, lambda r: r.deleted),
    ),
    ToolName.GET_EXPENSE: (ExpenseFound, _single("expense", ChatText.EXPENSE_FOUND, lambda r: r.expense)),
    ToolName.GET_SUMMARY: (MonthSpending, summary_card),
    ToolName.LIST_EXPENSES: (ExpenseSearch, expense_list_card),
    ToolName.GET_MONTHLY_REPORT: (reports.MonthlyReport, report_card),
    ToolName.GET_BUDGETS: (budgets.BudgetStatus, budget_card),
    ToolName.SET_BUDGET: (budgets.BudgetStatus, budget_card),
}


def register_card(tool_name: str, model: type[BaseModel], builder: CardBuilder) -> None:
    """Register an A2UI card builder for a tool's typed result model."""
    _CARDS[tool_name] = (model, builder)


def card_for(tool_name: str, data: dict[str, Any] | None, language: Language) -> CreateSurfaceMessage | None:
    """The card for a successful tool call's structured result, in `language`; None if that tool has no card."""
    if tool_name not in _CARDS or data is None:
        return None
    model, build = _CARDS[tool_name]
    try:
        return build(model.model_validate(data), language)
    except (ValidationError, ArithmeticError, KeyError, ValueError) as exc:
        logger.warning("no A2UI card for %s: %s", tool_name, exc)
        return None


__all__ = ["CardBuilder", "approval_card", "card_for", "expense_list_card", "register_card"]
