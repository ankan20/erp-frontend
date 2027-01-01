// "Journal adjust with": the accounts a journal offers first when it adjusts an invoice (TDS, retention,
// hold, client deduction). Set on a Group, a Sub Group or a CC code; a CC's own choice wins, then its
// nearest Sub Group, then its Group (backend: app/modules/master/journal_adjust.py).
export const JOURNAL_ADJUST = [
  { value: "sales", label: "Sale invoice" },
  { value: "purchase", label: "Purchase invoice" },
  { value: "both", label: "Both" },
  { value: "none", label: "Not used" },
];

export const journalAdjustLabel = (v) => JOURNAL_ADJUST.find((s) => s.value === v)?.label || "";
