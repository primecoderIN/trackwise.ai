"""FindUserIdentity: look up the signed-in user's identity record for the active issuer. Query and handler.

A slice of the accounts module's read side. SessionGate asks it on GET /auth/user to decide whether to refresh the
user's stored profile from the identity provider without exposing the external subject outside the accounts module.
"""

from pydantic import Field
from sqlmodel import select

from app.core.cqrs import Context, Query
from app.core.i18n import Language
from app.modules.accounts.models import IdentityUserView
from app.modules.accounts.persistence.tables import AppUser, UserIdentity
from app.modules.accounts.values import MAX_ISSUER_LENGTH, UserId


class FindUserIdentity(Query[IdentityUserView | None]):
    """The user's identity for `issuer`, scoped to `owner_id`, or None if none matches."""

    owner_id: UserId
    issuer: str = Field(min_length=1, max_length=MAX_ISSUER_LENGTH)


def find_user_identity(ctx: Context, query: FindUserIdentity) -> IdentityUserView | None:
    """Return the identity and profile timestamps for `owner_id` at `issuer`."""
    statement = (
        select(UserIdentity.subject, AppUser)
        .join(AppUser, UserIdentity.user_id == AppUser.id)  # pyright: ignore[reportArgumentType]
        .where(UserIdentity.user_id == query.owner_id, UserIdentity.issuer == query.issuer)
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
