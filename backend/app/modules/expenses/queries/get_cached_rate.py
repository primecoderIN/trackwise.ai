"""GetCachedRate: look up a previously fetched FX rate in `exchange_rate_cache` (shared reference data)."""

from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict
from sqlmodel import select

from app.core.clock import as_utc
from app.core.cqrs import Context, Query
from app.core.money import CurrencyCode
from app.modules.expenses.conversion.port import ExchangeRate
from app.modules.expenses.persistence.tables import ExchangeRateCache


# One cached exchange rate with the timestamp when it was fetched (for today-TTL checks).
class CachedRate(BaseModel):
    model_config = ConfigDict(frozen=True)

    rate: ExchangeRate
    fetched_at: datetime


# Shared lookup (no owner_id, like categories): FX rates are public market data.
class GetCachedRate(Query[CachedRate | None]):
    """Read a cached rate for `(from_currency, to_currency, requested_date)`, or None if absent."""

    from_currency: CurrencyCode
    to_currency: CurrencyCode
    requested_date: date


def get_cached_rate(ctx: Context, query: GetCachedRate) -> CachedRate | None:
    """Return the cached ExchangeRate and its fetch time, or None if not cached."""
    row = ctx.session.exec(
        select(ExchangeRateCache).where(
            ExchangeRateCache.from_currency == query.from_currency,
            ExchangeRateCache.to_currency == query.to_currency,
            ExchangeRateCache.requested_date == query.requested_date,
        )
    ).first()
    if row is None:
        return None
    return CachedRate(
        rate=ExchangeRate(
            currency=row.from_currency,
            target_currency=row.to_currency,
            rate=Decimal(row.rate),
            rate_date=row.rate_date,
            source=row.source,
        ),
        fetched_at=as_utc(row.fetched_at),
    )
