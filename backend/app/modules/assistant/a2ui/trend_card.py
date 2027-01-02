"""A2UI cards for Multi-Month Spending Trends (`get_spending_trend`) and Categories (`list_categories`).

Presentation layer. Uses `Stat` and `Chart` (`ChartType.BAR`) from the insights catalog alongside basic-catalog lists.
"""

from decimal import Decimal
from functools import partial

from app.core.i18n import Language, format_month, text
from app.core.money import CURRENCY_SYMBOLS, format_money
from app.core.months import YearMonth
from app.modules import budgets, expenses
from app.modules.assistant.a2ui.budget_card import budget_card
from app.modules.assistant.a2ui.cards import register_card
from app.modules.assistant.a2ui.models import (
    ROOT_ID,
    Card,
    Chart,
    ChartPoint,
    ChartType,
    Column,
    Component,
    CreateSurfaceMessage,
    List,
    Row,
    Stat,
    Text,
)
from app.modules.assistant.a2ui.parts import new_surface_id, surface
from app.modules.assistant.i18n import ChatText
from app.modules.mcp import CategoryListResult, ToolName


def trend_card(trend: expenses.MonthlyTrend, language: Language) -> CreateSurfaceMessage:
    """Draw a multi-month spending trend card with period total, monthly average, and a bar chart."""
    t = partial(text, language)
    count = len(trend.months)
    total = sum((m.total for m in trend.months), Decimal("0.00"))
    average = (total / count) if count > 0 else Decimal("0.00")
    points = [
        ChartPoint(
            label=format_month(YearMonth.parse(m.month).first_day(), language, with_year=count > 12),
            value=float(m.total),
        )
        for m in trend.months
    ]
    body = ["title", "stats"] + (["chart"] if points else [])
    components: list[Component] = [
        Card(id=ROOT_ID, child="body"),
        Column(id="body", children=body),
        Text(id="title", text=t(ChatText.TREND_TITLE, count=count), variant="caption"),
        Row(id="stats", children=["stat_total", "stat_avg"]),
        Stat(id="stat_total", label=t(ChatText.TREND_TOTAL), value=format_money(total, trend.currency, language)),
        Stat(id="stat_avg", label=t(ChatText.TREND_AVERAGE), value=format_money(average, trend.currency, language)),
    ]
    if points:
        components.append(
            Chart(id="chart", chart_type=ChartType.BAR, data=points, unit=CURRENCY_SYMBOLS.get(trend.currency))
        )
    return surface(new_surface_id("spending_trend"), components)


def categories_card(result: CategoryListResult, language: Language) -> CreateSurfaceMessage:
    """Draw all categories with their monthly spending in `result.currency`."""
    t = partial(text, language)
    month_label = format_month(YearMonth.parse(result.month).first_day(), language)
    rows = [f"cat_{i}" for i in range(len(result.categories))]
    components: list[Component] = [
        Card(id=ROOT_ID, child="body"),
        Column(id="body", children=["title", "cats"] if rows else ["title"]),
        Text(id="title", text=f"{t(ChatText.CATEGORIES_TITLE)} · {month_label}", variant="caption"),
    ]
    if rows:
        components.append(List(id="cats", children=rows))
        for i, cat in enumerate(result.categories):
            components += [
                Row(id=f"cat_{i}", children=[f"cat_{i}_name", f"cat_{i}_amt"], justify="spaceBetween"),
                Text(id=f"cat_{i}_name", text=cat.name),
                Text(
                    id=f"cat_{i}_amt",
                    text=format_money(cat.month_spent, result.currency, language),
                    variant="caption",
                ),
            ]
    return surface(new_surface_id("categories"), components)


def register_trend_cards() -> None:
    """Register Spending Trend, Categories, and Remove Budget A2UI cards."""
    register_card(ToolName.GET_SPENDING_TREND, expenses.MonthlyTrend, trend_card)
    register_card(ToolName.LIST_CATEGORIES, CategoryListResult, categories_card)
    register_card(ToolName.REMOVE_BUDGET, budgets.BudgetStatus, budget_card)
