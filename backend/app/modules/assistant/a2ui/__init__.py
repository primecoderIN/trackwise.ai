"""A2UI inside the assistant module: the allowed component catalog, message models, cards and forms."""

from app.modules.assistant.a2ui.account_cards import register_account_cards
from app.modules.assistant.a2ui.cards import approval_card, card_for, register_card
from app.modules.assistant.a2ui.form_tool import FIELDS, SHOW_FORM_TOOL, SHOW_FORM_TOOL_NAME, form_instructions
from app.modules.assistant.a2ui.forms import FormSource, describe_action, expense_form, expense_form_from_call
from app.modules.assistant.a2ui.models import (
    MAX_USER_MESSAGE_LENGTH,
    ActionMessage,
    ActionName,
    Catalog,
    ClientFunction,
    CreateSurfaceMessage,
    UserAction,
)
from app.modules.assistant.a2ui.parts import expense_ref
from app.modules.assistant.a2ui.split_cards import register_split_cards
from app.modules.assistant.a2ui.split_form import (
    SHOW_SPLIT_FORM_TOOL,
    SHOW_SPLIT_FORM_TOOL_NAME,
    split_form_from_call,
)
from app.modules.assistant.a2ui.trend_card import register_trend_cards

register_account_cards()
register_trend_cards()
register_split_cards()

__all__ = [
    "FIELDS",
    "MAX_USER_MESSAGE_LENGTH",
    "SHOW_FORM_TOOL",
    "SHOW_FORM_TOOL_NAME",
    "SHOW_SPLIT_FORM_TOOL",
    "SHOW_SPLIT_FORM_TOOL_NAME",
    "ActionMessage",
    "ActionName",
    "Catalog",
    "ClientFunction",
    "CreateSurfaceMessage",
    "FormSource",
    "UserAction",
    "approval_card",
    "card_for",
    "describe_action",
    "expense_form",
    "expense_form_from_call",
    "expense_ref",
    "form_instructions",
    "register_card",
    "split_form_from_call",
]
