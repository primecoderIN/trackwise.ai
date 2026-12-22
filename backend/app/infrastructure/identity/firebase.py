"""FirebaseIdentityProvider: verifies Firebase Auth ID tokens locally against cached Google JWKS.

Infrastructure adapter implementing core/identity.IdentityProvider. Only bootstrap.py builds it, from FIREBASE_*
settings. ID tokens are verified locally with PyJWT following Firebase's third-party JWT specification (RS256 only,
checking `kid`, `iss`, `aud`, `sub`, `exp`, `iat`, `auth_time`, and optional `nbf` against the injected clock). User
profile fields (`name`, `email`, `email_verified`, `picture`) are read straight from the verified token claims, so no
Firebase service account secret is required on the backend.
"""

from datetime import datetime, timedelta
from typing import Any

import httpx2
import jwt
from jwt.exceptions import PyJWKError, PyJWTError
from jwt.types import Options

from app.core.clock import Clock
from app.core.identity import InvalidTokenError, ProviderProfile, VerifiedSession
from app.infrastructure.identity.firebase_keys import (
    FIREBASE_JWKS_URL,
    FirebaseJwksCache,
    clean_text,
    firebase_issuer_for,
    parse_firebase_profile,
)

HTTP_TIMEOUT_SECONDS = 10.0
# Firebase Auth signs ID tokens strictly with RS256; refuse "none", symmetric HS*, and other algorithms.
ALLOWED_ALGORITHMS = frozenset({"RS256"})
CLOCK_SKEW = timedelta(seconds=60)
REQUIRED_SESSION_CLAIMS = ("iss", "aud", "sub", "exp", "iat", "auth_time")
MAX_FIREBASE_UID_LENGTH = 128

Claims = dict[str, Any]


def _read_timestamp(claims: Claims, name: str, *, required: bool) -> float | None:
    """Validate that numeric timestamp claim `name` is an int/float (not bool), returning it or None if optional."""
    value = claims.get(name)
    if value is None:
        if required:
            raise InvalidTokenError(f"session token lacks '{name}'")
        return None
    if isinstance(value, bool) or not isinstance(value, int | float):
        raise InvalidTokenError(f"'{name}' isn't a number")
    return float(value)


def _check_times(claims: Claims, now: datetime) -> int:
    """Validate exp, iat, auth_time, and optional nbf against the injected clock. Returns integer auth_time."""
    moment, skew = now.timestamp(), CLOCK_SKEW.total_seconds()
    exp = _read_timestamp(claims, "exp", required=True)
    iat = _read_timestamp(claims, "iat", required=True)
    auth_time = _read_timestamp(claims, "auth_time", required=True)
    nbf = _read_timestamp(claims, "nbf", required=False)
    assert exp is not None and iat is not None and auth_time is not None
    if moment >= exp + skew:
        raise InvalidTokenError("the session token has expired")
    if iat > moment + skew:
        raise InvalidTokenError("the session token's 'iat' is in the future")
    if auth_time > moment + skew:
        raise InvalidTokenError("the session token's 'auth_time' is in the future")
    if nbf is not None and nbf > moment + skew:
        raise InvalidTokenError("the session token's 'nbf' is in the future")
    return int(auth_time)


def _roles_from(claims: Claims, claim: str) -> frozenset[str]:
    """Extract role names from an exact custom claim or dotted path (e.g. `roles` or `app.role`)."""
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


class FirebaseIdentityProvider:
    """Verifies Firebase Auth ID tokens locally against cached Google JWKS without needing backend secrets."""

    def __init__(
        self,
        project_id: str,
        clock: Clock,
        *,
        issuer: str | None = None,
        jwks_url: str | None = None,
        role_claim: str | None = None,
        http: httpx2.Client | None = None,
    ) -> None:
        self._project_id = project_id.strip()
        self.issuer: str | None = (issuer or firebase_issuer_for(self._project_id)).rstrip("/")
        self.session_cookie_name: str | None = None
        self._clock = clock
        self._role_claim = role_claim
        self._owns_http = http is None
        self._http = http or httpx2.Client(timeout=HTTP_TIMEOUT_SECONDS, follow_redirects=False)
        resolved_jwks = (jwks_url or FIREBASE_JWKS_URL).strip()
        self._jwks = FirebaseJwksCache(resolved_jwks, self._http, clock)

    def verify_session_token(self, token: str) -> VerifiedSession:
        """Verify a Firebase ID token and return its issuer, UID subject, session id, custom roles, and profile."""
        if not token or not self.issuer:
            raise InvalidTokenError("missing session token")
        claims = self._decode_signed(token)
        auth_time = _check_times(claims, self._clock.now())
        subject = clean_text(claims.get("sub"))
        if subject is None or len(subject) > MAX_FIREBASE_UID_LENGTH:
            raise InvalidTokenError("session token lacks a valid subject (sub)")
        user_id = claims.get("user_id")
        if user_id is not None and user_id != subject:
            raise InvalidTokenError("session token user_id disagrees with sub")
        roles = _roles_from(claims, self._role_claim) if self._role_claim else frozenset()
        return VerifiedSession(
            issuer=self.issuer,
            subject=subject,
            session_id=f"{subject}:{auth_time}",
            roles=roles,
            profile=parse_firebase_profile(claims),
        )

    def fetch_user_profile(self, subject: str) -> ProviderProfile | None:
        """None: Firebase ID tokens already carry profile claims, so no backend Admin API lookup is needed."""
        return None

    def close(self) -> None:
        """Close the HTTP client owned by this adapter."""
        if self._owns_http:
            self._http.close()

    def _decode_signed(self, token: str) -> Claims:
        """Decode and verify the JWT signature, RS256 algorithm, `kid`, issuer, audience, and required claims."""
        try:
            header = jwt.get_unverified_header(token)
        except PyJWTError as error:
            raise InvalidTokenError(f"not a signed token: {error}") from None
        algorithm = header.get("alg")
        if algorithm not in ALLOWED_ALGORITHMS:
            raise InvalidTokenError(f"signature algorithm {algorithm!r} isn't accepted")
        key = self._jwks.signing_key(clean_text(header.get("kid")))
        if key.get("alg", algorithm) != algorithm:
            raise InvalidTokenError(f"signing key is for {key.get('alg')!r}, token says {algorithm!r}")
        try:
            public_key = jwt.PyJWK(key, algorithm=algorithm).key
            options: Options = {
                "verify_aud": True,
                "verify_exp": False,
                "verify_iat": False,
                "verify_nbf": False,
                "require": list(REQUIRED_SESSION_CLAIMS),
            }
            return jwt.decode(
                token,
                public_key,
                algorithms=[algorithm],
                audience=self._project_id,
                issuer=self.issuer,
                options=options,
            )
        except (PyJWTError, PyJWKError) as error:
            raise InvalidTokenError(f"session token failed verification: {error}") from None
