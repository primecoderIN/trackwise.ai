"""The update_account_preferences MCP tool: update language, default currency, or IANA timezone.

Part of the mcp adapter. Wraps `accounts.UpdatePreferences` for `current_caller()` and reports any newly switched
language so `agui_stream.py` can emit a live `SET_LANGUAGE` `UI_EFFECT` to the browser.
"""

from typing import Annotated, Any

from mcp.server.mcpserver import MCPServer
from pydantic import Field

from app.core.i18n import Language
from app.core.money import SUPPORTED_CURRENCIES
from app.modules import accounts
from app.modules.mcp.caller import current_caller
from app.modules.mcp.contracts import AccountPreferencesUpdated, ToolName
from app.modules.mcp.tools.context import ToolContext
from app.modules.mcp.tools.support import ADDS_DATA, given, tool_errors

SUPPORTED_LANGS = ", ".join(lang.value for lang in Language)
SUPPORTED_CODES = ", ".join(SUPPORTED_CURRENCIES)


def register_update_account_preferences(server: MCPServer, context: ToolContext) -> None:
    """Register `update_account_preferences` on `server`."""
    bus = context.bus

    # Updates one or more persisted account preferences (language, default currency, IANA timezone).
    @server.tool(
        name=ToolName.UPDATE_ACCOUNT_PREFERENCES,
        annotations=ADDS_DATA,
        description="Update the signed-in user's stored account preferences: UI language, default currency for new "
        "expenses, and/or IANA timezone. Omit or leave empty any field that shouldn't change.",
    )
    def update_account_preferences(
        preferred_language: Annotated[
            str,
            Field(description=f"Optional language code ({SUPPORTED_LANGS}); leave empty to keep current."),
        ] = "",
        default_currency: Annotated[
            str,
            Field(description=f"Optional default currency ({SUPPORTED_CODES}); leave empty to keep current."),
        ] = "",
        timezone: Annotated[
            str,
            Field(description="Optional IANA timezone (e.g. 'Asia/Kolkata', 'America/New_York', 'UTC')."),
        ] = "",
    ) -> AccountPreferencesUpdated:
        with tool_errors():
            owner = current_caller()
            payload: dict[str, Any] = {}
            lang = given(preferred_language)
            if lang is not None:
                payload["preferred_language"] = lang.lower()
            curr = given(default_currency)
            if curr is not None:
                payload["default_currency"] = curr.upper()
            tz = given(timezone)
            if tz is not None:
                payload["timezone"] = tz
            if not payload:
                raise ValueError(
                    "Provide at least one preference to update (preferred_language, default_currency, or timezone)."
                )
            changes = accounts.UserPreferencesChange.model_validate(payload)
            bus.execute(accounts.UpdatePreferences(owner_id=owner, changes=changes))
            updated = bus.ask(accounts.GetCurrentUser(user_id=owner))
            switched = updated.preferred_language.value if "preferred_language" in payload else None
            return AccountPreferencesUpdated(profile=updated, switched_language=switched)
