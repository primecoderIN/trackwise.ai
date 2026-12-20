"""The accounts module's shared values: ids, column sizes, limits, and names shared with the web app (accounts).

Part of the module's contract layer. The tables (persistence/), slices (commands/, queries/), use cases (application/),
and HTTP adapters use these; __init__.py exports what the composition root and web contract need.
"""

import math
from datetime import timedelta
from enum import IntEnum, StrEnum

from app.core.clock import DEFAULT_TIMEZONE as DEFAULT_TIMEZONE
from app.core.clock import MAX_TIMEZONE_LENGTH as MAX_TIMEZONE_LENGTH
from app.core.i18n import DEFAULT_LANGUAGE as DEFAULT_LANGUAGE
from app.core.ids import RecordId
from app.core.ids import UserId as UserId  # core's (every module's data points at it); re-exported for accounts
from app.core.money import DEFAULT_USER_CURRENCY as DEFAULT_USER_CURRENCY
from app.core.money import SUPPORTED_CURRENCIES as SUPPORTED_CURRENCIES

MAX_LANGUAGE_LENGTH = 10
MAX_CURRENCY_LENGTH = 3
TokenId = RecordId

# How often GET /auth/user refreshes a signed-in person's profile (name, email, avatar) from the identity provider.
PROFILE_REFRESH_AFTER = timedelta(minutes=5)

# Column sizes. A key's hash is SHA-256 in hex; a handle is 128 random bits in hex. An issuer is a URL; a subject is
# up to 255 characters; an email up to 320 (RFC 5321's 64 + 1 + 255).
KEY_HASH_LENGTH = 64
HANDLE_LENGTH = 32
MAX_ISSUER_LENGTH = 255
MAX_SUBJECT_LENGTH = 255
MAX_EMAIL_LENGTH = 320
MAX_NAME_LENGTH = 200
MAX_URL_LENGTH = 2048
MAX_STATE_LENGTH = 64
MAX_VERIFIER_LENGTH = 128
MAX_USER_AGENT_LENGTH = 255

# Personal access tokens (D191): what MCP clients send as "Authorization: Bearer <token>" to act for their owner.
ACCESS_TOKEN_PREFIX = "spw_"
ACCESS_TOKEN_BYTES = 32
ACCESS_TOKEN_LENGTH = len(ACCESS_TOKEN_PREFIX) + math.ceil(ACCESS_TOKEN_BYTES * 4 / 3)
TOKEN_HINT_LENGTH = 4
MAX_ACCESS_TOKENS = 10
MAX_TOKEN_NAME_LENGTH = 50
TOKEN_TOUCH_AFTER = timedelta(hours=1)


# How long a new token works, in days: it always expires, so a forgotten one stops working by itself.
class TokenLifetime(IntEnum):
    MONTH = 30
    QUARTER = 90
    YEAR = 365


DEFAULT_TOKEN_LIFETIME = TokenLifetime.QUARTER

# Route prefix and web app paths shared via the generated contract so backend and frontend agree.
AUTH_PATH = "/auth"
SIGN_IN_PAGE = "/sign-in"
SIGN_UP_PAGE = "/sign-up"
DASHBOARD_PAGE = "/dashboard"

# Current version of trackwise.ai's Terms of Service and Privacy Policy recorded during onboarding.
CURRENT_TERMS_VERSION = "2026-11-27"
MAX_TERMS_VERSION_LENGTH = 32


# Query parameters used on the sign-in and sign-up pages (shared via generated contract).
class SignInParam(StrEnum):
    RETURN_TO = "return_to"
