"""How the composition root plugs this module in: its handlers, the session check, access tokens, routes, and tables.

The accounts module's wiring. bootstrap.py calls register_handlers() when building the bus, create_session_gate() for
the check main.py puts in front of protected routes, create_access_tokens() for MCP personal access tokens, mounts the
auth and account routers, and hands TABLES to migrations. Nothing else imports this file.
"""

from fastapi import APIRouter

from app.core.clock import Clock
from app.core.cqrs import MessageBus
from app.core.identity import IdentityProvider
from app.modules.accounts import account_api, api
from app.modules.accounts.application.access_tokens import AccessTokens
from app.modules.accounts.application.sessions import SessionGate
from app.modules.accounts.commands.complete_welcome import CompleteWelcome, complete_welcome
from app.modules.accounts.commands.create_access_token import CreateAccessToken, create_access_token
from app.modules.accounts.commands.revoke_access_token import RevokeAccessToken, revoke_access_token
from app.modules.accounts.commands.sync_identity_user import SyncIdentityUser, sync_identity_user
from app.modules.accounts.commands.touch_access_token import TouchAccessToken, touch_access_token
from app.modules.accounts.commands.update_preferences import UpdatePreferences, update_preferences
from app.modules.accounts.persistence.tables import TABLES
from app.modules.accounts.queries.find_identity_user import FindIdentityUser, find_identity_user
from app.modules.accounts.queries.find_token_owner import FindTokenOwner, find_token_owner
from app.modules.accounts.queries.find_user_identity import FindUserIdentity, find_user_identity
from app.modules.accounts.queries.find_users_by_email import FindUsersByEmail, find_users_by_email
from app.modules.accounts.queries.get_current_user import GetCurrentUser, get_current_user
from app.modules.accounts.queries.list_access_tokens import ListAccessTokens, list_access_tokens


def register_handlers(bus: MessageBus) -> None:
    """Tell the bus which function handles each of this module's commands and queries."""
    bus.register(SyncIdentityUser, sync_identity_user)
    bus.register(CreateAccessToken, create_access_token)
    bus.register(RevokeAccessToken, revoke_access_token)
    bus.register(TouchAccessToken, touch_access_token)
    bus.register(CompleteWelcome, complete_welcome)
    bus.register(UpdatePreferences, update_preferences)
    bus.register(FindIdentityUser, find_identity_user)
    bus.register(FindUserIdentity, find_user_identity)
    bus.register(GetCurrentUser, get_current_user)
    bus.register(ListAccessTokens, list_access_tokens)
    bus.register(FindTokenOwner, find_token_owner)
    bus.register(FindUsersByEmail, find_users_by_email)


def create_session_gate(
    bus: MessageBus, identity: IdentityProvider, clock: Clock, *, required_role: str | None = None
) -> SessionGate:
    """The one session check: main.py puts its `authenticate` on the app for web/auth.py's require_user."""
    return SessionGate(bus=bus, identity=identity, clock=clock, required_role=required_role)


def create_access_tokens(bus: MessageBus, clock: Clock, identity: IdentityProvider | None = None) -> AccessTokens:
    """The personal access tokens (D191): the account routes make them, and MCP resolves one to its caller."""
    return AccessTokens(bus=bus, clock=clock, identity=identity)


def create_account_router(bus: MessageBus, identity: IdentityProvider, tokens: AccessTokens) -> APIRouter:
    """The signed-in person's account routes (access tokens, onboarding, preferences)."""
    if tokens.identity is None:
        object.__setattr__(tokens, "identity", identity)
    return account_api.create_account_router(bus, tokens)


def create_router(sessions: SessionGate) -> APIRouter:
    """The auth router (`GET /api/v1/auth/user`), around `SessionGate`."""
    return api.create_router(sessions)


__all__ = [
    "TABLES",
    "AccessTokens",
    "SessionGate",
    "create_access_tokens",
    "create_account_router",
    "create_router",
    "create_session_gate",
    "register_handlers",
]
