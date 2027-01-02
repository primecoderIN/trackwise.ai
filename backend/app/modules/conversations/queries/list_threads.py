"""ListThreads: summarize the signed-in person's stored chat conversations, most recently active first.

A read-only query slice of the conversations module. Groups `conversation_message` by `thread_id` for `owner_id`.
"""

from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func
from sqlmodel import col, select

from app.core.clock import UtcDateTime, as_utc
from app.core.cqrs import Context, Query
from app.core.ids import UserId
from app.modules.conversations.persistence.tables import ConversationMessage

MAX_THREADS_LIMIT = 100
DEFAULT_THREADS_LIMIT = 20


# Summary of one stored chat thread belonging to the caller.
class ThreadSummaryRead(BaseModel):
    model_config = ConfigDict(frozen=True)

    thread_id: str
    turn_count: int
    updated_at: UtcDateTime


class ListThreads(Query[list[ThreadSummaryRead]]):
    """List up to `limit` of `owner_id`'s stored conversation threads, newest activity first."""

    owner_id: UserId
    limit: int = Field(default=DEFAULT_THREADS_LIMIT, ge=1, le=MAX_THREADS_LIMIT)


def list_threads(ctx: Context, query: ListThreads) -> list[ThreadSummaryRead]:
    """Return `owner_id`'s threads ordered by latest message timestamp descending."""
    last_turn = func.max(col(ConversationMessage.turn))
    last_time = func.max(col(ConversationMessage.created_at))
    statement = (
        select(col(ConversationMessage.thread_id), last_turn, last_time)
        .where(col(ConversationMessage.owner_id) == query.owner_id)
        .group_by(col(ConversationMessage.thread_id))
        .order_by(last_time.desc())
        .limit(query.limit)
    )
    return [
        ThreadSummaryRead(thread_id=tid, turn_count=turns or 0, updated_at=as_utc(ts))
        for tid, turns, ts in ctx.session.exec(statement)
    ]
