"""The rule for storing both amounts: every expense is also kept in the owner's display currency (D204, D235).

A domain rule of the expenses module, applied by the CreateExpense and UpdateExpense handlers (commands/) whenever the
amount, the currency, the date, or the owner's display currency is set. An expense already in the owner's display
currency is its own base amount (rate 1, on its own date). Any other currency needs the rate the recorder fetched
before the command was sent (application/record_expense.py: no network call inside a unit of work), for that exact
pair; the base amount is worked out here with core.money's one rounding rule.
"""

from datetime import date
from decimal import Decimal
from typing import Any

from app.core.errors import BusinessRuleError
from app.core.i18n import translatable
from app.core.money import DEFAULT_CURRENCY, convert_minor
from app.modules.expenses.conversion.port import ExchangeRate
from app.modules.expenses.i18n import ExpenseText

# What an amount already in the base/display currency is multiplied by.
IDENTITY_RATE = Decimal(1)
# The fields of a row (and of persistence/tables.Expense) that this rule fills in.
CONVERSION_FIELDS = ("base_amount_minor", "base_currency", "exchange_rate", "rate_date")


def base_amount_fields(
    amount_minor: int,
    currency: str,
    spent_on: date,
    rate: ExchangeRate | None,
    *,
    base_currency: str = DEFAULT_CURRENCY,
) -> dict[str, Any]:
    """The display-currency fields for an amount: minor units, currency code, exact rate text, and rate date.

    Raises BusinessRuleError if the currency differs from `base_currency` and `rate` is missing or for another pair.
    """
    if currency == base_currency:
        return dict(zip(CONVERSION_FIELDS, (amount_minor, base_currency, str(IDENTITY_RATE), spent_on), strict=True))
    if rate is None or rate.currency != currency or rate.target_currency != base_currency:
        raise BusinessRuleError(translatable(ExpenseText.RATE_MISSING, currency=currency, base_currency=base_currency))
    converted = convert_minor(amount_minor, rate.rate)
    return dict(zip(CONVERSION_FIELDS, (converted, base_currency, str(rate.rate), rate.rate_date), strict=True))
