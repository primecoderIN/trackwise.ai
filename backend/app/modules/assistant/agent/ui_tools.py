"""WebPanel-only browser UI and secret-safe dialog tools (`update_ui_appearance`, `control_workspace_ui`, invites).

These tools exist only on `WebPanel` (`POST /api/v1/agent`) where a live browser workspace is connected: neither
`TextChat` (`POST /api/v1/chat`) nor external `/mcp/` callers have a theme, router, sidebar, or modal shell.
"""

import json
from collections.abc import Generator
from typing import Any

from app.core.cqrs import MessageBus
from app.core.errors import AppError
from app.core.llm import ToolCall, ToolResult, ToolSpec
from app.modules import splits
from app.modules.assistant.agent.events import (
    AgentEvent,
    ToolCallSummary,
    ToolFinished,
    ToolStarted,
    UiEffectRequested,
)
from app.modules.assistant.agent.ui_models import (
    UiAccent,
    UiDestination,
    UiDialog,
    UiEffectKind,
    UiPrivacyAction,
    UiSidebarAction,
    UiThemeMode,
)

UPDATE_UI_APPEARANCE = "update_ui_appearance"
CONTROL_WORKSPACE_UI = "control_workspace_ui"
CREATE_GROUP_INVITE_WEB = "create_split_group_invite"

_THEME_VALUES = [m.value for m in UiThemeMode]
_ACCENT_VALUES = [a.value for a in UiAccent]
_PRIVACY_VALUES = [p.value for p in UiPrivacyAction]
_DEST_VALUES = [d.value for d in UiDestination]
_SIDEBAR_VALUES = [s.value for s in UiSidebarAction]
_UI_ACTIONS = [
    "navigate",
    "sidebar",
    "open_command_palette",
    "open_account_security",
    "open_create_token_dialog",
    "open_join_invite_dialog",
    "prompt_install_pwa",
    "start_new_chat",
    "sign_out",
]

UPDATE_UI_APPEARANCE_SPEC = ToolSpec(
    name=UPDATE_UI_APPEARANCE,
    description=(
        "Change the web app's browser UI appearance immediately: light/dark/system theme mode (or toggle), "
        "brand accent color palette (teal, blue, indigo, emerald, rose, amber), and/or privacy mode "
        "(hide/show sensitive financial balances)."
    ),
    parameters={
        "type": "object",
        "properties": {
            "theme_mode": {
                "type": "string",
                "description": f"Optional theme mode: {', '.join(_THEME_VALUES)}; leave empty to keep current.",
            },
            "accent": {
                "type": "string",
                "description": f"Optional accent color: {', '.join(_ACCENT_VALUES)}; leave empty to keep current.",
            },
            "privacy_mode": {
                "type": "string",
                "description": f"Optional balance visibility: {', '.join(_PRIVACY_VALUES)}; leave empty to keep.",
            },
        },
    },
)

CONTROL_WORKSPACE_UI_SPEC = ToolSpec(
    name=CONTROL_WORKSPACE_UI,
    description=(
        "Navigate the web workspace or open a native workspace dialog: go to any page or Settings section, "
        "collapse/expand/toggle the sidebar, open the Command Palette, open Account Security (password, Google "
        "linking, email verification), open the Create Personal Access Token dialog, open the Join Split Invite "
        "dialog, prompt PWA app installation, start a fresh chat screen, or open the Sign Out confirmation modal."
    ),
    parameters={
        "type": "object",
        "properties": {
            "action": {"type": "string", "enum": _UI_ACTIONS, "description": "Which workspace UI action to trigger."},
            "destination": {
                "type": "string",
                "description": f"Required when action='navigate'. One of: {', '.join(_DEST_VALUES)}.",
            },
            "sidebar_action": {
                "type": "string",
                "description": f"Optional when action='sidebar' ({', '.join(_SIDEBAR_VALUES)}; default 'toggle').",
            },
            "token_name": {
                "type": "string",
                "description": "Optional pre-filled token name when action='open_create_token_dialog' (1-50 chars).",
            },
            "token_lifetime_days": {
                "type": "integer",
                "description": "Optional pre-filled token lifetime (30, 90, or 365) for 'open_create_token_dialog'.",
            },
        },
        "required": ["action"],
    },
)

CREATE_GROUP_INVITE_SPEC = ToolSpec(
    name=CREATE_GROUP_INVITE_WEB,
    description=(
        "Create a shareable invite link for a Shared split group you own. Displays the one-time join link directly "
        "in the user's browser without exposing the secret token in chat history."
    ),
    parameters={
        "type": "object",
        "properties": {
            "group_id": {"type": "integer", "description": "The shared split group's id."},
            "lifetime_days": {
                "type": "integer",
                "description": "Invite validity in days: 1, 7 (default), or 30.",
            },
            "max_uses": {
                "type": "integer",
                "description": "Maximum uses (1-50; defaults to 1 when claiming a specific guest seat, else 10).",
            },
            "target_member_id": {
                "type": "integer",
                "description": "Optional unclaimed guest member_id this invite claims upon acceptance (0 for none).",
            },
        },
        "required": ["group_id"],
    },
)

UI_TOOL_SPECS: tuple[ToolSpec, ...] = (
    UPDATE_UI_APPEARANCE_SPEC,
    CONTROL_WORKSPACE_UI_SPEC,
    CREATE_GROUP_INVITE_SPEC,
)


def _outcome(
    call: ToolCall,
    text: str,
    *,
    ok: bool = True,
    changed_data: bool = False,
    changed_scopes: tuple[str, ...] = (),
) -> tuple[ToolFinished, ToolResult, ToolCallSummary]:
    """Build matching `ToolFinished`, `ToolResult`, and `ToolCallSummary` structs for an in-place UI tool."""
    finished = ToolFinished(
        call_id=call.call_id,
        name=call.name,
        ok=ok,
        output=text,
        data=None,
        changed_data=changed_data,
        changed_scopes=changed_scopes,
    )
    result = ToolResult(call_id=call.call_id, name=call.name, output=text, is_error=not ok)
    summary = ToolCallSummary(name=call.name, arguments=call.arguments, ok=ok)
    return finished, result, summary


def handle_update_appearance(call: ToolCall) -> Generator[AgentEvent, None, tuple[ToolResult, ToolCallSummary]]:
    """Validate and emit `SET_APPEARANCE` browser UI effect."""
    yield ToolStarted(call_id=call.call_id, name=call.name, arguments=call.arguments)
    args = call.arguments
    effect: dict[str, Any] = {"kind": UiEffectKind.SET_APPEARANCE.value}
    applied: list[str] = []
    try:
        raw_theme = str(args.get("theme_mode", "")).strip().lower()
        if raw_theme:
            effect["theme_mode"] = UiThemeMode(raw_theme).value
            applied.append(f"theme_mode={effect['theme_mode']}")
        raw_accent = str(args.get("accent", "")).strip().lower()
        if raw_accent:
            effect["accent"] = UiAccent(raw_accent).value
            applied.append(f"accent={effect['accent']}")
        raw_privacy = str(args.get("privacy_mode", "")).strip().lower()
        if raw_privacy:
            effect["privacy_mode"] = UiPrivacyAction(raw_privacy).value
            applied.append(f"privacy_mode={effect['privacy_mode']}")
        if not applied:
            raise ValueError("Provide at least one of theme_mode, accent, or privacy_mode.")
    except ValueError as exc:
        fin, res, summ = _outcome(call, str(exc), ok=False)
        yield fin
        return res, summ

    yield UiEffectRequested(effect=effect)
    fin, res, summ = _outcome(call, "Applied browser UI settings: " + ", ".join(applied) + ".")
    yield fin
    return res, summ


def _dialog_effect(action: str, args: dict[str, Any]) -> tuple[dict[str, Any], str]:
    """Build the `UI_EFFECT` payload and model confirmation string for `control_workspace_ui`."""
    dialog_map = {
        "open_command_palette": UiDialog.COMMAND_PALETTE,
        "open_account_security": UiDialog.ACCOUNT_SECURITY,
        "open_create_token_dialog": UiDialog.CREATE_TOKEN,
        "open_join_invite_dialog": UiDialog.JOIN_SPLIT_INVITE,
        "prompt_install_pwa": UiDialog.INSTALL_PWA,
        "sign_out": UiDialog.SIGN_OUT_CONFIRM,
    }
    if action == "navigate":
        dest = UiDestination(str(args.get("destination", "")).strip().lower())
        return {"kind": UiEffectKind.NAVIGATE.value, "destination": dest.value}, f"Navigated workspace to {dest.value}."
    if action == "sidebar":
        raw = str(args.get("sidebar_action", "")).strip().lower() or UiSidebarAction.TOGGLE.value
        act = UiSidebarAction(raw)
        return {"kind": UiEffectKind.SIDEBAR.value, "action": act.value}, f"Sidebar {act.value} triggered."
    if action == "start_new_chat":
        return {"kind": UiEffectKind.START_NEW_CHAT.value}, "Requested a fresh chat screen after this reply."
    if action in dialog_map:
        dialog = dialog_map[action]
        effect: dict[str, Any] = {"kind": UiEffectKind.OPEN_DIALOG.value, "dialog": dialog.value}
        if dialog is UiDialog.CREATE_TOKEN:
            name = str(args.get("token_name", "")).strip()[:50]
            days = args.get("token_lifetime_days")
            if name:
                effect["token_name"] = name
            if days in (30, 90, 365):
                effect["lifetime_days"] = int(days)
        return effect, f"Opened {dialog.value} dialog in the user's browser."
    raise ValueError(f"Unsupported action {action!r}. Choose one of: {', '.join(_UI_ACTIONS)}.")


def handle_control_workspace(call: ToolCall) -> Generator[AgentEvent, None, tuple[ToolResult, ToolCallSummary]]:
    """Validate and emit navigation, sidebar, or dialog `UI_EFFECT` events."""
    yield ToolStarted(call_id=call.call_id, name=call.name, arguments=call.arguments)
    action = str(call.arguments.get("action", "")).strip().lower()
    try:
        effect, msg = _dialog_effect(action, call.arguments)
    except ValueError as exc:
        fin, res, summ = _outcome(call, str(exc), ok=False)
        yield fin
        return res, summ
    yield UiEffectRequested(effect=effect)
    fin, res, summ = _outcome(call, msg)
    yield fin
    return res, summ


def handle_create_group_invite(
    bus: MessageBus | None,
    owner_id: int | None,
    call: ToolCall,
) -> Generator[AgentEvent, None, tuple[ToolResult, ToolCallSummary]]:
    """Mint a shared-group invite via `GroupInvites`, send the secret link ONLY to the browser, and redact history."""
    yield ToolStarted(call_id=call.call_id, name=call.name, arguments=call.arguments)
    if bus is None or owner_id is None:
        fin, res, summ = _outcome(call, "Invite creation is unavailable in this context.", ok=False)
        yield fin
        return res, summ
    args = call.arguments
    try:
        group_id = int(args["group_id"])
        lifetime = int(args.get("lifetime_days") or splits.DEFAULT_INVITE_LIFETIME.value)
        target_raw = int(args.get("target_member_id") or 0)
        target_member_id = target_raw if target_raw > 0 else None
        max_uses_raw = args.get("max_uses")
        max_uses = int(max_uses_raw) if max_uses_raw else (1 if target_member_id is not None else 10)
        detail = bus.ask(splits.GetGroupDetail(user_id=owner_id, group_id=group_id))
        new_invite = splits.NewGroupInvite.model_validate(
            {"lifetime_days": lifetime, "max_uses": max_uses, "target_member_id": target_member_id}
        )
        created = splits.GroupInvites(bus).create(owner_id, group_id, new_invite)
    except (AppError, KeyError, TypeError, ValueError) as exc:
        fin, res, summ = _outcome(call, str(exc), ok=False)
        yield fin
        return res, summ

    yield UiEffectRequested(
        effect={
            "kind": UiEffectKind.SHOW_INVITE_LINK.value,
            "group_id": group_id,
            "group_name": detail.group.name,
            "token": created.token,
            "hint": created.hint,
            "expires_at": created.expires_at.isoformat(),
            "max_uses": created.max_uses,
        }
    )
    redacted = {
        "invite_id": created.id,
        "group_id": group_id,
        "group_name": detail.group.name,
        "hint": created.hint,
        "expires_at": created.expires_at.isoformat(),
        "max_uses": created.max_uses,
        "note": "The one-time invite link is now displayed in the user's browser copy dialog.",
    }
    fin, res, summ = _outcome(
        call,
        json.dumps(redacted),
        changed_data=True,
        changed_scopes=("splits",),
    )
    yield fin
    return res, summ
