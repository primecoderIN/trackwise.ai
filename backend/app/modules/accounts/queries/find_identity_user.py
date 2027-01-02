"""FindIdentityUser: look up a local user by their external identity (issuer, subject). Query and handler.

A slice of the accounts module's read side. SessionGate asks it on every authenticated request to turn a verified
session JWT's `(issuer, subject)` into a `Principal`.
"""

from pydantic import Field
from sqlmodel import select

from app.core.cqrs import Context, Query
from app.core.i18n import Language
from app.modules.accounts.models import IdentityUserView
from app.modules.accounts.persistence.tables import AppUser, UserIdentity
from app.modules.accounts.values import MAX_ISSUER_LENGTH, MAX_SUBJECT_LENGTH


class FindIdentityUser(Query[IdentityUserView | None]):
    """The local account linked to `(issuer, subject)`, or None if this identity hasn't visited before."""

    issuer: str = Field(min_length=1, max_length=MAX_ISSUER_LENGTH)
    subject: str = Field(min_length=1, max_length=MAX_SUBJECT_LENGTH)


def find_identity_user(ctx: Context, query: FindIdentityUser) -> IdentityUserView | None:
    """Return the user linked to `(issuer, subject)`, or None if unseen."""
    statement = (
        select(UserIdentity.subject, AppUser)
        .join(AppUser, UserIdentity.user_id == AppUser.id)  # pyright: ignore[reportArgumentType]
        .where(UserIdentity.issuer == query.issuer, UserIdentity.subject == query.subject)
    )
    row = ctx.session.exec(statement).first()
    if row is None:
        return None
    subject, user = row
    assert user.id is not None
    return IdentityUserView(
        user_id=user.id,
        subject=subject,
        is_active=user.is_active,
        name=user.name,
        email=user.email,
        email_verified=user.email_verified,
        avatar_url=user.avatar_url,
        preferred_language=Language(user.preferred_language),
        default_currency=user.default_currency,
        display_currency=user.display_currency,
        timezone=user.timezone,
        updated_at=user.updated_at,
    )
