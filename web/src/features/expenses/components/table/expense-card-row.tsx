// Individual phone (< 768px) and tablet (`md` to `lg`) expense card rows rendered inside ExpenseMobileList.
// Phone cards are full-row tap-to-edit fintech buttons; tablet cards keep selection checkboxes and inline actions.

import { Button, CheckboxBox, Highlight, Tag } from "@primecoderin/fast-ui-react"
import { Pencil, Trash2, type LucideIcon } from "lucide-react"

import { ExpenseMoney } from "@/shared/components/money"

import type { Expense } from "../../api"

export interface ExpenseCardRowProps {
  expense: Expense
  checked: boolean
  deleting: boolean
  Icon: LucideIcon
  tileClass: string
  subtitle: string
  method: string
  searchQuery: string
  selectLabel: string
  editLabel: string
  deleteLabel: string
  onToggleSelect: (checked: boolean) => void
  onEdit: () => void
  onDelete: () => void
}

/** Responsive expense list item: tap-to-edit row on phones (< 768px) and selectable action card on tablets (`md`). */
export function ExpenseCardRow({
  expense,
  checked,
  deleting,
  Icon,
  tileClass,
  subtitle,
  method,
  searchQuery,
  selectLabel,
  editLabel,
  deleteLabel,
  onToggleSelect,
  onEdit,
  onDelete,
}: ExpenseCardRowProps) {
  return (
    <li
      className={`rounded-2xl border bg-card shadow-2xs transition-colors ${
        checked ? "border-primary/40 bg-primary/5" : "border-border/80"
      }`}
    >
      <button
        type="button"
        onClick={onEdit}
        aria-label={editLabel}
        className="flex w-full items-center gap-3 rounded-2xl p-3.5 text-start transition-colors active:bg-subtle focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-none md:hidden"
      >
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tileClass}`}>
          <Icon className="size-4.5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">
            <Highlight text={expense.merchant} query={searchQuery} />
          </p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">{subtitle}</p>
          {expense.note && (
            <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
              <Highlight text={expense.note} query={searchQuery} />
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <div className="text-end text-sm font-bold tabular-nums">
            <ExpenseMoney
              amount={expense.amount}
              currency={expense.currency}
              baseAmount={expense.base_amount}
              baseCurrency={expense.base_currency}
              rate={expense.exchange_rate}
              rateDate={expense.rate_date}
            />
          </div>
          <Tag size="small">{method}</Tag>
        </div>
      </button>

      <div className="hidden items-start gap-2.5 p-3.5 md:flex">
        <div className="mt-1">
          <CheckboxBox aria-label={selectLabel} checked={checked} onCheckedChange={onToggleSelect} />
        </div>
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${tileClass}`}>
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-medium text-foreground">
                <Highlight text={expense.merchant} query={searchQuery} />{" "}
                <span className="font-mono text-[11px] font-normal text-muted-foreground">#{expense.id}</span>
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
            </div>
            <div className="shrink-0 text-right font-semibold tabular-nums">
              <ExpenseMoney
                amount={expense.amount}
                currency={expense.currency}
                baseAmount={expense.base_amount}
                baseCurrency={expense.base_currency}
                rate={expense.exchange_rate}
                rateDate={expense.rate_date}
              />
            </div>
          </div>
          {expense.note && (
            <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">
              <Highlight text={expense.note} query={searchQuery} />
            </p>
          )}
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border/60 pt-2">
            <Tag>{method}</Tag>
            <div className="flex items-center gap-1">
              <Button variant="icon" aria-label={editLabel} onClick={onEdit} size="small">
                <Pencil className="size-3.5" />
              </Button>
              <Button variant="icon" aria-label={deleteLabel} disabled={deleting} onClick={onDelete} size="small">
                <Trash2 className="size-3.5 text-destructive" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </li>
  )
}
