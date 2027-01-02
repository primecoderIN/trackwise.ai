"""Shared browser UI context and UI effect enums used by WebPanel tools and the AG-UI protocol adapter.

Lives in `agent/` (below `application/` and `api/`) so `WebPanel`, `Assistant`, `agui_request`, `agui_stream`, and
`export_contracts.py` share one source of truth without violating one-way layer imports.
"""

from enum import StrEnum
from typing import Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import BaseModel, ConfigDict, field_validator


# Browser-side UI effect kinds emitted over `CustomEventName.UI_EFFECT` on the web panel.
class UiEffectKind(StrEnum):
    SET_APPEARANCE = "set_appearance"
    SET_LANGUAGE = "set_language"
    NAVIGATE = "navigate"
    SIDEBAR = "sidebar"
    OPEN_DIALOG = "open_dialog"
    SHOW_INVITE_LINK = "show_invite_link"
    START_NEW_CHAT = "start_new_chat"


# Supported theme modes (`toggle` flips the active resolved light/dark scheme).
class UiThemeMode(StrEnum):
    LIGHT = "light"
    DARK = "dark"
    SYSTEM = "system"
    TOGGLE = "toggle"


# Supported brand accent palettes matching `web/src/shared/theme/theme-constants.ts`.
class UiAccent(StrEnum):
    TEAL = "teal"
    BLUE = "blue"
    INDIGO = "indigo"
    EMERALD = "emerald"
    ROSE = "rose"
    AMBER = "amber"


# Privacy Mode actions for masking or revealing sensitive financial amounts.
class UiPrivacyAction(StrEnum):
    HIDE = "hide"
    SHOW = "show"
    TOGGLE = "toggle"


# Desktop/mobile workspace sidebar actions.
class UiSidebarAction(StrEnum):
    COLLAPSE = "collapse"
    EXPAND = "expand"
    TOGGLE = "toggle"


# Allow-listed workspace navigation destinations (zero arbitrary URLs).
class UiDestination(StrEnum):
    DASHBOARD = "dashboard"
    EXPENSES = "expenses"
    EXPENSES_NEW = "expenses_new"
    BUDGETS = "budgets"
    SPLITS = "splits"
    CATEGORIES = "categories"
    REPORTS = "reports"
    SETTINGS_PROFILE = "settings_profile"
    SETTINGS_PREFERENCES = "settings_preferences"
    SETTINGS_SECURITY = "settings_security"
    SETTINGS_DEVELOPER = "settings_developer"


# Allow-listed workspace modals/dialogs that the web assistant can open safely.
class UiDialog(StrEnum):
    COMMAND_PALETTE = "command_palette"
    ACCOUNT_SECURITY = "account_security"
    CREATE_TOKEN = "create_token"
    JOIN_SPLIT_INVITE = "join_split_invite"
    INSTALL_PWA = "install_pwa"
    SIGN_OUT_CONFIRM = "sign_out_confirm"


KNOWN_WORKSPACE_PATHS = frozenset(
    ("/dashboard", "/expenses", "/budgets", "/splits", "/categories", "/reports", "/settings")
)


# Validated snapshot of the browser's live UI state sent in `RunAgentInput.state.ui`.
class UiContextSnapshot(BaseModel):
    model_config = ConfigDict(frozen=True, extra="ignore")

    theme: Literal["light", "dark", "system"] | None = None
    resolved_theme: Literal["light", "dark"] | None = None
    accent: UiAccent | None = None
    privacy_hidden: bool | None = None
    current_page: str | None = None
    browser_timezone: str | None = None

    @field_validator("current_page", mode="before")
    @classmethod
    def _clean_page(cls, value: object) -> str | None:
        if not isinstance(value, str):
            return None
        base = value.split("?", 1)[0].rstrip("/") or "/"
        return base if base in KNOWN_WORKSPACE_PATHS else None

    @field_validator("browser_timezone", mode="before")
    @classmethod
    def _clean_tz(cls, value: object) -> str | None:
        if not isinstance(value, str) or not (1 <= len(value) <= 64):
            return None
        try:
            ZoneInfo(value)
        except ZoneInfoNotFoundError:
            return None
        return value

    def prompt_line(self) -> str | None:
        """Render a concise English summary line of known browser UI settings for the model's instruction."""
        parts: list[str] = []
        if self.current_page:
            parts.append(f"current_page={self.current_page}")
        if self.theme:
            resolved = f" (active={self.resolved_theme})" if self.resolved_theme else ""
            parts.append(f"theme={self.theme}{resolved}")
        if self.accent:
            parts.append(f"accent={self.accent}")
        if self.privacy_hidden is not None:
            parts.append(f"privacy_mode={'hidden' if self.privacy_hidden else 'visible'}")
        if self.browser_timezone:
            parts.append(f"browser_timezone={self.browser_timezone}")
        return ("Current workspace UI state: " + ", ".join(parts) + ".") if parts else None
