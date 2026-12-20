"""Random personal access tokens and SHA-256 hashing (accounts module, domain).

Personal access tokens come from the operating system's secure random source (`secrets`) and are stored only as their
SHA-256 hash so neither the database nor a log can expose a working token.
"""

import hashlib
import secrets

from app.modules.accounts.values import ACCESS_TOKEN_BYTES, ACCESS_TOKEN_PREFIX


def new_access_token() -> str:
    """A new personal access token: the recognisable prefix and 256 random bits (D191). Shown to its owner once."""
    return ACCESS_TOKEN_PREFIX + secrets.token_urlsafe(ACCESS_TOKEN_BYTES)


def hash_key(key: str) -> str:
    """How a token is stored and looked up: its SHA-256 in hex."""
    return hashlib.sha256(key.encode()).hexdigest()
