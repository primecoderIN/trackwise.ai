"""The session check every protected request goes through: verifying a session JWT and loading its owner.

The accounts module's authentication use case (application). The composition root puts `SessionGate.authenticate` on
the app for `web/auth.py`'s `require_user`, so `web/` imports no module and knows no identity vendor. First-time
identities are provisioned automatically in `app_user` + `user_identity`; `GET /auth/user` refreshes stale profiles.
"""

import logging
from dataclasses import dataclass

from app.core.clock import Clock
from app.core.cqrs import MessageBus
from app.core.identity import (
    IdentityError,
    IdentityProvider,
    InvalidTokenError,
    Principal,
    ProviderProfile,
    VerifiedSession,
)
from app.modules.accounts.commands.sync_identity_user import SyncIdentityUser
from app.modules.accounts.domain.rules import AccountDisabledError, may_sign_in, profile_of
from app.modules.accounts.models import CurrentUser, IdentityUserView
from app.modules.accounts.persistence.repository import utc
from app.modules.accounts.queries.find_identity_user import FindIdentityUser
from app.modules.accounts.queries.find_user_identity import FindUserIdentity
from app.modules.accounts.queries.get_current_user import GetCurrentUser
from app.modules.accounts.values import PROFILE_REFRESH_AFTER

logger = logging.getLogger(__name__)


def _to_principal(user: IdentityUserView, session_id: str) -> Principal:
    """Turn a loaded `IdentityUserView` and verified session id into the request's `Principal`."""
    return Principal(
        user_id=user.user_id,
        session_id=session_id,
        preferred_language=user.preferred_language,
        default_currency=user.default_currency,
        display_currency=user.display_currency,
        timezone=user.timezone,
        display_name=user.name,
    )


@dataclass(frozen=True)
class SessionGate:
    """Verifies session JWTs through `IdentityProvider` and resolves them to local `Principal` records."""

    bus: MessageBus
    identity: IdentityProvider
    clock: Clock
    required_role: str | None = None

    def authenticate(self, token: str) -> Principal | None:
        """Verify `token` and return its active `Principal`, provisioning unseen identities on first request."""
        if not token or self.identity.issuer is None:
            return None
        try:
            verified = self.identity.verify_session_token(token)
        except InvalidTokenError as error:
            logger.debug("Rejected session token: %s", error)
            return None
        except IdentityError as error:
            logger.warning("Identity provider error during session verification: %s", error)
            return None
        if not may_sign_in(verified.roles, self.required_role):
            logger.warning("Refused session: account lacks required role")
            return None
        user = self._resolve_user(verified)
        if user is None or not user.is_active:
            return None
        return _to_principal(user, verified.session_id)

    def current_user(self, principal: Principal) -> CurrentUser:
        """Return `principal`'s profile, refreshing from the provider if empty or past PROFILE_REFRESH_AFTER."""
        issuer = self.identity.issuer
        if issuer is not None:
            found = self.bus.ask(FindUserIdentity(owner_id=principal.user_id, issuer=issuer))
            if found is not None and self._needs_profile_refresh(found):
                self._refresh_from_provider(issuer, found.subject)
        return self.bus.ask(GetCurrentUser(user_id=principal.user_id))

    def _resolve_user(self, verified: VerifiedSession) -> IdentityUserView | None:
        """Find the local user for `verified`, provisioning unseen identities or syncing changed token claims."""
        existing = self.bus.ask(FindIdentityUser(issuer=verified.issuer, subject=verified.subject))
        if existing is not None:
            if verified.profile is not None and self._token_profile_changed(existing, verified.profile):
                self._sync_profile(verified.issuer, verified.subject, verified.profile)
                return self.bus.ask(FindIdentityUser(issuer=verified.issuer, subject=verified.subject))
            return existing
        raw_profile = verified.profile or self.identity.fetch_user_profile(verified.subject)
        profile = profile_of(raw_profile)
        try:
            self.bus.execute(
                SyncIdentityUser(
                    issuer=verified.issuer,
                    subject=verified.subject,
                    name=profile.name,
                    email=profile.email,
                    email_verified=profile.email_verified,
                    avatar_url=profile.avatar_url,
                    update_profile=raw_profile is not None,
                )
            )
        except AccountDisabledError:
            return None
        return self.bus.ask(FindIdentityUser(issuer=verified.issuer, subject=verified.subject))

    def _token_profile_changed(self, existing: IdentityUserView, raw_profile: ProviderProfile) -> bool:
        """Whether a token's verified profile claims differ from the stored user row."""
        incoming = profile_of(raw_profile)
        return (
            incoming.name != existing.name
            or incoming.email != existing.email
            or incoming.email_verified != existing.email_verified
            or incoming.avatar_url != existing.avatar_url
        )

    def _needs_profile_refresh(self, user: IdentityUserView) -> bool:
        """Refresh when stored display fields are still blank or older than PROFILE_REFRESH_AFTER."""
        if user.name is None and user.email is None:
            return True
        return self.clock.now() - utc(user.updated_at) >= PROFILE_REFRESH_AFTER

    def _refresh_from_provider(self, issuer: str, subject: str) -> None:
        """Fetch latest profile from the provider and update the local row if the provider returned data."""
        raw_profile = self.identity.fetch_user_profile(subject)
        if raw_profile is None:
            return
        self._sync_profile(issuer, subject, raw_profile)

    def _sync_profile(self, issuer: str, subject: str, raw_profile: ProviderProfile) -> None:
        """Persist sanitized provider profile fields for an existing identity, skipping disabled accounts."""
        profile = profile_of(raw_profile)
        try:
            self.bus.execute(
                SyncIdentityUser(
                    issuer=issuer,
                    subject=subject,
                    name=profile.name,
                    email=profile.email,
                    email_verified=profile.email_verified,
                    avatar_url=profile.avatar_url,
                    update_profile=True,
                )
            )
        except AccountDisabledError:
            logger.warning("Skipped profile refresh for disabled account")
