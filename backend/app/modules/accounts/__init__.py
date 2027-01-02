"""Accounts module: the people who use trackwise.ai, session verification, preferences, and personal access tokens.

Public contract exports for other modules (`mcp`, `assistant`, composition root, and contract export scripts).
"""

from app.modules.accounts.commands.revoke_access_token import RevokeAccessToken
from app.modules.accounts.commands.update_preferences import UpdatePreferences
from app.modules.accounts.models import AccessTokenRead, CurrentUser, UserPreferencesChange
from app.modules.accounts.queries.find_users_by_email import FindUsersByEmail
from app.modules.accounts.queries.get_current_user import GetCurrentUser
from app.modules.accounts.queries.list_access_tokens import ListAccessTokens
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
    "AccessTokenRead",
    "CurrentUser",
    "FindUsersByEmail",
    "GetCurrentUser",
    "ListAccessTokens",
    "RevokeAccessToken",
    "SignInParam",
    "TokenLifetime",
    "UpdatePreferences",
    "UserId",
    "UserPreferencesChange",
]
