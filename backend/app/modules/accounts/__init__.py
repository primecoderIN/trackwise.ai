"""Accounts module: the people who use trackwise.ai, session verification, preferences, and personal access tokens.

This file is the module's public interface. Other code imports ONLY the contract names below, from
`app.modules.accounts`. The tables, handlers, use cases, and routers stay private; the composition root
(bootstrap.py) plugs those in through module.py. The identity provider sits behind the `IdentityProvider` port
(core/identity.py), so nothing in this module knows which vendor signs people in.
"""

from app.modules.accounts.models import CurrentUser
from app.modules.accounts.queries.find_users_by_email import FindUsersByEmail
from app.modules.accounts.values import (
    CURRENT_TERMS_VERSION,
    DASHBOARD_PAGE,
    DEFAULT_TOKEN_LIFETIME,
    MAX_ACCESS_TOKENS,
    MAX_TOKEN_NAME_LENGTH,
    SIGN_IN_PAGE,
    SIGN_UP_PAGE,
    SignInParam,
    TokenLifetime,
    UserId,
)

__all__ = [
    "CURRENT_TERMS_VERSION",
    "DASHBOARD_PAGE",
    "DEFAULT_TOKEN_LIFETIME",
    "MAX_ACCESS_TOKENS",
    "MAX_TOKEN_NAME_LENGTH",
    "SIGN_IN_PAGE",
    "SIGN_UP_PAGE",
    "CurrentUser",
    "FindUsersByEmail",
    "SignInParam",
    "TokenLifetime",
    "UserId",
]
