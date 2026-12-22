"""Identity provider adapters: Firebase Auth JWT verification and the fail-closed unconfigured adapter (infrastructure).

Only the composition root (bootstrap.py) builds them from FIREBASE_* settings and hands them to the accounts module
behind the IdentityProvider port (core/identity.py).
"""

from app.infrastructure.identity.firebase import FirebaseIdentityProvider
from app.infrastructure.identity.firebase_keys import firebase_issuer_for
from app.infrastructure.identity.unconfigured import UnconfiguredIdentityProvider

__all__ = ["FirebaseIdentityProvider", "UnconfiguredIdentityProvider", "firebase_issuer_for"]
