const inr = (n, d = 2) => n.toLocaleString("en-IN", { maximumFractionDigits: d });

/** 12500000, "₹" → "₹1.25 Cr"; full figure for small amounts and other units. */
export function fmtValue(v, unit, { full = false } = {}) {
  if (v === null || v === undefined || v === "") return "-";
  const n = Number(v);
  if (unit === "₹") {
    const a = Math.abs(n);
    if (!full && a >= 1e7) return `₹${inr(n / 1e7)} Cr`;
    if (!full && a >= 1e5) return `₹${inr(n / 1e5)} L`;
    return `₹${inr(n)}`;
  }
  return unit === "%" ? `${inr(n)}%` : unit === "Days" ? `${inr(n)} days` : inr(n);
}

export const fmtScore = (v) => (v === null || v === undefined ? "-" : Number(v).toFixed(1));

export const STEP_NAMES = ["Draft", "With Employee", "Active", "Manager Review", "HR Review", "Closed"];
export const STEP_HELP = {
  Draft: "HR is setting the goals",
  "With Employee": "Waiting for the employee to accept the goals",
  Active: "The year is running. The employee fills the self review at the end",
  "Manager Review": "Waiting for the reporting manager's review",
  "HR Review": "Waiting for HR to check and close",
  Closed: "Final",
};
