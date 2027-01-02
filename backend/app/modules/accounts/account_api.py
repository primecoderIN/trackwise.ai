"""HTTP routes for the signed-in person's own account: personal access tokens, onboarding, and preferences.

The accounts module's account REST adapter. Mounted by the composition root behind X-CSRF and session verification.
Every route acts strictly for the signed-in person (`principal.user_id`, D190). A route's docstring would become its
OpenAPI text, so notes stay in `#` comments.
"""

from fastapi import APIRouter, Request, Response

from app.core.cqrs import MessageBus
from app.modules.accounts.application.access_tokens import AccessTokens
from app.modules.accounts.commands.complete_welcome import CompleteWelcome
from app.modules.accounts.commands.revoke_access_token import RevokeAccessToken
from app.modules.accounts.commands.update_preferences import UpdatePreferences
from app.modules.accounts.models import (
    AccessTokenRead,
    CreatedAccessToken,
    CurrentUser,
    NewAccessToken,
    UserPreferencesChange,
    WelcomeAcceptance,
)
from app.modules.accounts.queries.get_current_user import GetCurrentUser
from app.modules.accounts.queries.list_access_tokens import ListAccessTokens
from app.web.auth import CurrentUserDep
from app.web.dependencies import IdPath

TAG = "account"
ACCOUNT_PATH = "/account"
# A newly minted token is returned once: never cache the response.
NO_STORE = "no-store"
CACHE_CONTROL = "Cache-Control"


def create_account_router(bus: MessageBus, tokens: AccessTokens) -> APIRouter:
    """The account routes for personal access tokens, first-run welcome acceptance, and preferences."""
    router = APIRouter(prefix=ACCOUNT_PATH, tags=[TAG])

    # GET /api/v1/account/tokens: the signed-in person's access tokens, newest first (never the tokens themselves).
    @router.get("/tokens")
    def list_tokens(principal: CurrentUserDep) -> list[AccessTokenRead]:
        return bus.ask(ListAccessTokens(owner_id=principal.user_id))

    # POST /api/v1/account/tokens: make a token for MCP clients. 201 with the token itself, the only time it's sent
    # (and never cached); 422 past the most tokens allowed.
    @router.post("/tokens", status_code=201)
    def create_token(
        body: NewAccessToken, principal: CurrentUserDep, request: Request, response: Response
    ) -> CreatedAccessToken:
        response.headers[CACHE_CONTROL] = NO_STORE
        created = tokens.create(principal.user_id, body)
        response.headers["Location"] = f"{request.url.path.rstrip('/')}/{created.id}"
        return created

    # DELETE /api/v1/account/tokens/{token_id}: revoke a token (it stops working at once). 404 if it isn't theirs.
    @router.delete("/tokens/{token_id}", status_code=204)
    def revoke_token(token_id: IdPath, principal: CurrentUserDep) -> None:
        bus.execute(RevokeAccessToken(owner_id=principal.user_id, token_id=token_id))

    # POST /api/v1/account/welcome: record that the signed-in person completed the first-run welcome flow, chose their
    # initial preferences, and accepted the current terms version.
    @router.post("/welcome", status_code=204)
    def complete_welcome(body: WelcomeAcceptance, principal: CurrentUserDep) -> None:
        bus.execute(
            CompleteWelcome(
                owner_id=principal.user_id,
                terms_version=body.terms_version,
                preferred_language=body.preferred_language,
                default_currency=body.default_currency,
                display_currency=body.display_currency,
                timezone=body.timezone,
            )
        )

    # PATCH /api/v1/account/preferences: update the signed-in person's language, default currency, or timezone.
    @router.patch("/preferences")
    def update_preferences(body: UserPreferencesChange, principal: CurrentUserDep) -> CurrentUser:
        bus.execute(UpdatePreferences(owner_id=principal.user_id, changes=body))
        return bus.ask(GetCurrentUser(user_id=principal.user_id))

    return router
