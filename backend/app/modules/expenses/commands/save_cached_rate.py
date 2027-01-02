"""SaveCachedRate: store or refresh a fetched FX rate in `exchange_rate_cache` (shared reference data)."""

from datetime import date

from sqlmodel import select

from app.core.cqrs import Command, Context
from app.modules.expenses.conversion.port import ExchangeRate
from app.modules.expenses.persistence.tables import RATE_SOURCE_LENGTH, ExchangeRateCache


# Shared write (no owner_id, like categories): caches public FX rates fetched outside any DB unit of work.
class SaveCachedRate(Command[None]):
    """Insert or update the cached rate for `(requested_date, rate.currency, rate.target_currency)`."""

    requested_date: date
    rate: ExchangeRate


def save_cached_rate(ctx: Context, command: SaveCachedRate) -> None:
    """Stage an insert or update for the cached exchange rate using `ctx.clock.now()`."""
    rate = command.rate
    now = ctx.clock.now()
    existing = ctx.session.exec(
        select(ExchangeRateCache).where(
            ExchangeRateCache.from_currency == rate.currency,
            ExchangeRateCache.to_currency == rate.target_currency,
            ExchangeRateCache.requested_date == command.requested_date,
        )
    ).first()
    source = rate.source[:RATE_SOURCE_LENGTH]
    if existing is None:
        ctx.session.add(
            ExchangeRateCache(
                from_currency=rate.currency,
                to_currency=rate.target_currency,
                requested_date=command.requested_date,
                rate=str(rate.rate),
                rate_date=rate.rate_date,
                source=source,
                fetched_at=now,
            )
        )
        return
    existing.rate = str(rate.rate)
    existing.rate_date = rate.rate_date
    existing.source = source
    existing.fetched_at = now
    ctx.session.add(existing)
