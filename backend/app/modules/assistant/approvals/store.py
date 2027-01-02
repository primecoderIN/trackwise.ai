"""The table access the approval commands share: forgetting expired cards, and storing one card.

The approvals' write side (like a domain module's repository), private to approvals/: forget_expired is used by
take_approval and store_card; store_card by request_approval and restore_approval (commands/). Like every
handler's work, it only stages changes in the bus's session; the bus commits.
"""

from datetime import datetime, timedelta

from sqlalchemy import delete
from sqlmodel import col, select

from app.core.cqrs import Context
from app.modules.assistant.approvals.models import MAX_PENDING, TTL_MINUTES
from app.modules.assistant.approvals.persistence.tables import PendingApproval
from app.modules.assistant.approvals.snapshots import ApprovalPayload


def forget_expired(ctx: Context) -> None:
    """Delete every card shown more than TTL_MINUTES ago, in any thread. Run before each read or write."""
    cutoff = ctx.clock.now() - timedelta(minutes=TTL_MINUTES)
    ctx.session.execute(delete(PendingApproval).where(col(PendingApproval.created_at) < cutoff))


def store_card(
    ctx: Context, owner_id: int, thread_id: str, approval_id: str, payload: ApprovalPayload, created_at: datetime
) -> None:
    """Save one of `owner_id`'s cards, dated `created_at`, then keep only their newest MAX_PENDING cards."""
    forget_expired(ctx)
    ctx.session.merge(
        PendingApproval(
            approval_id=approval_id,
            owner_id=owner_id,
            thread_id=thread_id,
            kind=payload.kind.value,
            payload=payload.model_dump(mode="json"),
            created_at=created_at,
        )
    )
    ctx.session.flush()
    theirs = col(PendingApproval.owner_id) == owner_id
    keep = (
        select(PendingApproval.approval_id)
        .where(theirs)
        .order_by(col(PendingApproval.created_at).desc())
        .limit(MAX_PENDING)
    )
    ctx.session.execute(delete(PendingApproval).where(theirs, col(PendingApproval.approval_id).not_in(keep)))
