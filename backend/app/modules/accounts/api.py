"""HTTP route for the signed-in identity check (`GET /api/v1/auth/user`).

The accounts module's auth REST adapter. Mounted under `/api/v1` behind `require_csrf` and `require_user`: returns
the signed-in person's profile, preferences, and onboarding state (refreshing stale profile fields from the identity
provider), or 401 when nobody is signed in.
"""

from fastapi import APIRouter

from app.modules.accounts.application.sessions import SessionGate
from app.modules.accounts.models import CurrentUser
from app.modules.accounts.values import AUTH_PATH
from app.web.auth import CurrentUserDep

TAG = "auth"


def create_router(sessions: SessionGate) -> APIRouter:
    """The auth router around `SessionGate`. Plain `def` route so FastAPI runs DB/HTTP work in a worker thread."""
    router = APIRouter(prefix=AUTH_PATH, tags=[TAG])

    # GET /api/v1/auth/user: who is signed in, their profile, preferences, and onboarding status. 401 when signed out.
    @router.get("/user")
    def current_user(principal: CurrentUserDep) -> CurrentUser:
        return sessions.current_user(principal)

    return router
