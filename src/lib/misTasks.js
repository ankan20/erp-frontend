// MIS — Self Task: API helpers + shared constants/styles.
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { getLocalStorage } from "@/lib/localStorage";

const T = API_ENDPOINTS.MIS.TASKS;

export const TASK_STATUSES = ["To Do", "In Progress", "On Hold", "Done", "Cancelled"];
export const OPEN_STATUSES = ["To Do", "In Progress", "On Hold"];
export const BOARD_COLUMNS = ["To Do", "In Progress", "On Hold", "Done"];
// Keep in step with TASK_PRIORITIES in erp_backend app/models/misTask.py
export const TASK_PRIORITIES = ["Immediate", "Scheduled"];
export const DEFAULT_PRIORITY = "Scheduled";

export const STATUS_STYLE = {
  "To Do":       "bg-gray-100 text-gray-700 border-gray-200",
  "In Progress": "bg-blue-100 text-blue-700 border-blue-200",
  "On Hold":     "bg-amber-100 text-amber-700 border-amber-200",
  Done:          "bg-emerald-100 text-emerald-700 border-emerald-200",
  Cancelled:     "bg-red-100 text-red-600 border-red-200",
};
export const STATUS_DOT = {
  "To Do": "bg-gray-400", "In Progress": "bg-blue-500", "On Hold": "bg-amber-500",
  Done: "bg-emerald-500", Cancelled: "bg-red-400",
};
export const PRIORITY_STYLE = {
  Immediate: "bg-red-50 text-red-700 border-red-200",
  Scheduled: "bg-sky-50 text-sky-700 border-sky-200",
};
export const PRIORITY_STRIPE = {
  Immediate: "border-l-red-500", Scheduled: "border-l-sky-400",
};

// whole line of the task list
export const PRIORITY_ROW = {
  Immediate: { row: "bg-[#fbdcd8]", edge: "border-l-[#d03b30]" },
  Scheduled: { row: "bg-[#e4f0fa]", edge: "border-l-[#4a90c8]" },
};

// Any task create/update/delete fires this so the FAB badge and open lists refresh.
export const TASKS_CHANGED = "erp:tasks-changed";
export const emitTasksChanged = () => {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(TASKS_CHANGED));
};

export const currentProject = () => {
  try {
    const p = getLocalStorage("projectInfo");
    const obj = typeof p === "string" ? JSON.parse(p) : p;
    return obj?.projectCode ? { code: obj.projectCode, name: obj.projectName || obj.projectCode } : null;
  } catch {
    return null;
  }
};

export const todayISO = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export const fmtDate = (iso) => {
  if (!iso) return "—";
  const [y, m, d] = String(iso).slice(0, 10).split("-");
  return d && m && y ? `${d}-${m}-${y}` : iso;
};

export const fmtDateTime = (iso) => {
  if (!iso) return "";
  const dt = new Date(iso.endsWith("Z") || iso.includes("+") ? iso : `${iso}Z`);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

const clean = (o) =>
  Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v !== undefined && v !== null && v !== ""));

const mutate = async (p) => {
  const r = await apiRequest(p);
  emitTasksChanged();
  return r;
};

export const misTaskApi = {
  list: (params) => apiRequest({ url: T.LIST, params: clean(params) }),
  stats: (params) => apiRequest({ url: T.STATS, params: clean(params) }),
  access: () => apiRequest({ url: T.ACCESS }),
  assignable: (projectCode, purpose) => apiRequest({ url: T.ASSIGNABLE, params: clean({ projectCode, purpose }) }),
  owners: () => apiRequest({ url: T.OWNERS }),
  get: (id) => apiRequest({ url: `${T.ONE}${id}` }),
  getByUuid: (uuid) => apiRequest({ url: `${T.BY_UUID}${uuid}` }),
  create: (data) => mutate({ url: T.CREATE, method: "POST", data }),
  update: (id, data) => mutate({ url: `${T.ONE}${id}`, method: "PUT", data }),
  setStatus: (id, status, comment) =>
    mutate({ url: `${T.ONE}${id}/status`, method: "PATCH", data: clean({ status, comment }) }),
  comment: (id, comment) => apiRequest({ url: `${T.ONE}${id}/comments`, method: "POST", data: { comment } }),
  remove: (id) => mutate({ url: `${T.ONE}${id}`, method: "DELETE" }),
  // work timer + lock
  start: (id, overtime = false) =>
    mutate({ url: `${T.ONE}${id}/start`, method: "POST", data: overtime ? { overtime: true } : undefined }),
  overtime: (id) => mutate({ url: `${T.ONE}${id}/overtime`, method: "POST" }),
  workHours: () => apiRequest({ url: T.WORK_HOURS }),
  saveWorkHours: (data) => apiRequest({ url: T.WORK_HOURS, method: "PUT", data }),
  dashboard: (params) => apiRequest({ url: T.DASHBOARD, params: clean(params) }),
  // Daily Task Report
  daily: (params) => apiRequest({ url: T.DAILY, params: clean(params) }),
  dailyMeta: () => apiRequest({ url: `${T.DAILY}/meta` }),
  addDaily: (data) => mutate({ url: T.DAILY, method: "POST", data }),
  saveDay: (id, data) => mutate({ url: `${T.ONE}${id}/day-log`, method: "PUT", data }),
  saveTypes: (types) => apiRequest({ url: T.TYPES, method: "PUT", data: { types } }),
  requestReopen: (id, reason) => mutate({ url: `${T.ONE}${id}/reopen-request`, method: "POST", data: { reason } }),
  reopen: (id, note) => mutate({ url: `${T.ONE}${id}/reopen`, method: "POST", data: clean({ note }) }),
  reopenRequests: (scope = "decide") => apiRequest({ url: `${T.LIST}/reopen-requests`, params: { scope } }),
  decideReopen: (rid, approve, note) =>
    mutate({ url: `${T.LIST}/reopen-requests/${rid}/decide`, method: "POST", data: clean({ approve, note }) }),
  // dashboards + notifications
  myDashboard: (params) => apiRequest({ url: T.MY_DASHBOARD, params: clean(params) }),
  people: (params) => apiRequest({ url: T.PEOPLE, params: clean(params) }),
  // calendar: everything dated; entries = events, meetings, notices
  calendar: (params) => apiRequest({ url: T.CALENDAR, params: clean(params) }),
  calendarEntry: (id) => apiRequest({ url: `${T.CALENDAR}/entries/${id}` }),
  createEntry: (data) => apiRequest({ url: `${T.CALENDAR}/entries`, method: "POST", data }),
  updateEntry: (id, data) => apiRequest({ url: `${T.CALENDAR}/entries/${id}`, method: "PUT", data }),
  cancelEntry: (id, date) => apiRequest({ url: `${T.CALENDAR}/entries/${id}`, method: "DELETE", params: clean({ date }) }),
  alerts: () => apiRequest({ url: T.ALERTS }),
  readAlerts: (ids) => apiRequest({ url: `${T.ALERTS}/read`, method: "POST", data: { ids } }),
  // repeating solo tasks
  series: () => apiRequest({ url: T.SERIES }),
  createSeries: (data) => mutate({ url: T.SERIES, method: "POST", data }),
  updateSeries: (id, data) => mutate({ url: `${T.SERIES}/${id}`, method: "PUT", data }),
  previewSeries: (data) => apiRequest({ url: `${T.SERIES}/preview`, method: "POST", data }),
  // tasks given by a superior
  checkNew: (data) => apiRequest({ url: T.CHECK, method: "POST", data }),
  check: (id) => apiRequest({ url: `${T.ONE}${id}/schedule-check` }),
  accept: (id) => mutate({ url: `${T.ONE}${id}/accept`, method: "POST" }),
  askReschedule: (id, data) => mutate({ url: `${T.ONE}${id}/reschedule-request`, method: "POST", data }),
  autoReschedule: (id) => mutate({ url: `${T.ONE}${id}/auto-reschedule`, method: "POST" }),
  rescheduleRequests: (scope = "decide") => apiRequest({ url: T.RESCHEDULES, params: { scope } }),
  decideReschedule: (rid, approve, note) =>
    mutate({ url: `${T.RESCHEDULES}/${rid}/decide`, method: "POST", data: clean({ approve, note }) }),
  movePart: (id, mid, move) => mutate({ url: `${T.ONE}${id}/members/${mid}`, method: "PUT", data: { move } }),
  // team tasks: members[] = [{ userId, part }]; each member moves only their own part
  addMembers: (id, members) => mutate({ url: `${T.ONE}${id}/members`, method: "POST", data: { members } }),
  editPart: (id, mid, part) => mutate({ url: `${T.ONE}${id}/members/${mid}`, method: "PUT", data: { part } }),
  removeMember: (id, mid) => mutate({ url: `${T.ONE}${id}/members/${mid}`, method: "DELETE" }),
  startPart: (id, mid) => mutate({ url: `${T.ONE}${id}/members/${mid}/start`, method: "POST" }),
  finishPart: (id, mid, note) => mutate({ url: `${T.ONE}${id}/members/${mid}/done`, method: "POST", data: { note } }),
  // the person who has the work names the next one: { userId, part, finish, note }
  assignNext: (id, data) => mutate({ url: `${T.ONE}${id}/assign-next`, method: "POST", data }),
  sendBackPart: (id, mid, reason) =>
    mutate({ url: `${T.ONE}${id}/members/${mid}/send-back`, method: "POST", data: { reason } }),
};

export const PART_STYLE = {
  Pending: "bg-gray-100 text-gray-700 border-gray-200",
  "In Progress": "bg-blue-100 text-blue-700 border-blue-200",
  Done: "bg-emerald-100 text-emerald-700 border-emerald-200",
  Closed: "bg-gray-50 text-gray-500 border-gray-200",
};

/** People who may join a team task: those of the project (everyone for a company task). */
export const loadTeamUsers = (projectCode) => misTaskApi.assignable(projectCode || undefined, "team").then((r) => (r?.data || []).map((u) => ({
  value: String(u.id), label: u.empCode ? `${u.name} (${u.empCode})` : u.name,
})));

// ── work timer helpers ──
// The clock counts only company working hours (Task Dashboard → Working hours). After hours it
// counts as overtime, and only when the person chose overtime. clockState from the API says what
// the running clock adds to right now: "office" | "overtime" | "idle" (break / after hours).
const sinceFetch = (t, now) => Math.max(0, Math.floor((now - (t._fetchedAt || now)) / 1000));

/** Working-hours seconds, ticking live while the clock counts (pass `now` from a ticking state). */
export const liveSeconds = (t, now = Date.now()) => {
  const base = Number(t?.workedSeconds) || 0;
  if (!t?.isRunning || t?.clockState !== "office") return base;
  // workedSeconds from the API already includes the running part up to the response time
  return base + sinceFetch(t, now);
};

/** Overtime seconds (after working hours, by choice), ticking live on an overtime run. */
export const liveOvertime = (t, now = Date.now()) => {
  const base = Number(t?.overtimeSeconds) || 0;
  if (!t?.isRunning || t?.clockState !== "overtime") return base;
  return base + sinceFetch(t, now);
};

// ── start the clock; after working hours ask "start as overtime?" first ──
export const OVERTIME_ASK = "erp:mis-overtime-ask";

/** Ask through the global TaskClockGuard dialog (falls back to window.confirm). Resolves true/false. */
export const askOvertime = (message) => new Promise((resolve) => {
  if (typeof window === "undefined") return resolve(false);
  if (!window.__misClockGuard) return resolve(window.confirm(message));
  window.dispatchEvent(new CustomEvent(OVERTIME_ASK, { detail: { message, resolve } }));
});

/** Start / resume a task. Returns the API result, or null when the person said no to overtime. */
export const startClock = async (id) => {
  try {
    return await misTaskApi.start(id);
  } catch (e) {
    if (e?.status === 409 && e?.data?.needsOvertime) {
      if (await askOvertime(e.message)) return misTaskApi.start(id, true);
      return null;
    }
    throw e;
  }
};

/** 5400 → "1h 30m", 45 → "0m", 90061 → "25h 1m" */
export const fmtDuration = (sec) => {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
};

/** Stamp list/detail rows with the time they were fetched, so live timers count from there. */
export const stampFetched = (rows) => {
  const at = Date.now();
  return Array.isArray(rows) ? rows.map((r) => ({ ...r, _fetchedAt: at })) : rows ? { ...rows, _fetchedAt: at } : rows;
};

/** "2026-12-01" + "17:45" → "01-12-2026 17:45" */
export const fmtDateTimeParts = (d, t) => (d ? `${fmtDate(d)}${t ? ` ${t}` : ""}` : "—");

/** { startDate, startTime, dueDate, dueTime } → "05-01-2027 10:00 to 12:00" */
export const fmtSchedule = (s) => {
  if (!s) return "—";
  const a = fmtDateTimeParts(s.startDate, s.startTime);
  if (s.startDate && s.startDate === s.dueDate) return s.dueTime ? `${a} to ${s.dueTime}` : a;
  return `${a} to ${fmtDateTimeParts(s.dueDate, s.dueTime)}`;
};

export const CATEGORY_LABEL = { solo: "Solo", team: "Team", org: "Organisation" };

/** % done / effort score colours: below 70 red (not done) · 70 to below 100 blue (under progress) · 100 green (done). */
export const DONE_BANDS = [
  { min: 100, label: "Done", cls: "bg-[#c6efce] text-[#006100]" },
  { min: 70, label: "Under Progress", cls: "bg-[#bdd7ee] text-[#1f3864]" },
  { min: 0, label: "Not Done", cls: "bg-[#ffc7ce] text-[#9c0006]" },
];
export const doneBand = (pct) => DONE_BANDS.find((b) => (Number(pct) || 0) >= b.min) || DONE_BANDS[2];
