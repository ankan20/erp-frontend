// Budget screen sections a P&L Group / Sub Group can feed (backend:
// app/modules/master/budget_sections.py). Empty = not used in budgets
// (a Sub Group then inherits from its parent / group).
export const BUDGET_SECTIONS = [
  { value: "direct_expenses",   label: "Direct Expenses" },
  { value: "project_overhead",  label: "Project Overhead" },
  { value: "employee_overhead", label: "Employee Overhead" },
];

export const budgetSectionLabel = (v) => BUDGET_SECTIONS.find((s) => s.value === v)?.label || null;
