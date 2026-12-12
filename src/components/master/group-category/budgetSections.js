// Budget screen sections a P&L Group / Sub Group can feed (backend:
// app/modules/master/budget_sections.py). Empty = not used in budgets
// (a Sub Group then inherits from its parent / group).
export const BUDGET_SECTIONS = [
  { value: "direct_expenses",   label: "Direct Expenses" },
  { value: "project_overhead",  label: "Project Overhead" },
  { value: "employee_overhead", label: "Employee Overhead" },
];

export const budgetSectionLabel = (v) => BUDGET_SECTIONS.find((s) => s.value === v)?.label || null;

// One badge style for the master tables: compact, never wraps
export const BADGE = "inline-flex items-center whitespace-nowrap rounded border px-1.5 py-[1px] text-[11px] font-medium leading-4";
export const BADGE_TONE = {
  income:  "border-green-200 bg-green-50 text-green-700",
  expense: "border-rose-200 bg-rose-50 text-rose-700",
  budget:  "border-indigo-200 bg-indigo-50 text-indigo-700",
  active:  "border-green-200 bg-green-50 text-green-700",
  muted:   "border-gray-200 bg-gray-50 text-gray-500",
};
