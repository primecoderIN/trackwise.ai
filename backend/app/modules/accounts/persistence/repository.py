"""The accounts module's write side: table access the commands share (accounts, persistence).

Private to accounts: the commands in commands/ call these. Like every handler's work, they only stage changes in the
bus's session; the bus commits. Times come from the bus's clock (`now`), never the system's.
"""

from sqlalchemy.exc import IntegrityError
from sqlmodel import select

from app.core.clock import as_utc
from app.core.cqrs import Context
from app.modules.accounts.domain.rules import Profile
from app.modules.accounts.persistence.tables import AppUser, UserIdentity

utc = as_utc


def find_user_id(ctx: Context, issuer: str, subject: str) -> int | None:
    """The user who signs in as `subject` at `issuer`, if they've signed in before."""
    statement = select(UserIdentity.user_id).where(UserIdentity.issuer == issuer, UserIdentity.subject == subject)
    return ctx.session.exec(statement).first()


def add_user(ctx: Context, profile: Profile, issuer: str, subject: str) -> int:
    """A new user, and the identity they signed in with. Returns the user's id.

    Uses a savepoint so two concurrent first-time requests for the same (issuer, subject) resolve to the winning user.
    """
    now = ctx.clock.now()
    try:
        with ctx.session.begin_nested():
            user = AppUser(
                name=profile.name,
                email=profile.email,
                email_verified=profile.email_verified,
                avatar_url=profile.avatar_url,
                created_at=now,
                updated_at=now,
            )
            ctx.session.add(user)
            ctx.session.flush()
            assert user.id is not None
            identity = UserIdentity(
                user_id=user.id, issuer=issuer, subject=subject, email=profile.email, created_at=now
            )
            ctx.session.add(identity)
            ctx.session.flush()
            return user.id
    except IntegrityError:
        existing_id = find_user_id(ctx, issuer, subject)
        if existing_id is None:
            raise
        return existing_id


def refresh_profile(ctx: Context, user_id: int, profile: Profile) -> AppUser:
    """Update the stored profile fields for `user_id` and bump `updated_at`."""
    user = ctx.session.exec(select(AppUser).where(AppUser.id == user_id)).one()
    user.name = profile.name
    user.email = profile.email
    user.email_verified = profile.email_verified
    user.avatar_url = profile.avatar_url
    user.updated_at = ctx.clock.now()
    ctx.session.add(user)
    return user
