// Gang Mobilization: status palette + the numbers the dashboard works out from the register rows.
import { todayStr } from "@/components/gang-tracker/shared";

export const MOB_STATUSES = ["Mobilized", "Partially Mobilized", "In Transit", "Pending", "Delayed"];

export const MOB_STATUS_COLOR = {
  Mobilized: "#10b981",            // emerald-500
  "Partially Mobilized": "#f59e0b", // amber-500
  "In Transit": "#3b82f6",          // blue-500
  Pending: "#9ca3af",               // gray-400
  Delayed: "#ef4444",               // red-500
};

const toDay = (iso) => {
  if (!iso) return null;
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** Same rule as the backend's "Auto" status. */
export function autoMobStatus(planned, actual, plannedDate, today = todayStr()) {
  const p = Number(planned) || 0, a = Number(actual) || 0;
  if (p && a >= p) return "Mobilized";
  if (a > 0) return "Partially Mobilized";
  if (plannedDate && plannedDate < today) return "Delayed";
  return "Pending";
}

/** Adds shortBy, fillPct, daysLate, dueText to each API row. */
export function deriveRows(rows = [], today = todayStr()) {
  const t = toDay(today);
  return rows.map((g) => {
    const planned = Number(g.planned) || 0;
    const actual = Number(g.actual) || 0;
    const shortBy = Math.max(planned - actual, 0);
    const pd = toDay(g.plannedReportDate);
    const late = pd == null ? null : Math.round((t - pd) / 864e5);
    return {
      ...g,
      planned, actual, shortBy,
      fillPct: planned ? Math.round((actual / planned) * 100) : 0,
      daysLate: shortBy > 0 && late > 0 ? late : 0,
      dueText: shortBy === 0 ? "Complete"
        : late == null ? "No date"
        : late > 0 ? `${plural(late, "day")} late`
        : late === 0 ? "Due today"
        : `Due in ${plural(-late, "day")}`,
    };
  });
}

export function summarize(rows = []) {
  const sum = (f) => rows.reduce((s, r) => s + f(r), 0);
  const planned = sum((r) => r.planned);
  const actual = sum((r) => r.actual);
  return {
    gangs: rows.length,
    planned,
    actual,
    pct: planned ? Math.round((actual / planned) * 1000) / 10 : 0,
    pending: sum((r) => r.shortBy),
    gangsFull: rows.filter((r) => r.shortBy === 0).length,
    gangsShort: rows.filter((r) => r.shortBy > 0).length,
    overdue: rows.filter((r) => r.daysLate > 0).length,
    noShow: rows.filter((r) => r.daysLate > 0 && r.actual === 0).length,
  };
}

export function bySite(rows = []) {
  const m = new Map();
  rows.forEach((r) => {
    const k = r.site || "—";
    const cur = m.get(k) || { site: k, gangs: 0, planned: 0, actual: 0, pending: 0 };
    cur.gangs += 1; cur.planned += r.planned; cur.actual += r.actual; cur.pending += r.shortBy;
    m.set(k, cur);
  });
  return [...m.values()].sort((a, b) => b.planned - a.planned);
}

export function byStatus(rows = []) {
  return MOB_STATUSES.map((status) => {
    const rs = rows.filter((r) => r.status === status);
    return { status, gangs: rs.length, planned: rs.reduce((s, r) => s + r.planned, 0) };
  });
}
