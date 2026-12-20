"""Identity provider adapters: Clerk session verification and the fail-closed unconfigured adapter (infrastructure).

Only the composition root (bootstrap.py) builds them from CLERK_* settings and hands them to the accounts module
behind the IdentityProvider port (core/identity.py).
"""

from app.infrastructure.identity.clerk import ClerkIdentityProvider
from app.infrastructure.identity.clerk_keys import parse_publishable_key
from app.infrastructure.identity.unconfigured import UnconfiguredIdentityProvider

__all__ = ["ClerkIdentityProvider", "UnconfiguredIdentityProvider", "parse_publishable_key"]
