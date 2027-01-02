"""The expenses module's table: `expense`.

Private to this module: only its handlers (the command slices through repository.py, and the query slices) read
or write it. Other modules ask through the contract (the package's __init__.py), and the composition root hands
TABLES to the migrations. The table itself is created and changed by Alembic migrations, never by the app.
"""

from datetime import date, datetime

from sqlalchemy import DateTime, Index
from sqlmodel import Field, SQLModel

from app.core.money import DEFAULT_CURRENCY
from app.core.sql import BigInt
from app.modules.expenses.values import MAX_MERCHANT_LENGTH, MAX_NOTE_LENGTH

# Column lengths. An ISO 4217 currency code is three letters; the longest payment method today
# ("netbanking") is 10 characters.
CURRENCY_LENGTH = 3
PAYMENT_METHOD_LENGTH = 20
# A rate written out exactly: up to 12 digits each side of the point, with room to spare.
RATE_LENGTH = 32
RATE_SOURCE_LENGTH = 32
# Every read is one person's expenses, most often by date ("this month"), so one index serves both: the owner, then
# the day. Migration 0007 adds it (it replaces the index on spent_on alone).
OWNER_DAY_INDEX = "ix_expense_owner_id_spent_on"


# A SQLModel table class: its docstring stays as it is; notes go in comments.
class Expense(SQLModel, table=True):
    """The expenses table. Private to this module: other modules never import it."""

    __table_args__ = (Index(OWNER_DAY_INDEX, "owner_id", "spent_on"),)

    # None until the row is inserted; the database assigns it (see repository.add's flush).
    id: int | None = Field(default=None, primary_key=True, sa_type=BigInt)
    # Whose expense it is: SpendWise's user id (core.ids.UserId), a plain id with no foreign key, since the users
    # table belongs to the accounts module. Every read and change filters on it (D190).
    owner_id: int = Field(sa_type=BigInt)
    # Whole minor units, never a float: $24.50 is stored as 2450.
    amount_minor: int = Field(sa_type=BigInt)
    currency: str = Field(default=DEFAULT_CURRENCY, max_length=CURRENCY_LENGTH)
    # Just the id, with no database foreign key: the categories table belongs to another
    # module, so the link is checked through that module's queries, not by the database.
    category_id: int = Field(index=True, sa_type=BigInt)
    merchant: str = Field(max_length=MAX_MERCHANT_LENGTH)
    note: str | None = Field(default=None, max_length=MAX_NOTE_LENGTH)
    # Indexed with the owner (OWNER_DAY_INDEX): "my expenses this month" is the most common query.
    spent_on: date
    # A PaymentMethod value ("card"), stored as plain text; the contract's enum checks it on the way in.
    payment_method: str = Field(max_length=PAYMENT_METHOD_LENGTH)
    # Always UTC, stored with its time zone; converting to the user's time zone is the frontend's job.
    # create_expense sets it from the app's injected clock. No default on purpose: a row made without it
    # fails at the INSERT (the column is NOT NULL) instead of quietly getting the server's own time.
    created_at: datetime = Field(sa_type=DateTime(timezone=True))
    # Raised by one on every change (optimistic concurrency): see DeleteExpense.expected_version.
    version: int = Field(default=1)
    # The same amount in the owner's locked display currency (D204, D235): whole minor units, the currency code,
    # the rate it was converted at (exact text; "1" when currency matches) and the rate's date.
    base_amount_minor: int | None = Field(default=None, sa_type=BigInt)
    base_currency: str = Field(default=DEFAULT_CURRENCY, max_length=CURRENCY_LENGTH)
    exchange_rate: str | None = Field(default=None, max_length=RATE_LENGTH)
    rate_date: date | None = None


# Shared reference cache for FX rates (no owner_id, like categories): past dates are immutable; today has a TTL.
class ExchangeRateCache(SQLModel, table=True):
    """Cached exchange rate returned by the currency agent for (from_currency, to_currency, requested_date)."""

    __tablename__ = "exchange_rate_cache"  # pyright: ignore[reportAssignmentType]  (SQLModel declares it as declared_attr)

    from_currency: str = Field(primary_key=True, max_length=CURRENCY_LENGTH)
    to_currency: str = Field(primary_key=True, max_length=CURRENCY_LENGTH)
    requested_date: date = Field(primary_key=True)
    rate: str = Field(max_length=RATE_LENGTH)
    rate_date: date
    source: str = Field(default="", max_length=RATE_SOURCE_LENGTH)
    fetched_at: datetime = Field(sa_type=DateTime(timezone=True))


# Every table this module owns, for the composition root (bootstrap.metadata(), used by the migrations).
TABLES = (Expense, ExchangeRateCache)
