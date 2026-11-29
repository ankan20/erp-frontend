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
  // rows are requirement lines (one per gang × site × skill); gang counts are distinct gangs
  const gangsOf = (list) => new Set(list.map((r) => r.gangId)).size;
  const gangs = gangsOf(rows);
  const gangsShort = gangsOf(rows.filter((r) => r.shortBy > 0));
  return {
    lines: rows.length,
    gangs,
    planned,
    actual,
    pct: planned ? Math.round((actual / planned) * 1000) / 10 : 0,
    pending: sum((r) => r.shortBy),
    gangsFull: gangs - gangsShort,
    gangsShort,
    overdue: gangsOf(rows.filter((r) => r.daysLate > 0)),
    noShow: gangsOf(rows.filter((r) => r.daysLate > 0 && r.actual === 0)),
  };
}

export function bySite(rows = []) {
  const m = new Map();
  rows.forEach((r) => {
    const k = r.site || "—";
    const cur = m.get(k) || { site: k, gangs: new Set(), planned: 0, actual: 0, pending: 0 };
    cur.gangs.add(r.gangId); cur.planned += r.planned; cur.actual += r.actual; cur.pending += r.shortBy;
    m.set(k, cur);
  });
  return [...m.values()].map((x) => ({ ...x, gangs: x.gangs.size })).sort((a, b) => b.planned - a.planned);
}

export function byStatus(rows = []) {
  return MOB_STATUSES.map((status) => {
    const rs = rows.filter((r) => r.status === status);
    return { status, gangs: rs.length, planned: rs.reduce((s, r) => s + r.planned, 0) };  // gangs = requirement lines here
  });
}

/** Per skill: manpower planned / deployed / pending, and gangs mobilised vs still pending. */
export function bySkill(rows = []) {
  const m = new Map();
  rows.forEach((r) => {
    const k = r.skill || r.trade || "—";
    const cur = m.get(k) || { skill: k, lines: 0, gangs: new Set(), gangsFull: new Set(), planned: 0, actual: 0, pending: 0, overdue: 0, sites: new Set() };
    cur.lines += 1; cur.planned += r.planned; cur.actual += r.actual; cur.pending += r.shortBy;
    cur.gangs.add(r.gangId);
    if (r.shortBy === 0) cur.gangsFull.add(r.gangId);
    if (r.daysLate > 0) cur.overdue += 1;
    if (r.site) cur.sites.add(r.site);
    m.set(k, cur);
  });
  return [...m.values()].map((s) => ({
    ...s, gangs: s.gangs.size, gangsFull: s.gangsFull.size, gangsShort: s.gangs.size - s.gangsFull.size, sites: s.sites.size,
    fillPct: s.planned ? Math.round((s.actual / s.planned) * 100) : 0,
  })).sort((a, b) => b.planned - a.planned);
}

// ── requirements (site · skill · manpower · by when) and how gangs fill them ──
export const REQ_STATES = ["Open", "Partly assigned", "Gangs assigned", "Fulfilled"];
export const REQ_STATE_COLOR = {
  Open: "#ef4444",              // red-500: nobody assigned yet
  "Partly assigned": "#f59e0b", // amber-500
  "Gangs assigned": "#3b82f6",  // blue-500: covered by gangs, not all on site
  Fulfilled: "#10b981",         // emerald-500
};

/** Adds daysLeft / overdue (not fulfilled past its date) to each requirement (one site, many skill lines). */
export function deriveReqs(reqs = [], today = todayStr()) {
  const t = toDay(today);
  return reqs.map((r) => {
    const d = toDay(r.requiredBy);
    const left = d == null ? null : Math.round((d - t) / 864e5);
    return { ...r, daysLeft: left, overdue: r.state !== "Fulfilled" && left != null && left < 0 };
  });
}

/**
 * Per skill: requirement vs fulfilment. Manpower required / assigned to gangs / deployed,
 * what is still unassigned and still short on site, and gangs on it (complete vs pending).
 * `gangRows` are derived gang lines (deriveRows) so gang counts follow the same filters.
 */
/** Requirement skill lines, each carrying its requirement's site, code and overdue flag. */
export function reqLines(sets = []) {
  return sets.flatMap((r) => (r.lines || []).map((l) => ({ ...l, site: r.site, code: r.code, overdue: r.overdue })));
}

export function skillFulfilment(reqs = [], gangRows = []) {
  const m = new Map();
  const get = (k) => {
    if (!m.has(k)) m.set(k, { skill: k, requirements: 0, required: 0, assigned: 0, deployed: 0, unassigned: 0, overdueReqs: 0,
      sites: new Set(), gangs: new Set(), gangsFull: new Set(), overdueGangs: new Set(), gangList: new Map(), reqCodes: new Set() });
    return m.get(k);
  };
  reqs.forEach((r) => {
    const s = get(r.skill || "—");
    s.requirements += 1; s.required += r.required; s.unassigned += r.unassigned;
    if (r.overdue) s.overdueReqs += 1;
    if (r.site) s.sites.add(r.site);
    if (r.code) s.reqCodes.add(`${r.code} · ${r.site}`);
  });
  gangRows.forEach((g) => {
    const s = get(g.skill || g.trade || "—");
    s.assigned += g.planned; s.deployed += g.actual;
    s.gangs.add(g.gangId);
    const gl = s.gangList.get(g.gangId) || { gangId: g.gangId, gangLeader: g.gangLeader, planned: 0, actual: 0 };
    gl.planned += g.planned; gl.actual += g.actual;
    s.gangList.set(g.gangId, gl);
    if (g.shortBy === 0) s.gangsFull.add(g.gangId);
    if (g.daysLate > 0) s.overdueGangs.add(g.gangId);
    if (g.site) s.sites.add(g.site);
  });
  return [...m.values()].map((s) => {
    const base = s.required || s.assigned;
    return {
      ...s, sites: s.sites.size, gangs: s.gangs.size, gangsFull: s.gangsFull.size,
      gangList: [...s.gangList.values()].sort((a, b) => b.planned - a.planned), reqCodes: [...s.reqCodes],
      gangsShort: s.gangs.size - s.gangsFull.size, overdueGangs: s.overdueGangs.size,
      short: Math.max(base - s.deployed, 0),
      pendingPromised: Math.max(s.assigned - s.deployed, 0),
      fillPct: base ? Math.round((s.deployed / base) * 100) : 0,
    };
  }).sort((a, b) => (b.required || b.assigned) - (a.required || a.assigned));
}

// ── skills: picked from a list; only "Others" is typed ──
export const STANDARD_SKILLS = [
  "Mason", "Helper", "Carpenter", "Shuttering", "Bar Bending", "Concrete", "Electrician", "Plumber", "Welder",
  "Fitter", "Fabrication & Erection", "Painter", "Scaffolding", "Waterproofing", "Finishing", "Rigger",
  "Operator", "Driver", "Supervisor",
];
export const OTHER_SKILL = "Others";

/** The skill list for pickers: the standard skills plus any already used, sorted, without "Others". */
export function skillChoices(used = []) {
  const seen = new Map();
  [...STANDARD_SKILLS, ...used].forEach((s) => {
    const v = String(s || "").trim();
    if (v && v.toLowerCase() !== OTHER_SKILL.toLowerCase() && !seen.has(v.toLowerCase())) seen.set(v.toLowerCase(), v);
  });
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}
