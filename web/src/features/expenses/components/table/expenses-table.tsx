// A component of the expenses feature: the expenses table (TanStack Table rendered with fast-ui Table primitives)
// on desktop and stacked card list on mobile, wrapped in LoadingOverlay for non-jarring refetch veils, wired to the
// slide-over EditExpenseSheet and top/bottom paging.

import {
  LoadingOverlay,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@primecoderin/fast-ui-react"
import { flexRender, useTable, type Row, type RowSelectionState } from "@tanstack/react-table"
import { useTranslations } from "next-intl"
import { useCallback, useMemo, useState } from "react"

import { useSignedInUser } from "@/features/auth"
import { useCategoryLookup, useCategoryName } from "@/features/categories"
import { DEFAULT_CURRENCY } from "@/shared/api/contracts.gen"
import { SkeletonBar } from "@/shared/components/skeleton-bar"
import { useLanguage } from "@/shared/i18n"
import { useFormatters } from "@/shared/lib/use-formatters"

import type { Expense } from "../../api"
import { useIsDeletingExpenses } from "../../queries"
import { EditExpenseSheet } from "../dialogs/edit-expense-sheet"
import { ariaSortOf, expenseColumns, expenseTableFeatures } from "./expense-columns"
import { ExpenseMobileList } from "./expense-mobile-list"
import { ExpensesPagination, ExpensesToolbar } from "./expenses-toolbar"
import { useExpenseEditor } from "./use-expense-editor"

interface ExpensesTableProps {
  /** The rows to show (the newest first, as the API sends them). */
  expenses: Expense[]
  /** How many match the filters; `expenses` may hold fewer (the API's limit). */
  total: number
  /** Nothing has loaded yet: skeleton rows show. */
  loading: boolean
  /** Background refresh in progress while keeping previous rows on screen. */
  fetching?: boolean
  /** Current search query highlighted inside matching merchant names and notes. */
  searchQuery?: string
  /** Asks the page to confirm and delete these expenses (one row, or all selected rows). */
  onDelete: (expenses: Expense[]) => void
  /** The 0-based offset of the current page. */
  offset?: number
  /** The maximum number of rows per page. */
  pageSize?: number
  /** Moves to another page offset. */
  onOffsetChange?: (nextOffset: number) => void
}

function useSelectionOf(expenses: Expense[]) {
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [selectionFor, setSelectionFor] = useState(expenses)
  if (selectionFor !== expenses) {
    setSelectionFor(expenses)
    setRowSelection({})
  }
  return [rowSelection, setRowSelection] as const
}

/**
 * The expenses view: toolbar with page subtotal & bulk actions, desktop 7-column Table inside LoadingOverlay, mobile
 * card list, bottom pagination, and slide-over EditExpenseSheet.
 */
export function ExpensesTable({
  expenses,
  total,
  loading,
  fetching = false,
  searchQuery = "",
  onDelete,
  offset = 0,
  pageSize = expenses.length,
  onOffsetChange,
}: ExpensesTableProps) {
  const t = useTranslations("expenses")
  const { language } = useLanguage()
  const { formatDate } = useFormatters()
  const editor = useExpenseEditor()
  const deleting = useIsDeletingExpenses()
  const categoryName = useCategoryName()
  const categoryOf = useCategoryLookup()
  const displayCurrency = useSignedInUser().data?.display_currency ?? DEFAULT_CURRENCY
  const categoryIconName = useCallback((id: number) => categoryOf(id)?.icon, [categoryOf])
  const [rowSelection, setRowSelection] = useSelectionOf(expenses)

  const columns = useMemo(
    () =>
      expenseColumns({
        t,
        language,
        formatDate,
        categoryName,
        categoryIconName,
        searchQuery,
        deleting,
        onEdit: editor.start,
        onDelete,
      }),
    [t, language, formatDate, categoryName, categoryIconName, searchQuery, deleting, editor.start, onDelete],
  )

  const table = useTable({
    features: expenseTableFeatures,
    columns,
    data: expenses,
    getRowId: (expense) => String(expense.id),
    enableRowSelection: true,
    state: { rowSelection },
    onRowSelectionChange: setRowSelection,
  })

  const selected = table.getSelectedRowModel().rows.map((row) => row.original)
  const editingExpense = useMemo(
    () => (editor.editingId !== null ? (expenses.find((item) => item.id === editor.editingId) ?? null) : null),
    [expenses, editor.editingId],
  )
  const pageTotalMinor = useMemo(() => {
    const matching = expenses.filter(
      (item) => item.base_currency === displayCurrency && item.base_amount_minor !== null,
    )
    return matching.length > 0 ? matching.reduce((sum, item) => sum + (item.base_amount_minor ?? 0), 0) : null
  }, [expenses, displayCurrency])

  const hasPaging = onOffsetChange !== undefined && pageSize > 0 && (total > pageSize || offset > 0)
  const currentPage = pageSize > 0 ? Math.floor(offset / pageSize) + 1 : 1
  const totalPages = pageSize > 0 ? Math.max(1, Math.ceil(total / pageSize)) : 1

  return (
    <div className="flex flex-col gap-3">
      <ExpensesToolbar
        total={total}
        shown={expenses.length}
        pageTotalMinor={pageTotalMinor}
        pageCurrency={displayCurrency}
        offset={offset}
        pageSize={pageSize}
        onOffsetChange={onOffsetChange}
        selected={selected.length}
        deleting={deleting}
        onDeleteSelected={() => onDelete(selected)}
      />

      <ExpenseMobileList
        expenses={expenses}
        loading={loading}
        deleting={deleting}
        searchQuery={searchQuery}
        selectedIds={rowSelection}
        onToggleSelect={(id, checked) =>
          setRowSelection((prev) => {
            const next = { ...prev }
            if (checked) next[id] = true
            else delete next[id]
            return next
          })
        }
        onEdit={editor.start}
        onDelete={onDelete}
      />

      <LoadingOverlay loading={fetching && !loading} label={t("table.loading")} className="hidden rounded-2xl lg:block">
        <Table containerClassName="rounded-2xl border border-border/80 bg-card shadow-xs">
          <TableHead>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHeaderCell key={header.id} aria-sort={ariaSortOf(header.column.getIsSorted())}>
                    {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHeaderCell>
                ))}
              </TableRow>
            ))}
          </TableHead>
          <ExpenseRows rows={table.getRowModel().rows} columnCount={columns.length} loading={loading} />
        </Table>
      </LoadingOverlay>

      {hasPaging && (
        <div className="flex justify-end pt-1">
          <ExpensesPagination
            page={currentPage}
            totalPages={totalPages}
            canPrev={offset > 0}
            canNext={offset + expenses.length < total}
            onPrev={() => onOffsetChange(Math.max(0, offset - pageSize))}
            onNext={() => onOffsetChange(offset + pageSize)}
          />
        </div>
      )}

      <EditExpenseSheet
        expense={editingExpense}
        saving={editingExpense !== null && editor.isSaving(editingExpense.id)}
        deleting={deleting}
        onSave={editor.save}
        onDelete={(item) => onDelete([item])}
        onClose={editor.cancel}
      />
    </div>
  )
}

function ExpenseRows({
  rows,
  columnCount,
  loading,
}: {
  rows: Row<typeof expenseTableFeatures, Expense>[]
  columnCount: number
  loading: boolean
}) {
  const t = useTranslations("expenses")
  if (loading) {
    return (
      <TableBody>
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <TableRow key={index}>
            {Array.from({ length: columnCount }, (_, cellIndex) => (
              <TableCell key={cellIndex} className="py-3.5">
                {cellIndex === 0 ? (
                  <SkeletonBar className="size-4" />
                ) : cellIndex === columnCount - 1 ? (
                  <div className="flex justify-end gap-1.5">
                    <SkeletonBar className="size-7" />
                    <SkeletonBar className="size-7" />
                  </div>
                ) : cellIndex === 2 ? (
                  <div className="grid gap-1.5">
                    <SkeletonBar className="h-4 w-36 max-w-full" />
                    <SkeletonBar className="h-3 w-24 max-w-full" />
                  </div>
                ) : cellIndex === columnCount - 2 ? (
                  <SkeletonBar className="ms-auto h-4 w-16" />
                ) : (
                  <SkeletonBar className="h-4 w-20 max-w-full" />
                )}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    )
  }
  return (
    <TableBody>
      {rows.length === 0 ? (
        <TableRow>
          <TableCell colSpan={columnCount} className="h-28 text-center text-fg-secondary">
            {t("table.noMatches")}
          </TableCell>
        </TableRow>
      ) : (
        rows.map((row) => (
          <TableRow key={row.id} selected={row.getIsSelected()}>
            {row.getAllCells().map((cell) => (
              <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
            ))}
          </TableRow>
        ))
      )}
    </TableBody>
  )
}
