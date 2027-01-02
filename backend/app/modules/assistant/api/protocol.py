"""Names on the wire between this module and the web app, beyond what AG-UI itself defines.

The AG-UI adapter uses them: agui_request.py to read a run (a button click, the data version, and validated UI state),
agui_stream.py to write events (custom A2UI and UI_EFFECT events, metadata keys, chip labels, and changed data scopes).
The web app gets these exact values from generated code (`backend/scripts/export_contracts.py` -> `contracts.gen.ts`).
"""

from enum import StrEnum

from pydantic import BaseModel

from app.modules.assistant.agent.ui_models import (
    KNOWN_WORKSPACE_PATHS,
    UiAccent,
    UiContextSnapshot,
    UiDestination,
    UiDialog,
    UiEffectKind,
    UiPrivacyAction,
    UiSidebarAction,
    UiThemeMode,
)


# The names this app gives AG-UI's CUSTOM events (a CUSTOM event is a name plus any JSON value).
class CustomEventName(StrEnum):
    A2UI = "a2ui"
    UI_EFFECT = "ui_effect"


# Keys in an AG-UI event's `metadata` (the slot every event has for extra data).
class MetadataKey(StrEnum):
    OK = "ok"
    LABELS = "labels"
    SOURCE = "source"
    DETAIL = "detail"


# Frontend TanStack Query scopes invalidated when assistant tools mutate server state.
class DataScopeName(StrEnum):
    EXPENSES = "expenses"
    BUDGETS = "budgets"
    SPLITS = "splits"
    ACCESS_TOKENS = "accessTokens"
    ACCOUNT = "account"


FORWARDED_A2UI_ACTION = "a2uiAction"
RECEIPT_PROVIDER = "spendwise-receipts"
STATE_DATA_VERSION = "dataVersion"
STATE_CHANGED_SCOPES = "changedScopes"
STATE_UI_CONTEXT = "ui"


# Sent in TOOL_CALL_START's metadata (`MetadataKey.LABELS`) in the request's language.
class ToolLabels(BaseModel):
    running: str
    done: str
    failed: str


__all__ = [
    "FORWARDED_A2UI_ACTION",
    "KNOWN_WORKSPACE_PATHS",
    "RECEIPT_PROVIDER",
    "STATE_CHANGED_SCOPES",
    "STATE_DATA_VERSION",
    "STATE_UI_CONTEXT",
    "CustomEventName",
    "DataScopeName",
    "MetadataKey",
    "ToolLabels",
    "UiAccent",
    "UiContextSnapshot",
    "UiDestination",
    "UiDialog",
    "UiEffectKind",
    "UiPrivacyAction",
    "UiSidebarAction",
    "UiThemeMode",
]
