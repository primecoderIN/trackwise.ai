"""Who a request comes from, and whether the app itself sent it: session JWT extraction and X-CSRF (web layer).

The web app sends the active provider's session JWT in `Authorization: Bearer <jwt>`, and the browser may also send
the provider's configured same-origin session cookie automatically through the Next.js rewrite. main.create_app
protects every module's routes with `require_csrf` and `require_user`; the verification itself lives in the accounts
module (`SessionGate.authenticate`), placed on `app.state.authenticate` so this layer imports no module and knows no
specific identity vendor.
"""

from collections.abc import Callable
from typing import Annotated

from fastapi import Depends, Request

from app.core.errors import AuthenticationError, ForbiddenError
from app.core.i18n import translatable
from app.core.identity import Principal
from app.web.i18n import WebText

# Every API call from the web app carries this header (D186, D228). Another site can't add a custom header without a
# CORS preflight, which the API refuses, so the header proves the app's own page sent the request.
CSRF_HEADER = "X-CSRF"
CSRF_VALUE = "1"
# Fetch Metadata header sent by browsers: accept only same-origin calls or direct navigations when present.
FETCH_SITE_HEADER = "Sec-Fetch-Site"
OWN_SITES = frozenset({"same-origin", "none"})

AUTHORIZATION_HEADER = "Authorization"
BEARER_SCHEME = "bearer"

# Turns a raw session JWT into the person it stands for, or None (the accounts module's SessionGate).
Authenticator = Callable[[str], Principal | None]


def read_session_token(request: Request) -> str | None:
    """Extract the session JWT from `Authorization: Bearer <token>`, else the provider's session cookie if configured."""
    header = request.headers.get(AUTHORIZATION_HEADER)
    if header:
        scheme, _, value = header.partition(" ")
        token = value.strip()
        if scheme.lower() == BEARER_SCHEME and token:
            return token
    cookie_name: str | None = getattr(request.app.state, "session_cookie_name", None)
    if not cookie_name:
        return None
    cookie = request.cookies.get(cookie_name)
    return cookie.strip() if cookie and cookie.strip() else None


def optional_user(request: Request) -> Principal | None:
    """The person the request's session JWT stands for; None without a valid active session."""
    token = read_session_token(request)
    if not token:
        return None
    authenticate: Authenticator = request.app.state.authenticate
    return authenticate(token)


def require_user(request: Request) -> Principal:
    """The person the request comes from. Raises AuthenticationError (401) without a valid session."""
    principal = optional_user(request)
    if principal is None:
        raise AuthenticationError(translatable(WebText.SIGN_IN_REQUIRED))
    return principal


def require_csrf(request: Request) -> None:
    """Refuse a request the app's own pages didn't send: missing X-CSRF header, or cross-site Fetch Metadata."""
    site = request.headers.get(FETCH_SITE_HEADER)
    if request.headers.get(CSRF_HEADER) != CSRF_VALUE or (site is not None and site not in OWN_SITES):
        raise ForbiddenError(translatable(WebText.NOT_FROM_APP))


# Annotated dependency so a route parameter only needs `principal: CurrentUserDep`.
CurrentUserDep = Annotated[Principal, Depends(require_user)]
