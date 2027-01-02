"""Interactive A2UI split-expense builder form (`show_split_form`), shown when bill-splitting details are incomplete.

Presentation layer. Mirrors `forms.py` / `form_tool.py` for bill splitting: pre-fills understood fields, binds inputs
under `/split/<field>`, and submits `ActionName.SAVE_SPLIT` so the model calls `create_split_expense`.
"""

import re
from datetime import date
from functools import partial
from typing import Any

from app.core.i18n import Language, text
from app.core.llm import ToolSpec
from app.core.money import CURRENCY_PATTERN, DEFAULT_USER_CURRENCY
from app.core.months import MAX_DATE, MIN_DATE
from app.modules.assistant.a2ui.forms import FormSource
from app.modules.assistant.a2ui.models import (
    ROOT_ID,
    Action,
    ActionName,
    Button,
    Card,
    ChoiceOption,
    ChoicePicker,
    Column,
    Component,
    CreateSurface,
    CreateSurfaceMessage,
    DataBinding,
    DateTimeInput,
    EventAction,
    Text,
    TextField,
)
from app.modules.assistant.a2ui.parts import new_surface_id
from app.modules.assistant.i18n import ChatText

SHOW_SPLIT_FORM_TOOL_NAME = "show_split_form"
SPLIT_DATA_ROOT = "split"
SPLIT_FIELDS = (
    "description",
    "amount",
    "currency",
    "spent_on",
    "group_name",
    "contact_name",
    "split_method",
    "paid_by",
    "record_my_share_category",
    "note",
)
_PICKERS = ("split_method", "record_my_share_category")

SHOW_SPLIT_FORM_TOOL = ToolSpec(
    name=SHOW_SPLIT_FORM_TOOL_NAME,
    description=(
        "Show an interactive split-expense form in the web chat panel when the user wants to split a bill (or split a "
        "scanned receipt) and details like amount, group/contact, payer, or split method are missing. Pass any fields "
        "already understood to pre-fill the form."
    ),
    parameters={
        "type": "object",
        "properties": {
            "description": {"type": "string", "description": "What the shared bill was for."},
            "amount": {"type": "string", "description": "Total bill amount if known."},
            "currency": {"type": "string", "description": "3-letter ISO currency code if known."},
            "spent_on": {"type": "string", "description": "Date YYYY-MM-DD if known."},
            "group_name": {"type": "string", "description": "Split group name if known."},
            "contact_name": {"type": "string", "description": "Direct contact name(s) if not in a group."},
            "split_method": {"type": "string", "description": "'equal' or 'exact'."},
            "paid_by": {"type": "string", "description": "Who paid ('me' or member/contact name)."},
            "record_my_share_category": {
                "type": "string",
                "description": "Optional expense category name to also record the user's own share.",
            },
            "note": {"type": "string", "description": "Optional note."},
        },
    },
)


def _bind(field: str) -> DataBinding:
    """Bind a form field under `/split/<field>`."""
    return DataBinding(path=f"/{SPLIT_DATA_ROOT}/{field}")


def _clean_currency(value: Any, default_currency: str) -> str:
    code = value.strip().upper() if isinstance(value, str) else ""
    return code if re.fullmatch(CURRENCY_PATTERN, code) else default_currency


def _clean_date(value: Any, today: date) -> str:
    if isinstance(value, str):
        try:
            parsed = date.fromisoformat(value.strip())
            if MIN_DATE <= parsed <= MAX_DATE:
                return parsed.isoformat()
        except ValueError:
            pass
    return today.isoformat()


def split_form_from_call(
    arguments: dict[str, Any],
    category_names: list[str],
    today: date,
    language: Language,
    *,
    default_currency: str = DEFAULT_USER_CURRENCY,
) -> tuple[CreateSurfaceMessage, FormSource]:
    """Build a localized, pre-filled split-expense A2UI form."""
    t = partial(text, language)
    methods = [ChoiceOption(label="Equal", value="equal"), ChoiceOption(label="Exact", value="exact")]
    categories = [ChoiceOption(label=name, value=name) for name in category_names]
    inputs: list[Component] = [
        Text(id="title", text=t(ChatText.SPLIT_FORM_TITLE), variant="caption"),
        TextField(id="description", label=t(ChatText.SPLIT_FORM_DESCRIPTION), value=_bind("description")),
        TextField(id="amount", label=t(ChatText.FORM_AMOUNT), value=_bind("amount"), variant="number"),
        TextField(id="currency", label=t(ChatText.FORM_CURRENCY, currency=default_currency), value=_bind("currency")),
        DateTimeInput(id="spent_on", label=t(ChatText.FORM_DATE), value=_bind("spent_on")),
        TextField(id="group_name", label=t(ChatText.SPLIT_FORM_GROUP), value=_bind("group_name")),
        TextField(id="contact_name", label=t(ChatText.SPLIT_FORM_CONTACT), value=_bind("contact_name")),
        ChoicePicker(
            id="split_method", label=t(ChatText.SPLIT_FORM_METHOD), options=methods, value=_bind("split_method")
        ),
        TextField(id="paid_by", label=t(ChatText.SPLIT_FORM_PAID_BY), value=_bind("paid_by")),
        ChoicePicker(
            id="record_my_share_category",
            label=t(ChatText.SPLIT_FORM_RECORD_MINE),
            options=categories,
            value=_bind("record_my_share_category"),
        ),
        TextField(id="note", label=t(ChatText.FORM_NOTE), value=_bind("note")),
        Button(
            id="save",
            child="save_label",
            variant="primary",
            action=Action(event=EventAction(name=ActionName.SAVE_SPLIT, context={f: _bind(f) for f in SPLIT_FIELDS})),
        ),
        Text(id="save_label", text=t(ChatText.FORM_SAVE)),
    ]
    model: dict[str, Any] = {}
    for field in SPLIT_FIELDS:
        raw = arguments.get(field)
        if field == "currency":
            model[field] = _clean_currency(raw, default_currency)
        elif field == "spent_on":
            model[field] = _clean_date(raw, today)
        elif field == "paid_by":
            model[field] = str(raw).strip() if raw else "me"
        elif field == "split_method":
            val = str(raw).strip().lower() if raw else "equal"
            model[field] = [val if val in ("equal", "exact") else "equal"]
        elif field in _PICKERS:
            model[field] = [str(raw)] if raw else []
        else:
            model[field] = str(raw) if raw else ""

    surface = CreateSurface(
        surface_id=new_surface_id("split_form"),
        components=[
            Card(id=ROOT_ID, child="body"),
            Column(id="body", children=["title", *SPLIT_FIELDS, "save"]),
            *inputs,
        ],
        data_model={SPLIT_DATA_ROOT: model},
    )
    return CreateSurfaceMessage(create_surface=surface), FormSource.FALLBACK
