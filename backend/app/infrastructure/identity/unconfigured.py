"""UnconfiguredIdentityProvider: the IdentityProvider port when Clerk isn't set up (infrastructure, adapter).

The composition root uses it when CLERK_PUBLISHABLE_KEY (or CLERK_ISSUER) or CLERK_SECRET_KEY is missing. Sign-in
then fails closed: every protected route answers 401, instead of the API running without sign-in.
"""

from collections.abc import Sequence

from app.core.identity import IdentityError, ProviderProfile, VerifiedSession


class UnconfiguredIdentityProvider:
    """Refuses every session check, naming which settings are missing."""

    def __init__(self, missing: Sequence[str]) -> None:
        self.issuer: str | None = None
        self.session_cookie_name: str | None = None
        self._reason = f"Sign-in isn't configured: set {', '.join(missing)} in .env"

    def verify_session_token(self, token: str) -> VerifiedSession:
        """Raises IdentityError: there's no provider configured to trust a token from."""
        raise IdentityError(self._reason)

    def fetch_user_profile(self, subject: str) -> ProviderProfile | None:
        """None: there's no provider configured to query."""
        return None
