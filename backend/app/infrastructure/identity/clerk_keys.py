"""Clerk publishable key parsing, cached JWKS lookup, and user payload parsing (infrastructure, identity adapter).

Clerk encodes its Frontend API host inside the publishable key (`pk_test_...` / `pk_live_...`), which gives its JWT
issuer (`https://<frontend-api>`) and JWKS endpoint (`https://<frontend-api>/.well-known/jwks.json`). Keys are fetched
on first use (never at import or startup), cached for an hour, and re-fetched at most once per minute when a token
names a rotated `kid`.
"""

import base64
import binascii
import threading
from datetime import datetime, timedelta
from typing import Any
from urllib.parse import urlsplit

import httpx2

from app.core.clock import Clock
from app.core.identity import IdentityError, InvalidTokenError, ProviderProfile

PUBLISHABLE_KEY_PREFIXES = ("pk_test_", "pk_live_")
JWKS_PATH = "/.well-known/jwks.json"
KEYS_TTL = timedelta(hours=1)
KEYS_REFETCH_INTERVAL = timedelta(minutes=1)
SIGNATURE_USE = "sig"
VERIFIED_EMAIL_STATUS = "verified"
MAX_ISSUER_LENGTH = 255

JsonObject = dict[str, Any]


def clean_text(value: Any) -> str | None:
    """Return a non-empty stripped string, or None."""
    if not isinstance(value, str):
        return None
    cleaned = value.strip()
    return cleaned or None


def parse_publishable_key(publishable_key: str) -> str:
    """Derive Clerk's issuer URL (`https://<frontend-api>`) from a publishable key (`pk_test_...` / `pk_live_...`)."""
    cleaned = publishable_key.strip()
    prefix = next((item for item in PUBLISHABLE_KEY_PREFIXES if cleaned.startswith(item)), None)
    if prefix is None:
        raise ValueError("CLERK_PUBLISHABLE_KEY must start with 'pk_test_' or 'pk_live_'")
    encoded = cleaned[len(prefix) :]
    if not encoded:
        raise ValueError("CLERK_PUBLISHABLE_KEY is incomplete")
    padded = encoded + "=" * (-len(encoded) % 4)
    try:
        decoded = base64.b64decode(padded.encode("ascii"), validate=True).decode("utf-8")
    except binascii.Error, UnicodeDecodeError:
        raise ValueError("CLERK_PUBLISHABLE_KEY isn't valid base64") from None
    host = decoded.removesuffix("$").strip().rstrip("/")
    issuer = f"https://{host}"
    parts = urlsplit(issuer)
    bad = parts.path or parts.query or parts.fragment or parts.username or parts.password
    if not host or "." not in host or not parts.hostname or bad or len(issuer) > MAX_ISSUER_LENGTH:
        raise ValueError("CLERK_PUBLISHABLE_KEY doesn't contain a valid Clerk Frontend API host")
    return issuer


def parse_clerk_user(data: JsonObject) -> ProviderProfile:
    """Extract name, primary email, verification flag, and avatar URL from Clerk's `GET /v1/users/{id}` payload."""
    first = clean_text(data.get("first_name"))
    last = clean_text(data.get("last_name"))
    full_name = " ".join(part for part in (first, last) if part) or clean_text(data.get("username"))
    email, verified = _pick_email(data.get("email_addresses"), clean_text(data.get("primary_email_address_id")))
    return ProviderProfile(
        name=full_name, email=email, email_verified=verified, picture=clean_text(data.get("image_url"))
    )


def _pick_email(addresses: Any, primary_id: str | None) -> tuple[str | None, bool]:
    """Choose the user's primary email address (or first listed) and whether Clerk verified it."""
    if not isinstance(addresses, list):
        return None, False
    items = [entry for entry in addresses if isinstance(entry, dict) and clean_text(entry.get("email_address"))]
    chosen = next((entry for entry in items if primary_id and entry.get("id") == primary_id), None)
    if chosen is None and items:
        chosen = items[0]
    if chosen is None:
        return None, False
    verification = chosen.get("verification")
    verified = isinstance(verification, dict) and verification.get("status") == VERIFIED_EMAIL_STATUS
    return clean_text(chosen.get("email_address")), verified


def fetch_json(http: httpx2.Client, method: str, url: str, **request: Any) -> JsonObject:
    """One HTTP request to Clerk expecting a JSON object. Raises IdentityError on transport or status failure."""
    try:
        response = http.request(method, url, **request)
    except httpx2.HTTPError as error:
        raise IdentityError(f"{method} {url} failed: {error!r}") from error
    if response.status_code != httpx2.codes.OK:
        raise IdentityError(f"{method} {url} answered {response.status_code}")
    try:
        data = response.json()
    except (ValueError, KeyError, TypeError) as error:
        raise IdentityError(f"{method} {url} didn't answer with JSON") from error
    if not isinstance(data, dict):
        raise IdentityError(f"{method} {url} didn't answer with a JSON object")
    return data


class ClerkJwksCache:
    """Thread-safe cache for Clerk's JSON Web Key Set, refreshing on expiry or unknown `kid` rotation."""

    def __init__(self, jwks_url: str, http: httpx2.Client, clock: Clock) -> None:
        self._jwks_url = jwks_url
        self._http = http
        self._clock = clock
        self._lock = threading.Lock()
        self._keys: dict[str, JsonObject] = {}
        self._fetched_at: datetime | None = None

    def signing_key(self, key_id: str | None) -> JsonObject:
        """Return the cached JWK for `key_id`, refreshing on expiry or (rate-limited) unknown `kid`."""
        with self._lock:
            now = self._clock.now()
            if self._fetched_at is None or now - self._fetched_at >= KEYS_TTL:
                self._keys = self._fetch_keys()
                self._fetched_at = now
            key = self._find(key_id)
            if key is None and self._may_refetch():
                self._keys = self._fetch_keys()
                self._fetched_at = self._clock.now()
                key = self._find(key_id)
        if key is None:
            raise InvalidTokenError(f"Clerk publishes no signing key {key_id!r}")
        return key

    def _may_refetch(self) -> bool:
        """Allow refetching on an unknown `kid` at most once per KEYS_REFETCH_INTERVAL."""
        return self._fetched_at is None or self._clock.now() - self._fetched_at >= KEYS_REFETCH_INTERVAL

    def _find(self, key_id: str | None) -> JsonObject | None:
        """Find `key_id`, or the sole signing key when a token omits `kid`."""
        if key_id is None:
            return next(iter(self._keys.values())) if len(self._keys) == 1 else None
        return self._keys.get(key_id)

    def _fetch_keys(self) -> dict[str, JsonObject]:
        """Download Clerk's JWKS and index signature keys by `kid`."""
        keys = fetch_json(self._http, "GET", self._jwks_url).get("keys")
        if not isinstance(keys, list):
            raise IdentityError("Clerk JWKS response has no 'keys' list")
        usable = [key for key in keys if isinstance(key, dict) and key.get("use", SIGNATURE_USE) == SIGNATURE_USE]
        return {str(key.get("kid", "")): key for key in usable}
