"""How the composition root plugs this module in: its handlers, routes and tables. Nothing else uses it."""

from app.core.cqrs import MessageBus
from app.modules.conversations.api import router
from app.modules.conversations.commands.append_turn import AppendTurn, append_turn
from app.modules.conversations.commands.delete_conversation import DeleteConversation, delete_conversation
from app.modules.conversations.persistence.tables import TABLES
from app.modules.conversations.queries.get_history import GetHistory, get_history
from app.modules.conversations.queries.get_last_turn import GetLastTurn, get_last_turn
from app.modules.conversations.queries.get_thread import GetThread, get_thread
from app.modules.conversations.queries.list_threads import ListThreads, list_threads


def register_handlers(bus: MessageBus) -> None:
    """Register every conversations command and query handler on `bus`."""
    bus.register(AppendTurn, append_turn)
    bus.register(DeleteConversation, delete_conversation)
    bus.register(GetLastTurn, get_last_turn)
    bus.register(GetHistory, get_history)
    bus.register(GetThread, get_thread)
    bus.register(ListThreads, list_threads)


__all__ = ["TABLES", "register_handlers", "router"]
