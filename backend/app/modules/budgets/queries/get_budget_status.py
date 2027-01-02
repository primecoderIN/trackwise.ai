"""GetBudgetStatus: a month's spending against a person's budgets. The query, its handler and its answer.

A slice of the budgets module's read side; it never changes anything. module.py registers the handler with the bus.
The month's spending comes from the expenses module's GetMonthlySummary (in USD, every currency counted through its
USD amount, D204, D223) and the category names from the categories module's ListCategories, both through the bus; only
the limits are read from this module's own table. Asked by GET /budgets (the Budgets page and the Dashboard's
budget card) and, in part 2, by the assistant. The answer is a REST response, so notes about it are `#` comments.
"""

from datetime import date
from decimal import Decimal

from pydantic import BaseModel, Field
from sqlmodel import col, select

from app.core.cqrs import Context, Query
from app.core.ids import UserId
from app.core.money import DEFAULT_CURRENCY, CurrencyCode, minor_to_major
from app.core.months import YearMonth
from app.modules import categories, expenses
from app.modules.budgets.domain.rules import month_elapsed_percent, standing
from app.modules.budgets.persistence.tables import Budget
from app.modules.budgets.values import BudgetState


# Spending against one budget. Without a budget, only `spent` is set; with one, the limit, what's left (negative once
# over), the share used in percent (one decimal) and the state.
class BudgetLine(BaseModel):
    spent: Decimal
    limit: Decimal | None = None
    remaining: Decimal | None = None
    used_percent: Decimal | None = None
    state: BudgetState | None = None


# One category's line.
class CategoryBudgetLine(BudgetLine):
    category_id: int
    category_name: str


# GetBudgetStatus's answer (GET /budgets): the month, how much of it has gone by (so spending can be compared with
# time: 60% of the budget used with 50% of the month gone), the overall line (the month's total), and a line for
# every category: those with a budget first, most used first, then the others by what was spent.
class BudgetStatus(BaseModel):
    month: str = Field(pattern=YearMonth.PATTERN, examples=["2026-11"])
    currency: str
    month_elapsed_percent: Decimal
    overall: BudgetLine
    categories: list[CategoryBudgetLine]


# Asked by GET /budgets and the dashboard's card (and the assistant): always one person's budgets.
class GetBudgetStatus(Query[BudgetStatus]):
    """The owner's spending in a month against their budgets in `display_currency`."""

    owner_id: UserId
    month: YearMonth
    today: date | None = None
    display_currency: CurrencyCode = DEFAULT_CURRENCY


def _line(spent_minor: int, limit_minor: int | None, currency: str) -> BudgetLine:
    """Spending against a limit (or no limit), in major units of `currency`."""
    if limit_minor is None:
        return BudgetLine(spent=minor_to_major(spent_minor, currency))
    result = standing(spent_minor, limit_minor)
    return BudgetLine(
        spent=minor_to_major(spent_minor, currency),
        limit=minor_to_major(limit_minor, currency),
        remaining=minor_to_major(result.remaining_minor, currency),
        used_percent=result.used_percent,
        state=result.state,
    )


def _order(line: CategoryBudgetLine) -> tuple[bool, Decimal, Decimal, str]:
    """Budgeted categories first, most used first; then the rest, biggest spending first; then by name."""
    budgeted = line.used_percent is not None
    return (not budgeted, -(line.used_percent or Decimal(0)), -line.spent, line.category_name)


def get_budget_status(ctx: Context, query: GetBudgetStatus) -> BudgetStatus:
    """The month's spending against each of the owner's budgets, overall and per category. A month with no spending
    gives zeros; a budget for a category that no longer exists is left out."""
    currency = query.display_currency
    summary = ctx.bus.ask(
        expenses.GetMonthlySummary(owner_id=query.owner_id, month=query.month, display_currency=currency)
    )
    spent = {line.category_id: line.total_minor for line in summary.by_category}
    rows = ctx.session.exec(
        select(Budget).where(col(Budget.owner_id) == query.owner_id, col(Budget.currency) == currency)
    )
    limits = {row.category_id: row.limit_minor for row in rows}
    lines = [
        CategoryBudgetLine(
            category_id=category.id,
            category_name=category.name,
            **_line(spent.get(category.id, 0), limits.get(category.id), currency).model_dump(),
        )
        for category in ctx.bus.ask(categories.ListCategories())
    ]
    return BudgetStatus(
        month=str(query.month),
        currency=currency,
        month_elapsed_percent=month_elapsed_percent(query.month, query.today or ctx.clock.today()),
        overall=_line(summary.total_minor, limits.get(None), currency),
        categories=sorted(lines, key=_order),
    )
