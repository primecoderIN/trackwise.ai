"""SyncIdentityUser: provision or refresh a local user for a verified `(issuer, subject)`. Command and handler.

A slice of the accounts module's write side. SessionGate sends it when an identity visits for the first time or when
its stored profile is due for a refresh from the identity provider. People are matched strictly by `(issuer, subject)`,
never by email (D187).
"""

from pydantic import Field
from sqlmodel import select

from app.core.cqrs import Command, Context
from app.modules.accounts.domain.rules import AccountDisabledError, Profile
from app.modules.accounts.persistence.repository import add_user, find_user_id, refresh_profile
from app.modules.accounts.persistence.tables import AppUser
from app.modules.accounts.values import (
    MAX_EMAIL_LENGTH,
    MAX_ISSUER_LENGTH,
    MAX_NAME_LENGTH,
    MAX_SUBJECT_LENGTH,
    MAX_URL_LENGTH,
)


class SyncIdentityUser(Command[int]):
    """Find or create the user for `(issuer, subject)` and optionally update their profile. Returns `user_id`."""

    issuer: str = Field(min_length=1, max_length=MAX_ISSUER_LENGTH)
    subject: str = Field(min_length=1, max_length=MAX_SUBJECT_LENGTH)
    name: str | None = Field(default=None, max_length=MAX_NAME_LENGTH)
    email: str | None = Field(default=None, max_length=MAX_EMAIL_LENGTH)
    email_verified: bool = False
    avatar_url: str | None = Field(default=None, max_length=MAX_URL_LENGTH)
    update_profile: bool = True


def sync_identity_user(ctx: Context, command: SyncIdentityUser) -> int:
    """Provision `(issuer, subject)` if unseen, refresh stored profile when requested, and refuse disabled accounts."""
    profile = Profile(
        name=command.name,
        email=command.email,
        email_verified=command.email_verified,
        avatar_url=command.avatar_url,
    )
    user_id = find_user_id(ctx, command.issuer, command.subject)
    if user_id is None:
        user_id = add_user(ctx, profile, command.issuer, command.subject)
        user = ctx.session.exec(select(AppUser).where(AppUser.id == user_id)).one()
    elif command.update_profile:
        user = refresh_profile(ctx, user_id, profile)
    else:
        user = ctx.session.exec(select(AppUser).where(AppUser.id == user_id)).one()
    if not user.is_active:
        raise AccountDisabledError(f"user {user_id} is switched off")
    return user_id
