"""The accounts module's business rules: what is kept from an external profile, and who may sign in (domain).

The provider's profile fields are checked as outside data: a name is cut to size, an email that doesn't fit is dropped
rather than truncated, and a picture is kept only as an http(s) URL, because the web app renders it in an <img>.
"""

from dataclasses import dataclass
from urllib.parse import urlsplit

from app.core.errors import BusinessRuleError
from app.core.identity import ProviderProfile
from app.modules.accounts.values import MAX_EMAIL_LENGTH, MAX_NAME_LENGTH, MAX_URL_LENGTH

# Only allow http(s) URLs for avatars: never javascript:, data:, or file:.
PICTURE_SCHEMES = ("https", "http")


class AccountDisabledError(BusinessRuleError):
    """The person signed in at the provider, but their trackwise.ai account is switched off (app_user.is_active)."""


@dataclass(frozen=True)
class Profile:
    """What trackwise.ai keeps of a person's profile: their name, email (and whether verified), and picture."""

    name: str | None = None
    email: str | None = None
    email_verified: bool = False
    avatar_url: str | None = None


def _picture(url: str | None) -> str | None:
    """`url` if it's an http(s) URL with a host that fits the column, else None."""
    if url is None or len(url) > MAX_URL_LENGTH:
        return None
    parts = urlsplit(url)
    return url if parts.scheme in PICTURE_SCHEMES and parts.netloc else None


def profile_of(raw: ProviderProfile | None) -> Profile:
    """Sanitize a provider profile to fit database columns and URL safety rules."""
    if raw is None:
        return Profile()
    name = raw.name.strip()[:MAX_NAME_LENGTH] if raw.name else None
    email = raw.email.strip() if raw.email else None
    valid_email = email if email and len(email) <= MAX_EMAIL_LENGTH else None
    return Profile(
        name=name or None,
        email=valid_email,
        email_verified=raw.email_verified and valid_email is not None,
        avatar_url=_picture(raw.picture),
    )


def may_sign_in(roles: frozenset[str], required_role: str | None) -> bool:
    """Whether someone with `roles` may use the app: anyone if no required role is configured."""
    return required_role is None or required_role in roles
