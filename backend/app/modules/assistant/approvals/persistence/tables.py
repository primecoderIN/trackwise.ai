"""The assistant module's pending_approval table: destructive-action cards waiting for Approve or Cancel.

The approvals' persistence layer. Private to this module: only the approval commands (approvals/commands/,
through approvals/store.py) read and write it. module.py hands TABLES to the composition root, which collects
every module's tables for the migrations.
"""

from datetime import datetime
from typing import Any

from sqlalchemy import JSON, Column, DateTime
from sqlmodel import Field, SQLModel

from app.core.sql import BigInt
from app.modules.assistant.approvals.models import APPROVAL_ID_LENGTH, APPROVAL_KIND_LENGTH
from app.modules.conversations import THREAD_ID_MAX_LENGTH


# A confirmation card waiting for Approve or Cancel in the database so decisions work across workers and restarts.
class PendingApproval(SQLModel, table=True):
    __tablename__ = "pending_approval"  # pyright: ignore[reportAssignmentType]  (SQLModel declares it as declared_attr)

    # The card's surface id: what the browser sends back with the click.
    approval_id: str = Field(primary_key=True, max_length=APPROVAL_ID_LENGTH)
    # Whose card it is (core.ids.UserId; no foreign key: the users table is the accounts module's, D190).
    owner_id: int = Field(sa_column=Column(BigInt, nullable=False, index=True))
    # The conversation it belongs to: a card can only be answered in its own thread (of its owner's).
    thread_id: str = Field(index=True, max_length=THREAD_ID_MAX_LENGTH)
    # Discriminator naming which action this card approves (`ApprovalKind`).
    kind: str = Field(max_length=APPROVAL_KIND_LENGTH)
    # Typed snapshot of the target record as displayed on the card (`ApprovalPayload`).
    payload: dict[str, Any] = Field(sa_type=JSON)
    # When the card was shown; cards expire after TTL_MINUTES and trim beyond MAX_PENDING per owner.
    created_at: datetime = Field(index=True, sa_type=DateTime(timezone=True))


# This module's tables, for the composition root (module.py exports it).
TABLES = (PendingApproval,)
