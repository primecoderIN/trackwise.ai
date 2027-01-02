"""RestoreApproval: put a taken approval card back unchanged if execution fails midway.

A vertical slice of the approvals: the command and its handler. The Assistant use case (application/assistant.py)
sends it when something fails after TakeApproval; module.py registers restore_approval on the bus.
"""

from app.core.cqrs import Command, Context
from app.core.ids import UserId
from app.modules.assistant.approvals.models import ApprovalId
from app.modules.assistant.approvals.snapshots import PendingCard
from app.modules.assistant.approvals.store import store_card
from app.modules.conversations import ThreadId


# Sent by Assistant.decide when something fails after the card was taken.
class RestoreApproval(Command[None]):
    owner_id: UserId
    thread_id: ThreadId
    approval_id: ApprovalId
    card: PendingCard


def restore_approval(ctx: Context, command: RestoreApproval) -> None:
    """Handler for RestoreApproval: put a taken card back with its original snapshot and creation timestamp."""
    card = command.card
    store_card(ctx, command.owner_id, command.thread_id, command.approval_id, card.payload, card.created_at)
