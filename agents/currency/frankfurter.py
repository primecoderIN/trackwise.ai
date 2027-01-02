"""Live historical exchange rates from Frankfurter v2: FrankfurterRateProvider.

Adapter implementing RateProvider (rates.py) with no API key required and support for all SUPPORTED_CURRENCIES
(including AED). Uses httpx with strict timeouts, parses JSON floats directly as Decimal (never float), validates
currency codes, positive finite rates, and `rate_date <= on`, and caches past dates in memory (today's date uses a
short TTL). Zero PII leaves the app: only currency codes and dates are sent.
"""

import json
import threading
import time
from collections import OrderedDict
from datetime import date
from decimal import ROUND_HALF_UP, Decimal
from typing import Any

import httpx
from pydantic import BaseModel, ConfigDict, ValidationError

from app.core.clock import Clock, SystemClock
from currency.rates import RATE_PLACES, Rate, RateProviderError, UnsupportedCurrencyError

DEFAULT_FRANKFURTER_URL = "https://api.frankfurter.dev/v2"
DEFAULT_FX_TIMEOUT_SECONDS = 5.0
FRANKFURTER_SOURCE = "frankfurter"
IDENTITY_RATE = Decimal("1")
# Past dates are immutable once published; today's blended rate may refresh until end of day.
MAX_CACHE_ENTRIES = 1024
TODAY_CACHE_TTL_SECONDS = 6 * 3600


# One entry from Frankfurter v2's `GET /v2/rates?base=X&quotes=Y&date=YYYY-MM-DD` JSON array.
class _FrankfurterRow(BaseModel):
    model_config = ConfigDict(extra="ignore", frozen=True)

    date: date
    base: str
    quote: str
    rate: Decimal


class FrankfurterRateProvider:
    """Live RateProvider backed by Frankfurter v2 (`/rates`), with bounded in-memory caching."""

    def __init__(
        self,
        base_url: str = DEFAULT_FRANKFURTER_URL,
        *,
        timeout_seconds: float = DEFAULT_FX_TIMEOUT_SECONDS,
        clock: Clock | None = None,
        http: httpx.Client | None = None,
        max_cache_entries: int = MAX_CACHE_ENTRIES,
        today_ttl_seconds: int = TODAY_CACHE_TTL_SECONDS,
    ) -> None:
        self._base_url = base_url.rstrip("/")
        self._timeout = timeout_seconds
        self._clock = SystemClock() if clock is None else clock
        self._http = http
        self._owned_http: httpx.Client | None = None
        self._max_cache_entries = max_cache_entries
        self._today_ttl_seconds = today_ttl_seconds
        self._lock = threading.Lock()
        self._cache: OrderedDict[tuple[str, str, date], tuple[Rate, float | None]] = OrderedDict()

    def rate(self, from_currency: str, to_currency: str, on: date) -> Rate:
        """Return what 1 unit of `from_currency` is worth in `to_currency` on `on` (or nearest earlier date).

        Raises UnsupportedCurrencyError when Frankfurter has no quote for the pair, and RateProviderError on network
        errors, timeouts, HTTP failures, or unusable responses.
        """
        source = from_currency.upper()
        target = to_currency.upper()
        if source == target:
            return Rate(value=IDENTITY_RATE, as_of=on, source=FRANKFURTER_SOURCE)
        key = (source, target, on)
        cached = self._get_cached(key)
        if cached is not None:
            return cached
        fetched = self._fetch(source, target, on)
        self._put_cached(key, fetched, on)
        return fetched

    def close(self) -> None:
        """Close the internally created httpx client, if any (never closes an injected client)."""
        with self._lock:
            client, self._owned_http = self._owned_http, None
        if client is not None:
            client.close()

    def _client(self) -> httpx.Client:
        if self._http is not None:
            return self._http
        with self._lock:
            if self._owned_http is None:
                self._owned_http = httpx.Client(timeout=self._timeout, follow_redirects=False)
            return self._owned_http

    def _get_cached(self, key: tuple[str, str, date]) -> Rate | None:
        now = time.monotonic()
        with self._lock:
            entry = self._cache.get(key)
            if entry is None:
                return None
            value, expires_at = entry
            if expires_at is not None and now >= expires_at:
                del self._cache[key]
                return None
            self._cache.move_to_end(key)
            return value

    def _put_cached(self, key: tuple[str, str, date], value: Rate, requested: date) -> None:
        expires_at = None if requested < self._clock.today() else time.monotonic() + self._today_ttl_seconds
        with self._lock:
            self._cache[key] = (value, expires_at)
            self._cache.move_to_end(key)
            while len(self._cache) > self._max_cache_entries:
                self._cache.popitem(last=False)

    def _fetch(self, source: str, target: str, on: date) -> Rate:
        url = f"{self._base_url}/rates"
        params = {"base": source, "quotes": target, "date": on.isoformat()}
        try:
            response = self._client().get(url, params=params, timeout=self._timeout)
        except httpx.HTTPError as exc:
            raise RateProviderError(
                f"frankfurter request failed for {source}->{target} on {on}: {type(exc).__name__}"
            ) from exc
        if response.status_code == 404:
            raise UnsupportedCurrencyError(f"{source}->{target}")
        if response.status_code != 200:
            raise RateProviderError(f"frankfurter answered HTTP {response.status_code} for {source}->{target} on {on}")
        return _parse_response(response.text, source, target, on)


def _parse_response(raw_text: str, source: str, target: str, on: date) -> Rate:
    """Decode Frankfurter v2 JSON using Decimal for numbers and verify pair, finiteness, positivity, and date."""
    try:
        payload: Any = json.loads(raw_text, parse_float=Decimal)
    except (ValueError, TypeError) as exc:
        raise RateProviderError("frankfurter returned invalid JSON") from exc
    if not isinstance(payload, list):
        raise RateProviderError("frankfurter response must be a JSON array")
    if not payload:
        raise UnsupportedCurrencyError(f"{source}->{target}")
    for item in payload:
        try:
            row = _FrankfurterRow.model_validate(item)
        except ValidationError as exc:
            raise RateProviderError("frankfurter row did not match contract") from exc
        if row.base.upper() == source and row.quote.upper() == target:
            if not row.rate.is_finite() or row.rate <= 0:
                raise RateProviderError(f"frankfurter returned non-positive rate for {source}->{target}")
            if row.date > on:
                raise RateProviderError(f"frankfurter returned future rate date {row.date} > {on}")
            quantized = row.rate.quantize(RATE_PLACES, rounding=ROUND_HALF_UP)
            return Rate(value=quantized, as_of=row.date, source=FRANKFURTER_SOURCE)
    raise UnsupportedCurrencyError(f"{source}->{target}")
