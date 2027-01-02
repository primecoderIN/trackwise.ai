"""A2UI cards for Account Profile, Preferences, and Personal Access Tokens.

Presentation layer. Registered into `cards._CARDS` so `get_account_profile`, `update_account_preferences`, and
`list_access_tokens` render localized summary cards alongside the assistant's reply.
"""

from functools import partial

from app.core.i18n import LANGUAGES, Language, format_day, text
from app.modules.assistant.a2ui.cards import register_card
from app.modules.assistant.a2ui.models import (
    ROOT_ID,
    Card,
    Column,
    Component,
    CreateSurfaceMessage,
    Divider,
    List,
    Row,
    Text,
)
from app.modules.assistant.a2ui.parts import expense_ref, new_surface_id, surface
from app.modules.assistant.i18n import ChatText
from app.modules.mcp import AccessTokenList, AccountPreferencesUpdated, AccountProfileFound, ToolName


def _profile_card(
    result: AccountProfileFound | AccountPreferencesUpdated,
    language: Language,
    *,
    updated: bool = False,
) -> CreateSurfaceMessage:
    """Draw the caller's profile and active account preferences."""
    t = partial(text, language)
    profile = result.profile
    title = t(ChatText.ACCOUNT_UPDATED_TITLE if updated else ChatText.ACCOUNT_PROFILE_TITLE)
    lang_label = LANGUAGES.get(profile.preferred_language, LANGUAGES[Language.EN]).english_name
    headline = profile.name or profile.email or t(ChatText.ACCOUNT_YOU)
    sub = profile.email if profile.name and profile.email else ""
    body = ["title", "headline"] + (["email"] if sub else []) + ["divider", "prefs"]
    components: list[Component] = [
        Card(id=ROOT_ID, child="body"),
        Column(id="body", children=body),
        Text(id="title", text=title, variant="caption"),
        Text(id="headline", text=headline),
        *([Text(id="email", text=sub, variant="caption")] if sub else []),
        Divider(id="divider"),
        Row(id="prefs", children=["pref_lang", "pref_curr", "pref_tz"], justify="spaceBetween"),
        Text(id="pref_lang", text=lang_label, variant="caption"),
        Text(id="pref_curr", text=f"{profile.default_currency} / {profile.display_currency}", variant="caption"),
        Text(id="pref_tz", text=profile.timezone, variant="caption"),
    ]
    return surface(new_surface_id("account_profile"), components)


def tokens_card(result: AccessTokenList, language: Language) -> CreateSurfaceMessage:
    """Draw the caller's Personal Access Tokens (name, 4-char hint, and expiry date)."""
    t = partial(text, language)
    shown = result.tokens[:10]
    title = t(ChatText.TOKENS_NONE) if result.count == 0 else t(ChatText.TOKENS_TITLE, count=result.count)
    body = ["title"] + (["tokens"] if shown else [])
    components: list[Component] = [
        Card(id=ROOT_ID, child="body"),
        Column(id="body", children=body),
        Text(id="title", text=title, variant="caption"),
    ]
    if shown:
        components.append(List(id="tokens", children=[f"tok_{i}" for i in range(len(shown))]))
        for i, tok in enumerate(shown):
            ref = expense_ref(tok.id)
            exp = format_day(tok.expires_at.date(), language)
            status = t(ChatText.TOKEN_EXPIRED) if tok.expired else t(ChatText.TOKEN_EXPIRES, date=exp)
            components += [
                Row(id=f"tok_{i}", children=[f"tok_{i}_left", f"tok_{i}_right"], justify="spaceBetween"),
                Column(id=f"tok_{i}_left", children=[f"tok_{i}_name", f"tok_{i}_meta"]),
                Text(id=f"tok_{i}_name", text=tok.name),
                Text(id=f"tok_{i}_meta", text=f"{ref} · ...{tok.hint}", variant="caption"),
                Text(id=f"tok_{i}_right", text=status, variant="caption"),
            ]
    return surface(new_surface_id("access_tokens"), components)


def register_account_cards() -> None:
    """Register Account & Access Token A2UI cards."""
    register_card(ToolName.GET_ACCOUNT_PROFILE, AccountProfileFound, lambda r, lang: _profile_card(r, lang))
    register_card(
        ToolName.UPDATE_ACCOUNT_PREFERENCES,
        AccountPreferencesUpdated,
        lambda r, lang: _profile_card(r, lang, updated=True),
    )
    register_card(ToolName.LIST_ACCESS_TOKENS, AccessTokenList, tokens_card)
