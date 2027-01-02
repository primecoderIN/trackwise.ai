"""The expenses module's exchange-rate port: what saving an expense in another currency needs, whoever provides it.

Port. The recorder (application/record_expense.py) asks ExchangeRates for the rate to the base currency (USD) on the
expense's date, and sends it with CreateExpense or UpdateExpense, whose handlers store both amounts (D204). The
composition root decides what's behind it, through module.py: currency_agent.CurrencyAgentRates, the currency agent
(agents/currency) through the remote-agents port. A check passes a fake.
"""

from datetime import date
from decimal import Decimal
from typing import Protocol

from pydantic import BaseModel, ConfigDict, Field

from app.core.errors import BusinessRuleError, ExternalServiceError
from app.core.money import DEFAULT_CURRENCY, CurrencyCode


class RatesUnavailableError(ExternalServiceError):
    """No rate could be had (the currency agent isn't configured, can't be reached, or answered something unusable),
    so an amount in another currency can't be saved now (the owner's choice: refuse rather than save it half-done)."""


class UnsupportedCurrencyError(BusinessRuleError):
    """The rates provider has no rate for this currency: the expense can't be saved in it."""


# A rate to a target display currency, as the handlers receive it inside a command: what 1 unit of `currency` was
# worth in `target_currency` on `rate_date`. Part of CreateExpense and UpdateExpense, so frozen and checked.
class ExchangeRate(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    currency: CurrencyCode
    target_currency: CurrencyCode = DEFAULT_CURRENCY
    rate: Decimal = Field(gt=0)
    rate_date: date
    source: str = ""


class ExchangeRates(Protocol):
    """Where rates to a user's display currency come from."""

    def to_base(self, currency: str, on: date, *, target_currency: str = DEFAULT_CURRENCY) -> ExchangeRate:
        """What 1 unit of `currency` is worth in `target_currency` on `on` (or the nearest earlier day it has).

        Raises UnsupportedCurrencyError for a currency it can't convert, RatesUnavailableError if it can't answer.
        """
        ...
