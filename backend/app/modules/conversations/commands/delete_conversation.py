"""DeleteConversation: permanently delete one stored thread or all stored threads of the signed-in owner.

A write-side command slice of the conversations module. Strictly scoped by `owner_id` (D190).
"""

from sqlalchemy import delete
from sqlmodel import col

from app.core.cqrs import Command, Context
from app.core.errors import BusinessRuleError, NotFoundError
from app.core.i18n import translatable
from app.core.ids import UserId
from app.core.sql import rows_affected
from app.modules.conversations.i18n import ConversationText
from app.modules.conversations.persistence.tables import ConversationMessage
from app.modules.conversations.values import ThreadId


class DeleteConversation(Command[int]):
    """Delete one stored thread (`thread_id`) or every thread (`delete_all=True`) belonging to `owner_id`."""

    owner_id: UserId
    thread_id: ThreadId | None = None
    delete_all: bool = False


def delete_conversation(ctx: Context, command: DeleteConversation) -> int:
    """Delete matching `ConversationMessage` rows for `owner_id`, returning the number of deleted rows."""
    if command.delete_all:
        stmt = delete(ConversationMessage).where(col(ConversationMessage.owner_id) == command.owner_id)
        return rows_affected(ctx.session, stmt)
    if not command.thread_id:
        raise BusinessRuleError("thread_id is required unless delete_all is true")
    stmt = delete(ConversationMessage).where(
        col(ConversationMessage.owner_id) == command.owner_id,
        col(ConversationMessage.thread_id) == command.thread_id,
    )
    deleted = rows_affected(ctx.session, stmt)
    if deleted == 0:
        raise NotFoundError(translatable(ConversationText.THREAD_NOT_FOUND, thread_id=command.thread_id))
    return deleted
