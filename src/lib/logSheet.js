// Machinery log books and their log sheets (entries): paths, date-time text and
// the "only after the last entry" rule.
//
// The server decides (machinery_mgmt/log_chronology.py in the backend); the same
// check here only tells the user before saving. Date-times are local strings
// "YYYY-MM-DDTHH:MM", as typed on the log sheet, so they compare as text.

import { API_ENDPOINTS } from "@/config/api.config";

export const LB = API_ENDPOINTS.RESOURCE.MACHINERY.LOG_BOOK;
export const LE = API_ENDPOINTS.RESOURCE.MACHINERY.LOG_ENTRY;

const BASE = "/resource-management/services/plant-machinery/log-sheet";
export const LOG_PATHS = {
  BOOKS: BASE,
  SHEETS: `${BASE}?tab=sheets`,
  sheetsOf: (logBookId) => `${BASE}?tab=sheets&logBook=${logBookId}`,
  NEW_BOOK: `${BASE}/log-book/new`,
  book: (id) => `${BASE}/log-book/${id}`,
  newEntry: (logBookId) => `${BASE}/log-entry/new${logBookId ? `?logBook=${logBookId}` : ""}`,
  entry: (id) => `${BASE}/log-entry/${id}`,
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n) => String(n).padStart(2, "0");

/** "2026-12-26" → "26 Dec 2026" */
export const dateText = (d) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || "");
  return m ? `${m[3]} ${MONTHS[m[2] - 1]} ${m[1]}` : "";
};

/** "22:00" → "10:00 PM" */
export const timeText = (t) => {
  const m = /^(\d{2}):(\d{2})/.exec(t || "");
  return m ? `${pad(m[1] % 12 || 12)}:${m[2]} ${m[1] >= 12 ? "PM" : "AM"}` : "";
};

/** "2026-12-26T22:00" → "26 Dec 2026, 10:00 PM" */
export const atText = (at) => (at ? `${dateText(at)}, ${timeText(at.slice(11))}` : "");

/** 150 → "2h 30m" */
export const minutesText = (min) => {
  if (min == null) return "";
  const [h, m] = [Math.floor(min / 60), min % 60];
  return [h && `${h}h`, (m || !h) && `${m}m`].filter(Boolean).join(" ");
};

/** Sortable number of a date-time: the table cannot sort "26 Dec 2026, 10:00 PM". */
export const atSort = (at) => (at ? Number(at.replace(/\D/g, "")) : 0);

const nextDay = (date) => {
  const [y, m, d] = date.split("-").map(Number);
  const n = new Date(y, m - 1, d + 1);
  return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`;
};

/** { startAt, finishAt, minutes, overnight } of the typed times; parts not typed yet are null. */
export const entryPeriod = (date, start, finish) => {
  if (!date) return { startAt: null, finishAt: null, minutes: null, overnight: false };
  const startAt = start ? `${date}T${start.slice(0, 5)}` : null;
  if (!startAt || !finish) return { startAt, finishAt: null, minutes: null, overnight: false };
  const [a, b] = [start.slice(0, 5), finish.slice(0, 5)];
  // finishing "before" the start = the machine ran past midnight
  const overnight = b < a;
  const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  return {
    startAt,
    finishAt: `${overnight ? nextDay(date) : date}T${b}`,
    minutes: toMin(b) - toMin(a) + (overnight ? 1440 : 0),
    overnight,
  };
};

/**
 * What is wrong with the typed times, or null.
 * `last` is the answer of LOG_BOOK.LAST_ENTRY: { nextStartFrom, slot }.
 */
export const orderError = (date, start, finish, last) => {
  const { startAt, finishAt, minutes } = entryPeriod(date, start, finish);
  if (minutes === 0) return { field: "finish", message: "Finish time must be after the start time" };
  if (!last?.nextStartFrom || !date) return null;

  const from = last.nextStartFrom;
  if (startAt ? startAt >= from : date >= from.slice(0, 10)) return null;

  // an entry sent back that already has newer entries after it: it keeps its place
  if (last.slot) {
    const { notBefore, notAfter } = last.slot;
    if (startAt && notBefore && startAt < notBefore)
      return { field: "start", message: `Must start from ${atText(notBefore)}` };
    if (finishAt && finishAt > notAfter)
      return { field: "finish", message: `Must finish by ${atText(notAfter)}, when the next entry starts` };
    if (startAt) return null;
    if ((!notBefore || date >= notBefore.slice(0, 10)) && date <= notAfter.slice(0, 10)) return null;
  }
  return {
    field: startAt ? "start" : "date",
    message: `The last entry finished on ${atText(from)}. This entry can only start from then`,
  };
};
