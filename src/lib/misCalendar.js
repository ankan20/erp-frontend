// MIS Calendar: colours of each kind of item, date helpers and the layout of month bars / time columns.

/** Order = order of the legend. An item belongs to exactly one. */
export const GROUPS = {
  solo:     { label: "Solo task", bg: "#dbe9f7", line: "#2f6fa8" },
  team:     { label: "Team task", bg: "#e6e0f5", line: "#6b4fb3" },
  org:      { label: "Organisation task", bg: "#fde6d2", line: "#c55a11" },
  planned:  { label: "Repeating (coming)", bg: "#ffffff", line: "#2f6fa8", dashed: true },
  Event:    { label: "Event", bg: "#dff0d8", line: "#4e8a35" },
  Meeting:  { label: "Meeting", bg: "#d5eef0", line: "#1f8a92" },
  Notice:   { label: "Notice", bg: "#fff2cc", line: "#b38f2a" },
  holiday:  { label: "Holiday", bg: "#f8d7da", line: "#b02a37" },
  leave:    { label: "Leave", bg: "#e3e3e3", line: "#6d6d6d" },
  reminder: { label: "To-Do & follow-up", bg: "#f3dff0", line: "#a1478f" },
};
export const groupOf = (i) =>
  i.type === "task" ? i.category : i.type === "entry" ? i.kind : i.type === "todo" || i.type === "followup" ? "reminder" : i.type;

// ── dates: plain "YYYY-MM-DD" strings, worked out at noon so no clock change can move them ──
const pad = (n) => String(n).padStart(2, "0");
export const toDate = (iso) => new Date(`${iso}T12:00:00`);
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
export const addMonths = (s, n) => { const d = toDate(s); return iso(new Date(d.getFullYear(), d.getMonth() + n, 1, 12)); };
export const monday = (s) => addDays(s, -((toDate(s).getDay() + 6) % 7));
export const daysFrom = (s, n) => Array.from({ length: n }, (_, i) => addDays(s, i));
export const dateText = (s, opt) => toDate(s).toLocaleDateString("en-IN", opt);
const gap = (a, b) => Math.round((toDate(b) - toDate(a)) / 86400000);

/** First and last day a view shows. */
export function periodOf(view, date) {
  if (view === "day") return [date, date];
  if (view === "week") return [monday(date), addDays(monday(date), 6)];
  const first = addMonths(date, 0), last = addDays(addMonths(date, 1), -1);
  return view === "list" ? [first, last] : [monday(first), addDays(monday(last), 6)];
}
export const moveBy = (view, date, n) => (view === "day" ? addDays(date, n) : view === "week" ? addDays(date, 7 * n) : addMonths(date, n));
export function periodTitle(view, date) {
  if (view === "day") return dateText(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  if (view !== "week") return dateText(date, { month: "long", year: "numeric" });
  const [a, b] = periodOf("week", date);
  return `${dateText(a, { day: "numeric", month: "short" })} to ${dateText(b, { day: "numeric", month: "short", year: "numeric" })}`;
}

// ── layout ──
export const minutes = (hm) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
export const hm = (min) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;

/** Has a place in the hours of one day (everything else goes to the all-day row). */
export const isTimed = (i) => !!i.startTime && i.startDate === i.endDate;

/** Bars of a row of days: [{ item, from, span, lane, before, after }] — longest first, no two on one lane. */
export function bars(items, days) {
  const first = days[0], last = days[days.length - 1], lanes = [];
  return items.filter((i) => i.startDate <= last && i.endDate >= first)
    .sort((a, b) => (a.startDate < first ? first : a.startDate).localeCompare(b.startDate < first ? first : b.startDate)
      || gap(b.startDate, b.endDate) - gap(a.startDate, a.endDate) || (a.startTime || "").localeCompare(b.startTime || ""))
    .map((item) => {
      const from = Math.max(0, gap(first, item.startDate)), to = Math.min(days.length - 1, gap(first, item.endDate));
      let lane = lanes.findIndex((end) => end < from);
      if (lane < 0) lane = lanes.length;
      lanes[lane] = to;
      return { item, from, span: to - from + 1, lane, before: item.startDate < first, after: item.endDate > last };
    });
}

/** Blocks of one day's hours: [{ item, top, height (minutes), col, cols }] — side by side where they overlap. */
export function blocks(items) {
  const rows = items.map((item) => {
    const a = minutes(item.startTime);
    const b = item.endTime && minutes(item.endTime) > a ? minutes(item.endTime) : a + (Number(item.estimatedHours) * 60 || (item.type === "todo" ? 30 : 60));
    return { item, a, b: Math.min(1440, Math.max(b, a + 25)) };
  }).sort((x, y) => x.a - y.a || y.b - x.b);
  const out = [];
  let group = [], ends = [], until = -1;
  const close = () => { group.forEach((r) => out.push({ item: r.item, top: r.a, height: r.b - r.a, col: r.col, cols: ends.length })); group = []; ends = []; };
  for (const r of rows) {
    if (r.a >= until) close();
    let col = ends.findIndex((e) => e <= r.a);
    if (col < 0) col = ends.length;
    ends[col] = r.b;
    group.push({ ...r, col });
    until = Math.max(until, r.b);
  }
  close();
  return out;
}

export const timeText = (i) => (i.startTime ? `${i.startTime}${i.endTime ? ` to ${i.endTime}` : ""}` : i.endTime ? `due ${i.endTime}` : "");
