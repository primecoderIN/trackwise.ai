---
name: splits
description: Rules and workflows for trackwise.ai bill splitting — Personal vs Shared split groups, 1-on-1 contacts, equal and exact custom splits, per-currency isolated balances, simplified settlements, private "Record my share" personal expense linking, UPI receive profiles, and shared-group invite links. Use whenever the user asks about splitting bills, who owes whom, group expenses, contacts, invites, or settlements.
---

# Managing bill splits, groups, contacts, and settlements

trackwise.ai supports two bill-splitting contexts:
1. **Direct 1-on-1 contacts:** Private contacts owned solely by the signed-in user (`list_split_contacts`, `save_split_contact`).
2. **Split groups (`personal` or `shared`):**
   - `personal`: Managed solely by the creator using their private contacts and/or named guests.
   - `shared`: Collaborative multi-user ledger where co-members join via one-time invite links and claim guest seats (`upgrade_to_shared=true` upgrades a personal group one-way).

## Key domain rules (always follow)

1. **Per-currency, per-context balance isolation:**
   - Direct contact balances and every group's balances are calculated independently **per currency**. They are never netted across different groups or converted with FX rates.
   - Use `get_splits_overview` for top-level directional totals (`owed_to_you` and `you_owe` per currency) and per-person obligations, and `get_split_group` for a group's member balances and minimum-transfer `simplified_transfers`.
2. **Equal vs. Exact splits (`create_split_expense`, `update_split_expense`):**
   - `split_method="equal"`: Splits total minor units evenly across participants (remainder distributed 1 minor unit at a time). In a group, omitting `participants` splits across **all active members**; in a direct split, pass `contact_name` (or `contact_id`) and `include_self=true`.
   - `split_method="exact"`: Pass `exact_shares_json` whose participant amounts sum **exactly** to `amount`:
     - Group example: `'[{"member": "me", "amount": "40.00"}, {"member": "Alex", "amount": "25.00"}]'`
     - Direct example: `'[{"contact": "me", "amount": "30.00"}, {"contact": "Alex", "amount": "20.00"}]'`
   - When key details (amount, group/contact, payer, or custom shares) are missing in web chat, call `show_split_form` so the user can complete and submit them interactively.
3. **Private personal-expense linking ("Record my share"):**
   - Personal `/expenses` are strictly private (`owner_id`-scoped). Creating a split does **not** automatically create a personal expense unless `record_my_share_category` is provided (or `manage_split_expense_link` is called with `action="record_my_share"`).
   - Only the caller's own `my_share` is recorded into `/expenses`, triggering any `budget_alerts`.
4. **Settlements & historical split locks:**
   - Settlements (`record_settlement`) record repayments between two group members or between `"me"` and a direct contact.
   - Settlements are never hard-deleted; use `void_settlement` to soft-void an erroneous repayment.
   - Any split followed by a non-voided settlement in the same currency involving a participant locks financial edits and deletion (`422` settlement lock). To adjust a locked split, either void the later settlement first or record an adjustment split.
5. **Shared-group invites & UPI privacy:**
   - In web chat, use `create_split_group_invite` to mint an invite link (shown directly in the user's browser copy dialog so secret tokens never appear in chat text) and `control_workspace_ui(action="open_join_invite_dialog")` when the user wants to join a group via token.
   - User UPI IDs (`get_split_profile`, `update_split_profile`) default to `share_upi_with_groups=false`; only enable group sharing when the user asks to share their UPI ID with co-members.
