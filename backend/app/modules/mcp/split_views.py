"""Name-and-ID lookup helpers for Splits MCP tools (`SplitViews`).

Lets callers refer to split groups, private contacts, and group members by human name or numeric ID while enforcing
owner/membership boundaries through the `splits` module's public queries (D190, D226).
"""

import json
from dataclasses import dataclass
from typing import Any

from app.core.cqrs import MessageBus
from app.modules import splits

SELF_ALIASES = frozenset(("me", "self", "you", "myself", "i"))


def split_csv(raw: str) -> list[str]:
    """Split a comma-separated list of names or IDs, trimming whitespace and dropping blanks."""
    return [part.strip() for part in raw.split(",") if part.strip()]


@dataclass(frozen=True)
class SplitViews:
    """Resolves human names and numeric IDs for groups, contacts, and members over `MessageBus`."""

    bus: MessageBus

    def group_id(self, user_id: int, group_id: int = 0, group_name: str = "") -> int:
        """Resolve an active or archived group by positive `group_id` or case-insensitive `group_name`."""
        if group_id > 0:
            return group_id
        needle = group_name.strip().casefold()
        if not needle:
            raise ValueError("Provide group_id or group_name.")
        groups = self.bus.ask(splits.ListGroups(user_id=user_id, include_archived=True))
        matches = [g for g in groups if g.name.casefold() == needle]
        if not matches:
            names = ", ".join(f"{g.name} (#{g.id})" for g in groups) or "none"
            raise ValueError(f"Unknown split group '{group_name.strip()}'. Available groups: {names}.")
        if len(matches) > 1:
            choices = ", ".join(f"{g.name} (#{g.id})" for g in matches)
            raise ValueError(f"Multiple groups match '{group_name.strip()}': pass group_id ({choices}).")
        return matches[0].id

    def contact_id(self, owner_id: int, contact_id: int = 0, contact_name: str = "") -> int:
        """Resolve one owned contact by positive `contact_id` or case-insensitive `contact_name`."""
        if contact_id > 0:
            return contact_id
        needle = contact_name.strip().casefold()
        if not needle:
            raise ValueError("Provide contact_id or contact_name.")
        contacts = self.bus.ask(splits.ListContacts(owner_id=owner_id, include_archived=True))
        matches = [c for c in contacts if c.name.casefold() == needle]
        if not matches:
            names = ", ".join(f"{c.name} (#{c.id})" for c in contacts) or "none"
            raise ValueError(f"Unknown contact '{contact_name.strip()}'. Available contacts: {names}.")
        return matches[0].id

    def contact_ids(self, owner_id: int, names_or_ids_csv: str) -> list[int]:
        """Resolve a comma-separated list of contact names or numeric IDs."""
        items = split_csv(names_or_ids_csv)
        if not items:
            return []
        result: list[int] = []
        for token in items:
            if token.isdigit():
                result.append(int(token))
            elif token.casefold() not in SELF_ALIASES:
                result.append(self.contact_id(owner_id, contact_name=token))
        return list(dict.fromkeys(result))

    def member_id(self, detail: splits.GroupDetailRead, token: str) -> int:
        """Resolve one active group member from `'me'`, a numeric member_id, or display_name."""
        cleaned = token.strip()
        if not cleaned or cleaned.casefold() in SELF_ALIASES:
            return detail.group.my_member_id
        if cleaned.isdigit():
            return int(cleaned)
        needle = cleaned.casefold()
        active = [m for m in detail.members if m.is_active]
        matches = [m for m in active if m.display_name.casefold() == needle]
        if not matches:
            available = ", ".join(f"{m.display_name} (member_id={m.id})" for m in active)
            raise ValueError(f"Unknown member '{cleaned}' in '{detail.group.name}'. Active members: {available}.")
        if len(matches) > 1:
            choices = ", ".join(f"{m.display_name} (member_id={m.id})" for m in matches)
            raise ValueError(f"Ambiguous member '{cleaned}': pass numeric member_id ({choices}).")
        return matches[0].id

    def group_participants(self, detail: splits.GroupDetailRead, participants_csv: str) -> list[int]:
        """Resolve group participant member_ids, defaulting to all active members when omitted."""
        tokens = split_csv(participants_csv)
        if not tokens:
            return [m.id for m in detail.members if m.is_active]
        return list(dict.fromkeys(self.member_id(detail, tok) for tok in tokens))

    def parse_group_exact_shares(self, detail: splits.GroupDetailRead, exact_json: str) -> list[splits.ExactShareInput]:
        """Parse `exact_shares_json` (`[{"member": "me", "amount": "20.00"}, ...]`) for a group split."""
        items = _load_exact_list(exact_json)
        out: list[splits.ExactShareInput] = []
        for entry in items:
            mid = entry.get("member_id")
            member_id = int(mid) if mid is not None else self.member_id(detail, str(entry.get("member", "")))
            out.append(splits.ExactShareInput.model_validate({"member_id": member_id, "amount": str(entry["amount"])}))
        return out

    def parse_direct_exact_shares(self, owner_id: int, exact_json: str) -> list[splits.ExactShareInput]:
        """Parse `exact_shares_json` (`[{"contact": "me"|"Alex", "amount": "15.00"}, ...]`) for a direct split."""
        items = _load_exact_list(exact_json)
        out: list[splits.ExactShareInput] = []
        for entry in items:
            if entry.get("is_self") is True or str(entry.get("contact", "")).strip().casefold() in SELF_ALIASES:
                out.append(splits.ExactShareInput.model_validate({"is_self": True, "amount": str(entry["amount"])}))
            else:
                cid = entry.get("contact_id")
                contact_id = (
                    int(cid)
                    if cid is not None
                    else self.contact_id(owner_id, contact_name=str(entry.get("contact", "")))
                )
                out.append(
                    splits.ExactShareInput.model_validate({"contact_id": contact_id, "amount": str(entry["amount"])})
                )
        return out


def _load_exact_list(exact_json: str) -> list[dict[str, Any]]:
    """Decode and validate a non-empty JSON array of exact-share objects."""
    if not exact_json.strip():
        raise ValueError("exact_shares_json is required when split_method='exact'.")
    parsed = json.loads(exact_json)
    if not isinstance(parsed, list) or not parsed or not all(isinstance(x, dict) and "amount" in x for x in parsed):
        raise ValueError("exact_shares_json must be a JSON array of objects with 'amount' and 'member'/'contact'.")
    return parsed
