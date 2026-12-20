"""The accounts module's texts for people, in English: the keys (AccountText) and the source every other language
translates (hi.py). Part of the accounts module (i18n/); the catalog is registered by __init__.py."""

from enum import StrEnum

from app.core.i18n import TextValue


class AccountText(StrEnum):
    """The accounts module's texts, by key."""

    TOKEN_NOT_FOUND = "errors.tokenNotFound"
    TOO_MANY_TOKENS = "errors.tooManyTokens"


EN: dict[AccountText, TextValue] = {
    # Also another person's token: it isn't theirs to see, so it's "not found" (D190).
    AccountText.TOKEN_NOT_FOUND: "Access token {token_id} not found",
    # {max} is MAX_ACCESS_TOKENS.
    AccountText.TOO_MANY_TOKENS: "You can have at most {max} access tokens. Revoke one you no longer use first.",
}
