"""Firebase issuer resolution, cached JWKS lookup, and token profile parsing (infrastructure, identity adapter).

Firebase Auth signs ID tokens with RS256 using Google's Secure Token rotating public keys (`FIREBASE_JWKS_URL`) and
issues them under `https://securetoken.google.com/<project-id>`. Public keys are fetched lazily on first token
verification (never at import or startup), cached for an hour, and re-fetched at most once per minute on an unknown
`kid`.
"""

import re
import threading
from datetime import datetime, timedelta
from typing import Any

import httpx2

from app.core.clock import Clock
from app.core.identity import IdentityError, InvalidTokenError, ProviderProfile

FIREBASE_ISSUER_BASE = "https://securetoken.google.com"
FIREBASE_JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"
KEYS_TTL = timedelta(hours=1)
KEYS_REFETCH_INTERVAL = timedelta(minutes=1)
SIGNATURE_USE = "sig"
PROJECT_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9-]{0,127}$")

JsonObject = dict[str, Any]


def clean_text(value: Any) -> str | None:
    """Return a non-empty stripped string, or None."""
    if not isinstance(value, str):
        return None
    cleaned = value.strip()
    return cleaned or None


def firebase_issuer_for(project_id: str) -> str:
    """Build Firebase Auth's canonical JWT issuer URL (`https://securetoken.google.com/<project-id>`)."""
    cleaned = project_id.strip()
    if not PROJECT_ID_RE.match(cleaned):
        raise ValueError("FIREBASE_PROJECT_ID must contain only letters, digits, and hyphens")
    return f"{FIREBASE_ISSUER_BASE}/{cleaned}"


def parse_firebase_profile(claims: JsonObject) -> ProviderProfile | None:
    """Extract name, email, email verification flag, and avatar URL from verified Firebase ID token claims."""
    name = clean_text(claims.get("name"))
    email = clean_text(claims.get("email"))
    email_verified = claims.get("email_verified") is True
    picture = clean_text(claims.get("picture"))
    if name is None and email is None and picture is None:
        return None
    return ProviderProfile(name=name, email=email, email_verified=email_verified, picture=picture)


def fetch_json(http: httpx2.Client, method: str, url: str, **request: Any) -> JsonObject:
    """Perform one HTTP request expecting a JSON object, raising IdentityError on transport or status failure."""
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


class FirebaseJwksCache:
    """Thread-safe cache for Google's Firebase Secure Token JWKS, refreshing on TTL expiry or unknown `kid`."""

    def __init__(self, jwks_url: str, http: httpx2.Client, clock: Clock) -> None:
        self._jwks_url = jwks_url
        self._http = http
        self._clock = clock
        self._lock = threading.Lock()
        self._keys: dict[str, JsonObject] = {}
        self._fetched_at: datetime | None = None

    def signing_key(self, key_id: str | None) -> JsonObject:
        """Return the cached JWK for `key_id`, refreshing on expiry or (rate-limited) unknown `kid`."""
        if not key_id:
            raise InvalidTokenError("session token header lacks a key id (kid)")
        with self._lock:
            now = self._clock.now()
            if self._fetched_at is None or now - self._fetched_at >= KEYS_TTL:
                self._keys = self._fetch_keys()
                self._fetched_at = now
            key = self._keys.get(key_id)
            if key is None and self._may_refetch():
                self._keys = self._fetch_keys()
                self._fetched_at = self._clock.now()
                key = self._keys.get(key_id)
        if key is None:
            raise InvalidTokenError(f"Firebase publishes no signing key {key_id!r}")
        return key

    def _may_refetch(self) -> bool:
        """Allow refetching on an unknown `kid` at most once per KEYS_REFETCH_INTERVAL."""
        return self._fetched_at is None or self._clock.now() - self._fetched_at >= KEYS_REFETCH_INTERVAL

    def _fetch_keys(self) -> dict[str, JsonObject]:
        """Download Google's Firebase JWKS and index signature keys by `kid`."""
        keys = fetch_json(self._http, "GET", self._jwks_url).get("keys")
        if not isinstance(keys, list):
            raise IdentityError("Firebase JWKS response has no 'keys' list")
        usable = [key for key in keys if isinstance(key, dict) and key.get("use", SIGNATURE_USE) == SIGNATURE_USE]
        return {str(key.get("kid", "")): key for key in usable if key.get("kid")}
