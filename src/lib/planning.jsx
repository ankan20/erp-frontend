// Planning helpers shared by L1 Schedule, Monthly / Micro plan, Promise Schedule
// and Job Achievement pages (backend: erp_backend/app/modules/project_mgmt/planning).

import { shortcutForLabel } from "@/lib/shortcuts";
import { API_ENDPOINTS } from "@/config/api.config";

export { useProjectCode, todayIST, STATUS_STYLE, longDay } from "@/lib/dpr";

export const PLAN = API_ENDPOINTS.PROJECT.PLANNING;

export const PLAN_PATHS = {
  L1: "/project-management/planning/l1-schedule",
  MONTHLY: "/project-management/planning/monthly",
  MICRO: "/project-management/planning/micro",
  PROMISE: "/project-management/planning/promise-schedule",
  ACHIEVEMENT: "/project-management/progress/job-achievement",
};

/** This month as YYYY-MM (India time). */
export const thisMonth = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 7);

/** "2026-12" → "Dec 2026" */
export const monthLabel = (m) =>
  /^\d{4}-\d{2}$/.test(m || "")
    ? new Date(`${m}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" })
    : m || "";

/** "2026-12-07" → "07 Dec" (short, for grids). */
export const shortDay = (d) =>
  d ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", timeZone: "UTC" }) : "";

/** Quantity with up to 3 decimals, no trailing zeros. */
export const qty = (v) =>
  v === null || v === undefined || v === "" ? "" : Number(v).toLocaleString("en-IN", { maximumFractionDigits: 3 });

export const pct = (v) => (v === null || v === undefined ? "—" : `${Number(v).toFixed(1)}%`);

/** Number from an <input>, or null when blank. */
export const num = (v) => (v === "" || v === null || v === undefined || isNaN(Number(v)) ? null : Number(v));

export const STATE_STYLE = {
  Completed: "bg-green-100 text-green-700",
  "On track": "bg-blue-100 text-blue-700",
  Behind: "bg-red-100 text-red-700",
  "Not started": "bg-gray-100 text-gray-600",
  Open: "bg-gray-100 text-gray-700",
  "Due soon": "bg-amber-100 text-amber-800",
  Overdue: "bg-red-100 text-red-700",
  "Achieved on time": "bg-green-100 text-green-700",
  "Achieved late": "bg-orange-100 text-orange-700",
};

export const Pill = ({ text, cls }) => (
  <span className={`inline-block whitespace-nowrap rounded px-2 py-0.5 text-[11px] font-semibold ${cls || "bg-gray-100 text-gray-700"}`}>
    {text}
  </span>
);

/** Small bar 0–100+ for progress cells. */
export const Bar = ({ value }) => {
  const v = Math.max(0, Math.min(100, Number(value || 0)));
  const color = value >= 100 ? "bg-green-500" : value >= 70 ? "bg-blue-500" : value > 0 ? "bg-amber-500" : "bg-gray-300";
  return (
    <div className="h-1.5 w-full rounded bg-gray-200" aria-hidden>
      <div className={`h-1.5 rounded ${color}`} style={{ width: `${v}%` }} />
    </div>
  );
};

export const inputBase =
  "h-[30px] rounded-sm border border-gray-300 bg-white px-2 text-[13px] outline-none focus:border-blue-500 disabled:bg-gray-50 disabled:text-gray-500";
export const inputCls = `${inputBase} w-full`;
export const thCls = "sticky top-0 z-10 bg-[#f1f5f9] px-2 py-1.5 text-left text-[11px] font-semibold uppercase tracking-wide text-gray-600 border-b";
export const tdCls = "px-2 py-1 text-[13px] border-b border-gray-100 align-middle";

// Save / Submit / Edit get their keyboard shortcut (and hover tip) from the label
export const Btn = ({ children, kind = "primary", ...p }) => (
  <button
    type="button"
    {...p}
    data-shortcut={p["data-shortcut"] ?? shortcutForLabel(children)}
    className={`h-[32px] rounded px-3 text-[13px] font-semibold disabled:opacity-50 ${
      kind === "primary" ? "bg-[#1e40af] text-white hover:bg-[#1e3a8a]"
        : kind === "danger" ? "border border-red-300 bg-white text-red-700 hover:bg-red-50"
          : "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"}`}
  >
    {children}
  </button>
);
