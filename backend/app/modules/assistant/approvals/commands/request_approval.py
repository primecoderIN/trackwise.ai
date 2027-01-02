"""RequestApproval: remember a confirmation card as it's shown, so Approve executes strictly that snapshot.

A vertical slice of the approvals: the command and its handler. The Assistant use case (application/assistant.py)
sends it while the agent shows an approval card; module.py registers request_approval on the bus.
"""

from app.core.cqrs import Command, Context
from app.core.ids import UserId
from app.modules.assistant.approvals.models import ApprovalId
from app.modules.assistant.approvals.snapshots import ApprovalPayload
from app.modules.assistant.approvals.store import store_card
from app.modules.conversations import ThreadId


# Sent by the Assistant use case while the agent shows an approval card; `approval_id` becomes the surface id.
class RequestApproval(Command[None]):
    owner_id: UserId
    thread_id: ThreadId
    approval_id: ApprovalId
    payload: ApprovalPayload


def request_approval(ctx: Context, command: RequestApproval) -> None:
    """Handler for RequestApproval: remember an approval card that is being shown now."""
    store_card(ctx, command.owner_id, command.thread_id, command.approval_id, command.payload, ctx.clock.now())
