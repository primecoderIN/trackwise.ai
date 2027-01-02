"""CompleteWelcome: record that the signed-in person finished the first-run welcome flow and accepted the terms.

A slice of the accounts module's write side. POST /account/welcome sends it; module.py registers the handler.
Stored on the server with the account so it follows the person across devices and never lives in browser storage (D192).
"""

from pydantic import Field
from sqlmodel import select

from app.core.clock import DEFAULT_TIMEZONE, TimeZoneName, as_utc
from app.core.cqrs import Command, Context
from app.core.errors import BusinessRuleError, NotFoundError
from app.core.i18n import DEFAULT_LANGUAGE, Language, translatable
from app.core.money import DEFAULT_USER_CURRENCY, SupportedCurrencyCode
from app.modules.accounts.i18n import AccountText
from app.modules.accounts.persistence.tables import AppUser
from app.modules.accounts.values import CURRENT_TERMS_VERSION, MAX_TERMS_VERSION_LENGTH, UserId


# Sent by POST /account/welcome for the signed-in person.
class CompleteWelcome(Command[None]):
    """Marks the person's welcome flow complete, locks `display_currency` once, and stores preferences & terms."""

    owner_id: UserId
    terms_version: str = Field(default=CURRENT_TERMS_VERSION, min_length=1, max_length=MAX_TERMS_VERSION_LENGTH)
    preferred_language: Language = DEFAULT_LANGUAGE
    default_currency: SupportedCurrencyCode = DEFAULT_USER_CURRENCY
    display_currency: SupportedCurrencyCode | None = None
    timezone: TimeZoneName = DEFAULT_TIMEZONE


def complete_welcome(ctx: Context, command: CompleteWelcome) -> None:
    """Record preferences, lock `display_currency` on first confirmation, and record terms acceptance.

    Raises BusinessRuleError if `display_currency` is already locked and a different currency is requested.
    """
    user = ctx.session.exec(select(AppUser).where(AppUser.id == command.owner_id)).first()
    if user is None:
        raise NotFoundError(f"user {command.owner_id} not found")
    now = ctx.clock.now()
    if user.display_currency_locked_at is None:
        user.display_currency = command.display_currency or command.default_currency
        user.display_currency_locked_at = now
    else:
        user.display_currency_locked_at = as_utc(user.display_currency_locked_at)
        if command.display_currency is not None and command.display_currency != user.display_currency:
            raise BusinessRuleError(translatable(AccountText.DISPLAY_CURRENCY_LOCKED, currency=user.display_currency))
    if user.welcomed_at is None:
        user.welcomed_at = now
    else:
        user.welcomed_at = as_utc(user.welcomed_at)
    user.preferred_language = command.preferred_language.value
    user.default_currency = command.default_currency
    user.timezone = command.timezone
    user.terms_version = command.terms_version
    user.terms_accepted_at = now
    user.updated_at = now
    ctx.session.add(user)
