"""The accounts module's tables: people, how they sign in, their sessions, sign-ins under way, and access tokens.

Private to this module: only its own handlers (the slices in commands/ and queries/, through repository.py) read or
write them. The foreign keys stay inside the module (D13 forbids them only between modules). Created and changed by
Alembic migrations, never by the app.
"""

from datetime import datetime

from sqlalchemy import DateTime, Text, UniqueConstraint
from sqlmodel import Field, SQLModel

from app.core.sql import BigInt
from app.modules.accounts.values import (
    DEFAULT_LANGUAGE,
    DEFAULT_TIMEZONE,
    DEFAULT_USER_CURRENCY,
    HANDLE_LENGTH,
    KEY_HASH_LENGTH,
    MAX_CURRENCY_LENGTH,
    MAX_EMAIL_LENGTH,
    MAX_ISSUER_LENGTH,
    MAX_LANGUAGE_LENGTH,
    MAX_NAME_LENGTH,
    MAX_STATE_LENGTH,
    MAX_SUBJECT_LENGTH,
    MAX_TERMS_VERSION_LENGTH,
    MAX_TIMEZONE_LENGTH,
    MAX_TOKEN_NAME_LENGTH,
    MAX_URL_LENGTH,
    MAX_USER_AGENT_LENGTH,
    MAX_VERIFIER_LENGTH,
    TOKEN_HINT_LENGTH,
)


# A SQLModel table class: its docstring stays as it is; notes go in comments.
class AppUser(SQLModel, table=True):
    """A person who uses SpendWise. Private to the accounts module."""

    # Not "user": that's a reserved word in Postgres.
    __tablename__ = "app_user"  # pyright: ignore[reportAssignmentType]  (SQLModel declares it as declared_attr)

    # SpendWise's own id for the person: what everything else points at, whatever provider they sign in with.
    id: int | None = Field(default=None, sa_type=BigInt, primary_key=True)
    # The profile as the provider last said, refreshed at each sign-in. Shown, never used to find the person.
    name: str | None = Field(default=None, max_length=MAX_NAME_LENGTH)
    email: str | None = Field(default=None, max_length=MAX_EMAIL_LENGTH)
    email_verified: bool = False
    avatar_url: str | None = Field(default=None, max_length=MAX_URL_LENGTH)
    # SpendWise's own off switch: a person switched off can't sign in, and their sessions stop working.
    is_active: bool = True
    # Preferences persisted with the account across web, assistant, and MCP surfaces.
    preferred_language: str = Field(default=DEFAULT_LANGUAGE.value, max_length=MAX_LANGUAGE_LENGTH)
    default_currency: str = Field(default=DEFAULT_USER_CURRENCY, max_length=MAX_CURRENCY_LENGTH)
    # Permanent display/reporting currency for totals, budgets, and reports; locked once confirmed in onboarding (D235).
    display_currency: str = Field(default=DEFAULT_USER_CURRENCY, max_length=MAX_CURRENCY_LENGTH)
    display_currency_locked_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
    timezone: str = Field(default=DEFAULT_TIMEZONE, max_length=MAX_TIMEZONE_LENGTH)
    # When the person finished (or skipped) the first-run welcome flow, and which terms version they accepted.
    welcomed_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
    terms_version: str | None = Field(default=None, max_length=MAX_TERMS_VERSION_LENGTH)
    terms_accepted_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
    created_at: datetime = Field(sa_type=DateTime(timezone=True))
    updated_at: datetime = Field(sa_type=DateTime(timezone=True))


class UserIdentity(SQLModel, table=True):
    """One way a person signs in: a provider (issuer) and their id there (subject). Private to the accounts module."""

    __tablename__ = "user_identity"  # pyright: ignore[reportAssignmentType]  (SQLModel declares it as declared_attr)
    # One person per identity: the same provider account can never become two users.
    __table_args__ = (UniqueConstraint("issuer", "subject"),)

    id: int | None = Field(default=None, sa_type=BigInt, primary_key=True)
    user_id: int = Field(sa_type=BigInt, foreign_key="app_user.id", index=True)
    issuer: str = Field(max_length=MAX_ISSUER_LENGTH)
    subject: str = Field(max_length=MAX_SUBJECT_LENGTH)
    # The email the provider gave when this identity was first seen: a record, never a way to match people.
    email: str | None = Field(default=None, max_length=MAX_EMAIL_LENGTH)
    created_at: datetime = Field(sa_type=DateTime(timezone=True))


class UserSession(SQLModel, table=True):
    """Legacy server-side session table retained in schema metadata to avoid destructive drops. Private to accounts."""

    __tablename__ = "user_session"  # pyright: ignore[reportAssignmentType]  (SQLModel declares it as declared_attr)

    id: int | None = Field(default=None, sa_type=BigInt, primary_key=True)
    key_hash: str = Field(max_length=KEY_HASH_LENGTH, unique=True)
    handle: str = Field(max_length=HANDLE_LENGTH, unique=True)
    user_id: int = Field(sa_type=BigInt, foreign_key="app_user.id", index=True)
    issuer: str = Field(max_length=MAX_ISSUER_LENGTH)
    provider_session_id: str | None = Field(default=None, max_length=MAX_SUBJECT_LENGTH, index=True)
    sealed_id_token: str | None = Field(default=None, sa_type=Text)
    created_at: datetime = Field(sa_type=DateTime(timezone=True))
    renewed_at: datetime = Field(sa_type=DateTime(timezone=True))
    expires_at: datetime = Field(sa_type=DateTime(timezone=True), index=True)
    absolute_expires_at: datetime = Field(sa_type=DateTime(timezone=True))
    revoked_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))
    user_agent: str | None = Field(default=None, max_length=MAX_USER_AGENT_LENGTH)


class LoginAttempt(SQLModel, table=True):
    """Legacy sign-in attempt table retained in schema metadata to avoid destructive drops. Private to accounts."""

    __tablename__ = "login_attempt"  # pyright: ignore[reportAssignmentType]  (SQLModel declares it as declared_attr)

    id: int | None = Field(default=None, sa_type=BigInt, primary_key=True)
    # SHA-256 of the short-lived login cookie's key: the attempt only completes in the browser that started it.
    key_hash: str = Field(max_length=KEY_HASH_LENGTH, unique=True)
    state: str = Field(max_length=MAX_STATE_LENGTH)
    nonce: str = Field(max_length=MAX_STATE_LENGTH)
    code_verifier: str = Field(max_length=MAX_VERIFIER_LENGTH)
    # The page to come back to: a path in the web app, already checked (domain/return_paths.py).
    return_to: str = Field(max_length=MAX_URL_LENGTH)
    created_at: datetime = Field(sa_type=DateTime(timezone=True), index=True)


class AccessToken(SQLModel, table=True):
    """A personal access token: an MCP client acts for its owner with it (D191). Private to accounts."""

    __tablename__ = "access_token"  # pyright: ignore[reportAssignmentType]  (SQLModel declares it as declared_attr)

    id: int | None = Field(default=None, sa_type=BigInt, primary_key=True)
    user_id: int = Field(sa_type=BigInt, foreign_key="app_user.id", index=True)
    # What its owner called it ("Claude Desktop"), to tell tokens apart.
    name: str = Field(max_length=MAX_TOKEN_NAME_LENGTH)
    # SHA-256 of the token: the token itself is shown once, when it's made, and never stored.
    token_hash: str = Field(max_length=KEY_HASH_LENGTH, unique=True)
    # Its last few characters, shown in the list so the person can match it to the one they copied.
    hint: str = Field(max_length=TOKEN_HINT_LENGTH)
    created_at: datetime = Field(sa_type=DateTime(timezone=True))
    # It stops working at this moment (every token expires); revoking deletes the row.
    expires_at: datetime = Field(sa_type=DateTime(timezone=True))
    # When an MCP request last used it (written at most once per TOKEN_TOUCH_AFTER); None if never.
    last_used_at: datetime | None = Field(default=None, sa_type=DateTime(timezone=True))


# Every table this module owns, for the composition root (bootstrap.metadata(), used by the migrations).
TABLES = (AppUser, UserIdentity, UserSession, LoginAttempt, AccessToken)
