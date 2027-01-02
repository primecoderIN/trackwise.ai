"""CachedExchangeRates: DB-backed shared FX cache wrapping an ExchangeRates adapter (D235).

Checks `exchange_rate_cache` via a short CQRS query, calls the inner provider (the currency A2A agent) strictly
outside any DB transaction on cache miss, and stores the fetched rate via a short CQRS command. Past dates
(`on < clock.today()`) are cached indefinitely; today's date expires after `today_ttl`.
"""

import logging
from datetime import date, timedelta

from sqlalchemy.exc import IntegrityError

from app.core.clock import Clock
from app.core.cqrs import MessageBus
from app.core.money import DEFAULT_CURRENCY
from app.modules.expenses.commands.save_cached_rate import SaveCachedRate
from app.modules.expenses.conversion.port import ExchangeRate, ExchangeRates
from app.modules.expenses.queries.get_cached_rate import GetCachedRate

logger = logging.getLogger(__name__)
TODAY_CACHE_TTL = timedelta(hours=6)


class CachedExchangeRates:
    """ExchangeRates decorator backed by `exchange_rate_cache` through the message bus."""

    def __init__(
        self,
        bus: MessageBus,
        inner: ExchangeRates,
        clock: Clock,
        *,
        today_ttl: timedelta = TODAY_CACHE_TTL,
    ) -> None:
        self._bus = bus
        self._inner = inner
        self._clock = clock
        self._today_ttl = today_ttl

    def to_base(self, currency: str, on: date, *, target_currency: str = DEFAULT_CURRENCY) -> ExchangeRate:
        """Return a fresh cached rate, or fetch from `inner` and cache it before returning."""
        cached = self._bus.ask(GetCachedRate(from_currency=currency, to_currency=target_currency, requested_date=on))
        if cached is not None and self._is_fresh(on, cached.fetched_at):
            return cached.rate
        rate = self._inner.to_base(currency, on, target_currency=target_currency)
        try:
            self._bus.execute(SaveCachedRate(requested_date=on, rate=rate))
        except IntegrityError:
            # Another concurrent request cached the same pair/date first; the fetched rate is still valid.
            logger.debug("Concurrent exchange_rate_cache insert for %s->%s on %s", currency, target_currency, on)
        return rate

    def _is_fresh(self, requested_date: date, fetched_at: object) -> bool:
        """Historical dates never expire; today's rate refreshes after `today_ttl`."""
        if requested_date < self._clock.today():
            return True
        from datetime import datetime

        assert isinstance(fetched_at, datetime)
        return self._clock.now() - fetched_at < self._today_ttl
