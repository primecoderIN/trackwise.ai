"""ClerkIdentityProvider: verifies Clerk session JWTs locally and reads user profiles from Clerk's Backend API.

Infrastructure adapter implementing core/identity.IdentityProvider. Only bootstrap.py builds it, from CLERK_*
settings. Session JWTs are verified locally with PyJWT against Clerk's cached JWKS (RS256/asymmetric only, checking
iss, exp/nbf/iat against the injected clock, session status, and azp against PUBLIC_URL). User profiles are fetched
from `GET https://api.clerk.com/v1/users/{subject}` only when provisioning or refreshing a user's stored profile.
"""

import logging
import re
from collections.abc import Iterable
from datetime import datetime, timedelta
from typing import Any
from urllib.parse import quote

import httpx2
import jwt
from jwt.exceptions import PyJWKError, PyJWTError
from jwt.types import Options

from app.core.clock import Clock
from app.core.identity import IdentityError, InvalidTokenError, ProviderProfile, VerifiedSession
from app.infrastructure.identity.clerk_keys import (
    JWKS_PATH,
    ClerkJwksCache,
    clean_text,
    fetch_json,
    parse_clerk_user,
)

logger = logging.getLogger(__name__)

CLERK_API_BASE = "https://api.clerk.com/v1"
HTTP_TIMEOUT_SECONDS = 10.0
# Asymmetric signatures only: refuse "none" and symmetric HS* tokens.
ALLOWED_ALGORITHMS = frozenset(
    {"RS256", "RS384", "RS512", "PS256", "PS384", "PS512", "ES256", "ES384", "ES512", "EdDSA"}
)
CLOCK_SKEW = timedelta(seconds=60)
REQUIRED_SESSION_CLAIMS = ("iss", "sub", "exp")
ACTIVE_SESSION_STATUS = "active"
# Safe Clerk user id characters (prevents path traversal when calling /v1/users/{subject}).
SAFE_SUBJECT_RE = re.compile(r"^[A-Za-z0-9_-]{1,255}$")

Claims = dict[str, Any]


def _check_times(claims: Claims, now: datetime) -> None:
    """Validate exp, iat, and nbf against the injected clock (PyJWT uses the system clock)."""
    moment, skew = now.timestamp(), CLOCK_SKEW.total_seconds()
    for name in ("exp", "iat", "nbf"):
        value = claims.get(name)
        if value is not None and (isinstance(value, bool) or not isinstance(value, int | float)):
            raise InvalidTokenError(f"'{name}' isn't a number")
    if claims.get("exp") is not None and moment >= claims["exp"] + skew:
        raise InvalidTokenError("the session token has expired")
    for name in ("iat", "nbf"):
        if claims.get(name) is not None and claims[name] > moment + skew:
            raise InvalidTokenError(f"the session token's '{name}' is in the future")


def _roles_from(claims: Claims, claim: str) -> frozenset[str]:
    """Extract role names from an exact claim or dotted path (e.g. `metadata.role`)."""
    value: Any = claims.get(claim)
    if value is None and "." in claim:
        value = claims
        for part in claim.split("."):
            value = value.get(part) if isinstance(value, dict) else None
    return frozenset(_role_names(value))


def _role_names(value: Any) -> set[str]:
    """Collect string role names from a string, list, or object."""
    if isinstance(value, str):
        return {value}
    if isinstance(value, dict):
        return {key for key in value if isinstance(key, str)}
    if isinstance(value, list):
        return {name for item in value for name in _role_names(item)}
    return set()


class ClerkIdentityProvider:
    """Verifies Clerk session JWTs locally against cached JWKS and fetches user profiles from Clerk's API."""

    def __init__(
        self,
        issuer: str,
        secret_key: str,
        clock: Clock,
        *,
        jwks_url: str | None = None,
        authorized_parties: Iterable[str] = (),
        role_claim: str | None = None,
        api_base: str = CLERK_API_BASE,
        http: httpx2.Client | None = None,
    ) -> None:
        self.issuer: str | None = issuer.rstrip("/")
        self.session_cookie_name: str | None = "__session"
        self._secret_key = secret_key
        self._clock = clock
        self._authorized_parties = frozenset(origin.rstrip("/") for origin in authorized_parties if origin.strip())
        self._role_claim = role_claim
        self._api_base = api_base.rstrip("/")
        self._owns_http = http is None
        self._http = http or httpx2.Client(timeout=HTTP_TIMEOUT_SECONDS, follow_redirects=False)
        resolved_jwks = (jwks_url or f"{self.issuer}{JWKS_PATH}").strip()
        self._jwks = ClerkJwksCache(resolved_jwks, self._http, clock)

    def verify_session_token(self, token: str) -> VerifiedSession:
        """Verify a Clerk session JWT and return the verified issuer, subject, session id, and roles."""
        if not token or not self.issuer:
            raise InvalidTokenError("missing session token")
        claims = self._decode_signed(token)
        _check_times(claims, self._clock.now())
        status = claims.get("sts")
        if status is not None and status != ACTIVE_SESSION_STATUS:
            raise InvalidTokenError(f"session status {status!r} isn't active")
        azp = clean_text(claims.get("azp"))
        if azp is not None and self._authorized_parties and azp.rstrip("/") not in self._authorized_parties:
            raise InvalidTokenError("session token authorized party (azp) isn't allowed")
        subject = clean_text(claims.get("sub"))
        if subject is None:
            raise InvalidTokenError("session token lacks a subject (sub)")
        session_id = clean_text(claims.get("sid")) or subject
        roles = _roles_from(claims, self._role_claim) if self._role_claim else frozenset()
        return VerifiedSession(issuer=self.issuer, subject=subject, session_id=session_id, roles=roles)

    def fetch_user_profile(self, subject: str) -> ProviderProfile | None:
        """Read a Clerk user's profile via `GET /v1/users/{subject}`; returns None on transient Clerk API failure."""
        if not SAFE_SUBJECT_RE.match(subject):
            return None
        url = f"{self._api_base}/users/{quote(subject, safe='')}"
        headers = {"Authorization": f"Bearer {self._secret_key}", "Accept": "application/json"}
        try:
            data = fetch_json(self._http, "GET", url, headers=headers)
        except IdentityError as error:
            logger.warning("Couldn't fetch Clerk user profile: %s", error)
            return None
        return parse_clerk_user(data)

    def close(self) -> None:
        """Close the HTTP client owned by this adapter."""
        if self._owns_http:
            self._http.close()

    def _decode_signed(self, token: str) -> Claims:
        """Decode and verify the JWT signature, algorithm, issuer, and required claims."""
        try:
            header = jwt.get_unverified_header(token)
        except PyJWTError as error:
            raise InvalidTokenError(f"not a signed token: {error}") from None
        algorithm = header.get("alg")
        if algorithm not in ALLOWED_ALGORITHMS:
            raise InvalidTokenError(f"signature algorithm {algorithm!r} isn't accepted")
        key = self._jwks.signing_key(header.get("kid"))
        if key.get("alg", algorithm) != algorithm:
            raise InvalidTokenError(f"signing key is for {key.get('alg')!r}, token says {algorithm!r}")
        try:
            public_key = jwt.PyJWK(key, algorithm=algorithm).key
            options: Options = {
                "verify_aud": False,
                "verify_exp": False,
                "verify_iat": False,
                "verify_nbf": False,
                "require": list(REQUIRED_SESSION_CLAIMS),
            }
            return jwt.decode(token, public_key, algorithms=[algorithm], issuer=self.issuer, options=options)
        except (PyJWTError, PyJWKError) as error:
            raise InvalidTokenError(f"session token failed verification: {error}") from None
