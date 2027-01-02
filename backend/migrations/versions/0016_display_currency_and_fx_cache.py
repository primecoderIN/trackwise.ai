"""Add locked display currency columns and shared exchange_rate_cache table (D235).

Adds `app_user.display_currency` (default 'USD'), `app_user.display_currency_locked_at` (nullable timestamp set once
on onboarding confirmation), `expense.base_currency` (default 'USD'), `budget.currency` (default 'USD'), and the
shared `exchange_rate_cache` reference table. Existing rows safely backfill to 'USD' to match historical amounts.

Revision ID: 0016
Revises: 0015
Create Date: 2027-01-02
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0016"
down_revision: str | Sequence[str] | None = "0015"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

CURRENCY_LENGTH = 3
RATE_LENGTH = 32
RATE_SOURCE_LENGTH = 32
DEFAULT_CURRENCY = "USD"


def upgrade() -> None:
    """Add display/base currency columns and the shared exchange_rate_cache table."""
    with op.batch_alter_table("app_user", schema=None) as batch_op:
        batch_op.add_column(
            sa.Column(
                "display_currency",
                sa.String(length=CURRENCY_LENGTH),
                nullable=False,
                server_default=DEFAULT_CURRENCY,
            )
        )
        batch_op.add_column(sa.Column("display_currency_locked_at", sa.DateTime(timezone=True), nullable=True))

    with op.batch_alter_table("expense", schema=None) as batch_op:
        batch_op.add_column(
            sa.Column(
                "base_currency",
                sa.String(length=CURRENCY_LENGTH),
                nullable=False,
                server_default=DEFAULT_CURRENCY,
            )
        )

    with op.batch_alter_table("budget", schema=None) as batch_op:
        batch_op.add_column(
            sa.Column("currency", sa.String(length=CURRENCY_LENGTH), nullable=False, server_default=DEFAULT_CURRENCY)
        )

    op.create_table(
        "exchange_rate_cache",
        sa.Column("from_currency", sa.String(length=CURRENCY_LENGTH), nullable=False),
        sa.Column("to_currency", sa.String(length=CURRENCY_LENGTH), nullable=False),
        sa.Column("requested_date", sa.Date(), nullable=False),
        sa.Column("rate", sa.String(length=RATE_LENGTH), nullable=False),
        sa.Column("rate_date", sa.Date(), nullable=False),
        sa.Column("source", sa.String(length=RATE_SOURCE_LENGTH), nullable=False),
        sa.Column("fetched_at", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("from_currency", "to_currency", "requested_date"),
    )


def downgrade() -> None:
    """Drop exchange_rate_cache and remove the added display/base currency columns."""
    op.drop_table("exchange_rate_cache")

    with op.batch_alter_table("budget", schema=None) as batch_op:
        batch_op.drop_column("currency")

    with op.batch_alter_table("expense", schema=None) as batch_op:
        batch_op.drop_column("base_currency")

    with op.batch_alter_table("app_user", schema=None) as batch_op:
        batch_op.drop_column("display_currency_locked_at")
        batch_op.drop_column("display_currency")
