"""The accounts module's read models: frozen copies the queries and commands return, never table rows.

Used by several slices and by the use cases (application/). CurrentUser is returned by GET /auth/user and
PATCH /account/preferences; AccessTokenRead, CreatedAccessToken, and NewAccessToken are the account routes'
(account_api.py); IdentityUserView and TokenOwner stay inside the module.
"""

from datetime import datetime
from typing import Self

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.core.clock import DEFAULT_TIMEZONE, TimeZoneName, UtcDateTime
from app.core.i18n import DEFAULT_LANGUAGE, Language
from app.core.money import DEFAULT_USER_CURRENCY, SupportedCurrencyCode
from app.modules.accounts.values import (
    CURRENT_TERMS_VERSION,
    DEFAULT_TOKEN_LIFETIME,
    MAX_TERMS_VERSION_LENGTH,
    MAX_TOKEN_NAME_LENGTH,
    TokenLifetime,
)


# Who is signed in: what the web app shows (name, email, picture, onboarding state, and account preferences).
class CurrentUser(BaseModel):
    model_config = ConfigDict(frozen=True, from_attributes=True)

    id: int
    name: str | None
    email: str | None
    avatar_url: str | None
    preferred_language: Language = DEFAULT_LANGUAGE
    default_currency: str = DEFAULT_USER_CURRENCY
    display_currency: str = DEFAULT_USER_CURRENCY
    display_currency_locked_at: UtcDateTime | None = None
    timezone: str = DEFAULT_TIMEZONE
    welcomed_at: UtcDateTime | None = None
    terms_version: str | None = None
    terms_accepted_at: UtcDateTime | None = None


# The body of POST /account/welcome: records onboarding preferences, locked display currency, and terms acceptance.
class WelcomeAcceptance(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", str_strip_whitespace=True)

    terms_version: str = Field(default=CURRENT_TERMS_VERSION, min_length=1, max_length=MAX_TERMS_VERSION_LENGTH)
    preferred_language: Language = DEFAULT_LANGUAGE
    default_currency: SupportedCurrencyCode = DEFAULT_USER_CURRENCY
    display_currency: SupportedCurrencyCode | None = None
    timezone: TimeZoneName = DEFAULT_TIMEZONE


# The body of PATCH /account/preferences: send only the preference fields you want to update.
class UserPreferencesChange(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", str_strip_whitespace=True)

    preferred_language: Language | None = None
    default_currency: SupportedCurrencyCode | None = None
    timezone: TimeZoneName | None = None

    @model_validator(mode="after")
    def require_non_null_changes(self) -> Self:
        """Refuse explicit null values; omit a field to keep its stored preference."""
        cleared = sorted(name for name in self.model_fields_set if getattr(self, name) is None)
        if cleared:
            raise ValueError(f"{', '.join(cleared)} can't be null; leave a field out to keep it as it is")
        return self


# A local user resolved from an external identity (issuer, subject), used by SessionGate during authentication.
class IdentityUserView(BaseModel):
    model_config = ConfigDict(frozen=True)

    user_id: int
    subject: str
    is_active: bool
    name: str | None
    email: str | None
    email_verified: bool = False
    avatar_url: str | None
    preferred_language: Language = DEFAULT_LANGUAGE
    default_currency: str = DEFAULT_USER_CURRENCY
    display_currency: str = DEFAULT_USER_CURRENCY
    timezone: str = DEFAULT_TIMEZONE
    updated_at: datetime


# One of the person's access tokens, as Settings lists them (GET /account/tokens): never the token itself.
class AccessTokenRead(BaseModel):
    model_config = ConfigDict(frozen=True, from_attributes=True)

    id: int
    name: str
    hint: str
    created_at: UtcDateTime
    expires_at: UtcDateTime
    last_used_at: UtcDateTime | None
    expired: bool = False


# POST /account/tokens's answer: the new token's details and the token itself, the only time it's ever sent.
class CreatedAccessToken(AccessTokenRead):
    token: str


# The body of POST /account/tokens: what to call the new token, and how many days it works.
class NewAccessToken(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid", str_strip_whitespace=True)

    name: str = Field(min_length=1, max_length=MAX_TOKEN_NAME_LENGTH)
    lifetime_days: TokenLifetime = DEFAULT_TOKEN_LIFETIME


# Whose a working token is, as FindTokenOwner finds it: the token (to note its use), its owner, and preferences.
class TokenOwner(BaseModel):
    model_config = ConfigDict(frozen=True)

    token_id: int
    user_id: int
    last_used_at: datetime | None
    preferred_language: Language = DEFAULT_LANGUAGE
    default_currency: str = DEFAULT_USER_CURRENCY
    display_currency: str = DEFAULT_USER_CURRENCY
    timezone: str = DEFAULT_TIMEZONE
