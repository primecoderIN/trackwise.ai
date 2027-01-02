"""Generalize pending_approval with discriminated kind and payload columns.

Replaces the single-purpose `pending_approval.expense` JSON column with `kind` (VARCHAR 48) and `payload` (JSON),
backfilling existing pending delete cards as `kind = 'delete_expense'`. Downgrade removes non-expense pending cards
and restores the `expense` JSON column.

Revision ID: 0015
Revises: 0014
Create Date: 2027-01-02
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0015"
down_revision: str | Sequence[str] | None = "0014"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

APPROVAL_KIND_LENGTH = 48
DELETE_EXPENSE_KIND = "delete_expense"


def upgrade() -> None:
    """Replace pending_approval.expense with discriminated kind and payload columns."""
    with op.batch_alter_table("pending_approval", schema=None) as batch_op:
        batch_op.add_column(sa.Column("kind", sa.String(length=APPROVAL_KIND_LENGTH), nullable=True))
        batch_op.add_column(sa.Column("payload", sa.JSON(), nullable=True))

    op.execute(
        sa.text("UPDATE pending_approval SET kind = :kind, payload = expense").bindparams(kind=DELETE_EXPENSE_KIND)
    )

    with op.batch_alter_table("pending_approval", schema=None) as batch_op:
        batch_op.alter_column("kind", existing_type=sa.String(length=APPROVAL_KIND_LENGTH), nullable=False)
        batch_op.alter_column("payload", existing_type=sa.JSON(), nullable=False)
        batch_op.drop_column("expense")


def downgrade() -> None:
    """Restore pending_approval.expense from delete_expense payload rows."""
    op.execute(sa.text("DELETE FROM pending_approval WHERE kind != :kind").bindparams(kind=DELETE_EXPENSE_KIND))

    with op.batch_alter_table("pending_approval", schema=None) as batch_op:
        batch_op.add_column(sa.Column("expense", sa.JSON(), nullable=True))

    op.execute(sa.text("UPDATE pending_approval SET expense = payload"))

    with op.batch_alter_table("pending_approval", schema=None) as batch_op:
        batch_op.alter_column("expense", existing_type=sa.JSON(), nullable=False)
        batch_op.drop_column("payload")
        batch_op.drop_column("kind")
