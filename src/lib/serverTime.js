/**
 * Times sent by the server, one place for the whole app.
 *
 * The server sends created / submitted / approved times in UTC, mostly without a zone
 * ("2026-12-31 06:05"). They are shown in India time on every computer, whatever its own setting.
 * Never do new Date("2026-12-31 06:05") with such a value: the browser reads it as local time
 * and shows it 5 hours 30 minutes early.
 *
 * Only for moments recorded by the system. A day typed by a user (bill date, entry date) is a plain
 * day and keeps using getfmtDisplaydate / fmt.date.
 */
import { parseCreatedAt } from "./createdOn";

export const APP_TIME_ZONE = "Asia/Kolkata";

const isDay = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v.trim());

const DAY = { day: "2-digit", month: "short", year: "numeric" };
const DAY_TIME = { ...DAY, hour: "2-digit", minute: "2-digit" };

/** "31 Dec 2026, 11:35 am". A value without a time shows only its day; text that is no date stays as it is. */
export function serverDateTime(value, { empty = "-", ...options } = {}) {
  if (!value) return empty;
  const t = parseCreatedAt(value);
  if (t === null) return String(value);
  if (isDay(value)) return new Date(t).toLocaleDateString("en-IN", { ...DAY, timeZone: "UTC" });
  return new Date(t).toLocaleString("en-IN", { ...DAY_TIME, ...options, timeZone: APP_TIME_ZONE });
}

/** The India day of a server time as "2026-12-31", or "" (for sorting, and formatters that take a day). */
export function serverDay(value) {
  const t = value ? parseCreatedAt(value) : null;
  if (t === null) return "";
  return isDay(value) ? value.trim() : new Date(t).toLocaleDateString("en-CA", { timeZone: APP_TIME_ZONE });
}

/** Today in India as "2026-12-31". toISOString() gives the UTC day: yesterday until 5:30 am. */
export const todayIndia = () => new Date().toLocaleDateString("en-CA", { timeZone: APP_TIME_ZONE });

/** For Excel: a Date whose own hours read as India time, or null. */
export function serverWallClock(value) {
  const t = value ? parseCreatedAt(value) : null;
  if (t === null) return null;
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone: isDay(value) ? "UTC" : APP_TIME_ZONE, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(new Date(t)).map((x) => [x.type, +x.value]));
  return new Date(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}
