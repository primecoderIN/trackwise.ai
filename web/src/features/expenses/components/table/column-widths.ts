// A part of the expenses feature's table: fixed column widths, so loading, sorting, paging and filtering never make
// the columns drift sideways. The merchant column takes whatever is left. Used by ExpensesTable (with `table-fixed`).

/** Width classes by TanStack column id; a column that isn't listed (merchant) shares the remaining width. */
export const EXPENSE_COLUMN_WIDTHS: Readonly<Record<string, string>> = {
  select: "w-11",
  spent_on: "w-32",
  category: "w-44",
  payment_method: "w-32",
  amount: "w-40",
  actions: "w-24",
}
