"""Signing people in through an outside identity provider: the IdentityProvider port (core layer).

The web app signs people in through the configured identity provider and sends the resulting session JWT to the
backend. The backend verifies that JWT against the provider's signing keys and fetches the user's profile when
provisioning or refreshing their local account record. Only the composition root selects the adapter
(`infrastructure/identity/`), so modules depend only on this port; checks can pass a fake.

Core layer: plain types and a Protocol, no framework and no I/O.
"""

from dataclasses import dataclass, field
from typing import Protocol

from app.core.clock import DEFAULT_TIMEZONE
from app.core.errors import AppError, ExternalServiceError
from app.core.i18n import DEFAULT_LANGUAGE, Language
from app.core.money import DEFAULT_USER_CURRENCY


@dataclass(frozen=True)
class ProviderProfile:
    """The user's profile details from the identity provider: display metadata, never used to match people."""

    name: str | None = None
    email: str | None = None
    email_verified: bool = False
    picture: str | None = None


@dataclass(frozen=True)
class VerifiedSession:
    """Who a verified session token stands for: every cryptographic and claim check has passed.

    `issuer` and `subject` identify the person at that provider for good; `session_id` names their provider session.
    Optional profile claims are populated when the token carries them; otherwise the accounts module fetches them
    through `IdentityProvider.fetch_user_profile`.
    """

    issuer: str
    subject: str
    session_id: str
    roles: frozenset[str] = field(default_factory=frozenset)
    profile: ProviderProfile | None = None


@dataclass(frozen=True)
class Principal:
    """The person a request comes from: their user id, provider session id, display name, and account preferences."""

    user_id: int
    session_id: str
    preferred_language: Language = DEFAULT_LANGUAGE
    default_currency: str = DEFAULT_USER_CURRENCY
    display_currency: str = DEFAULT_USER_CURRENCY
    timezone: str = DEFAULT_TIMEZONE
    display_name: str | None = None


@dataclass(frozen=True)
class TokenCaller:
    """The owner of a personal access token (MCP requests) along with their account preferences."""

    user_id: int
    preferred_language: Language = DEFAULT_LANGUAGE
    default_currency: str = DEFAULT_USER_CURRENCY
    display_currency: str = DEFAULT_USER_CURRENCY
    timezone: str = DEFAULT_TIMEZONE


class IdentityError(ExternalServiceError):
    """The identity provider couldn't be used: it isn't configured, can't be reached, or answered with an error."""


class InvalidTokenError(AppError):
    """A token from the provider failed a check (signature, issuer, time, authorized party...): it isn't trusted."""

    status = 400
    slug = "invalid-token"
    title = "Invalid token"


class IdentityProvider(Protocol):
    """An outside service that signs people in and issues verifiable session JWTs."""

    # The provider's issuer URL, or None when sign-in isn't configured (fail closed).
    issuer: str | None
    # Optional same-origin cookie name that carries the provider's session JWT when no Bearer header is sent.
    session_cookie_name: str | None

    def verify_session_token(self, token: str) -> VerifiedSession:
        """Verify a session JWT locally against the provider's signing keys and claims.

        Raises InvalidTokenError if the token fails any check, IdentityError if the provider can't be used.
        """
        ...

    def fetch_user_profile(self, subject: str) -> ProviderProfile | None:
        """Read the user's current profile (name, verified email, avatar) from the provider's API for `subject`.

        Returns None if the provider can't return a profile right now (caller keeps any stored profile).
        """
        ...
