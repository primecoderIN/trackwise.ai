"""TakeApproval: read an approval card's record and forget it in one step, so each card decides once.

A vertical slice of the approvals: the command and its handler. The Assistant use case (application/assistant.py)
sends it when Approve or Cancel arrives; module.py registers take_approval on the bus.
"""

from sqlmodel import col, select

from app.core.cqrs import Command, Context
from app.core.ids import UserId
from app.modules.assistant.approvals.models import ApprovalId
from app.modules.assistant.approvals.persistence.tables import PendingApproval
from app.modules.assistant.approvals.snapshots import PendingCard, parse_approval_payload
from app.modules.assistant.approvals.store import forget_expired
from app.modules.conversations import ThreadId


# Sent by Assistant.decide when Approve or Cancel arrives; reading and removing the card happen atomically.
class TakeApproval(Command[PendingCard | None]):
    owner_id: UserId
    thread_id: ThreadId
    approval_id: ApprovalId


def take_approval(ctx: Context, command: TakeApproval) -> PendingCard | None:
    """Handler for TakeApproval: return the card's record and delete it in the same transaction."""
    forget_expired(ctx)
    pending = ctx.session.exec(
        select(PendingApproval).where(
            col(PendingApproval.approval_id) == command.approval_id,
            col(PendingApproval.owner_id) == command.owner_id,
            col(PendingApproval.thread_id) == command.thread_id,
        )
    ).first()
    if pending is None:
        return None
    ctx.session.delete(pending)
    return PendingCard(
        payload=parse_approval_payload(pending.kind, pending.payload),
        created_at=pending.created_at,
    )
