// A component of the budgets feature: the "Set limit" / "Change limit" button and dialog, with currency-prefixed
// numeric input and clear Save / Remove actions. Used by the overall card and the category rows.

import { Button, Dialog } from "@primecoderin/fast-ui-react"
import { useTranslations } from "next-intl"
import { useId } from "react"

import { MoneyInput } from "@/shared/components/money-input"

import type { BudgetScope } from "../api"
import { useBudgetEditor } from "../use-budget-editor"

interface BudgetDialogProps {
  /** Which budget: a category's id, or null for the overall one. */
  scope: BudgetScope
  /** What the budget is for, as people read it: a category's name, or "all spending". */
  name: string
  /** Currency budgets are measured in (from BudgetStatus). */
  currency: string
  /** The limit now (major units, "2000.00"), or null when there's none. */
  currentLimit: string | null
  /** Optional controlled open state (used for `/budgets?add=overall` deep-links). */
  open?: boolean
  /** Optional controlled open-state callback. */
  onOpenChange?: (next: boolean) => void
}

/** The button (its name says which budget, for screen readers) and the dialog: the limit, Save, and Remove. */
export function BudgetDialog({ scope, name, currency, currentLimit, open, onOpenChange }: BudgetDialogProps) {
  const t = useTranslations("budgets")
  const tCommon = useTranslations("common")
  const formId = useId()
  const editor = useBudgetEditor(scope, currentLimit, { open, onOpenChange })
  const hasLimit = currentLimit !== null
  const busy = editor.saving || editor.removing

  return (
    <>
      <Button
        variant="secondary"
        size="small"
        aria-label={t(hasLimit ? "dialog.changeFor" : "dialog.setFor", { name })}
        onClick={() => editor.onOpenChange(true)}
      >
        {t(hasLimit ? "dialog.change" : "dialog.set")}
      </Button>
      <Dialog
        open={editor.open}
        onOpenChange={editor.onOpenChange}
        size="narrow"
        title={t("dialog.title", { name })}
        description={t("dialog.description", { currency })}
        closeLabel={tCommon("ui.close")}
        actions={
          <>
            {hasLimit && (
              <Button variant="subtle" className="me-auto" disabled={busy} onClick={editor.onRemove}>
                {editor.removing ? t("dialog.removing") : t("dialog.remove")}
              </Button>
            )}
            <Button variant="secondary" disabled={busy} onClick={() => editor.onOpenChange(false)}>
              {t("dialog.cancel")}
            </Button>
            <Button variant="primary" type="submit" form={formId} disabled={!editor.limit.trim() || busy}>
              {editor.saving ? t("dialog.saving") : t("dialog.save")}
            </Button>
          </>
        }
      >
        <form id={formId} onSubmit={editor.onSubmit}>
          <MoneyInput
            label={t("dialog.limit")}
            currency={currency}
            placeholder="500.00"
            value={editor.limit}
            onValueChange={editor.setLimit}
          />
        </form>
      </Dialog>
    </>
  )
}
