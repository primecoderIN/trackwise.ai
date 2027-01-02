"""HTTP routes for conversations: list, read, and delete stored chat threads for the signed-in person."""

from typing import Annotated

from fastapi import APIRouter, Path, Query

from app.modules.conversations.commands.delete_conversation import DeleteConversation
from app.modules.conversations.queries.get_thread import GetThread, ThreadRead
from app.modules.conversations.queries.list_threads import (
    DEFAULT_THREADS_LIMIT,
    MAX_THREADS_LIMIT,
    ListThreads,
    ThreadSummaryRead,
)
from app.modules.conversations.values import THREAD_ID_MAX_LENGTH
from app.web.auth import CurrentUserDep
from app.web.dependencies import BusDep

router = APIRouter(tags=["conversations"])


# GET /api/v1/threads: summarize the signed-in person's stored chat conversations, most recent first.
@router.get("/threads")
def list_threads(
    principal: CurrentUserDep,
    bus: BusDep,
    limit: Annotated[int, Query(ge=1, le=MAX_THREADS_LIMIT)] = DEFAULT_THREADS_LIMIT,
) -> list[ThreadSummaryRead]:
    return bus.ask(ListThreads(owner_id=principal.user_id, limit=limit))


# DELETE /api/v1/threads: delete all stored chat conversations belonging to the signed-in person.
@router.delete("/threads", status_code=204)
def delete_all_threads(principal: CurrentUserDep, bus: BusDep) -> None:
    bus.execute(DeleteConversation(owner_id=principal.user_id, delete_all=True))


# GET /api/v1/threads/{thread_id}: read one stored conversation; 404 if absent or owned by someone else (D190).
@router.get("/threads/{thread_id}")
def get_thread(
    thread_id: Annotated[str, Path(max_length=THREAD_ID_MAX_LENGTH)], principal: CurrentUserDep, bus: BusDep
) -> ThreadRead:
    return bus.ask(GetThread(owner_id=principal.user_id, thread_id=thread_id))


# DELETE /api/v1/threads/{thread_id}: delete one stored conversation; 404 if absent or owned by someone else.
@router.delete("/threads/{thread_id}", status_code=204)
def delete_thread(
    thread_id: Annotated[str, Path(max_length=THREAD_ID_MAX_LENGTH)], principal: CurrentUserDep, bus: BusDep
) -> None:
    bus.execute(DeleteConversation(owner_id=principal.user_id, thread_id=thread_id))
