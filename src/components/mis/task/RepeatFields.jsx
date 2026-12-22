"use client";

// "Repeat" part of the task form: how often, until when, and the dates it gives (worked out by the server).

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { misTaskApi, fmtDate } from "@/lib/misTasks";

export const NO_REPEAT = { type: "", every: 2, unit: "week", weekdays: [], dates: [], skipDaysOff: false, end: "never", endDate: "", count: "" };

export const REPEAT_TYPES = [
  ["", "Does not repeat"], ["daily", "Daily"], ["weekdays", "On chosen weekdays"], ["weekly", "Weekly"],
  ["monthly", "Monthly"], ["yearly", "Yearly"], ["custom", "Every … days / weeks / months"], ["dates", "On chosen dates"],
];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const box = "border border-[#8f8f8f] rounded-sm px-2 h-[30px] text-sm bg-white outline-none focus:border-blue-700";

/** Form state → what the API takes. */
export const repeatPayload = (r) => ({
  type: r.type, skipDaysOff: r.skipDaysOff,
  ...(r.type === "custom" ? { every: Number(r.every), unit: r.unit } : {}),
  ...(r.type === "weekdays" || (r.type === "custom" && r.unit === "week") ? { weekdays: r.weekdays } : {}),
  ...(r.type === "dates" ? { dates: r.dates } : {
    endDate: r.end === "date" ? r.endDate || null : null, count: r.end === "count" ? Number(r.count) || null : null,
  }),
});
export const repeatFrom = (r) => ({ ...NO_REPEAT, ...r, weekdays: r.weekdays || [], dates: r.dates || [],
  end: r.endDate ? "date" : r.count ? "count" : "never", endDate: r.endDate || "", count: r.count || "" });

/** What is missing, in words; "" when it can be saved. */
export const repeatError = (r, startDate) => {
  if (!r.type) return "";
  if (r.type === "dates") return r.dates.length ? "" : "Add at least one date";
  if (!startDate) return "Pick the start date";
  if (r.type === "weekdays" && !r.weekdays.length) return "Pick at least one weekday";
  if (r.type === "custom" && !(Number(r.every) >= 1)) return "Write a number of 1 or more";
  if (r.end === "date" && !r.endDate) return "Pick the last date";
  if (r.end === "date" && r.endDate < startDate) return "The last date is before the start date";
  if (r.end === "count" && !(Number(r.count) >= 1)) return "Write how many times";
  return "";
};

export default function RepeatFields({ value: r, onChange, startDate, noun = "task" }) {
  const [day, setDay] = useState("");
  const [seen, setSeen] = useState(null);           // { text, dates, total } of the present rule
  const set = (p) => onChange({ ...r, ...p });
  const error = repeatError(r, startDate);
  const key = r.type && !error ? JSON.stringify({ startDate, repeat: repeatPayload(r) }) : "";

  useEffect(() => {
    if (!key) return undefined;
    let alive = true;
    const t = setTimeout(() => misTaskApi.previewSeries(JSON.parse(key))
      .then((x) => alive && setSeen({ key, ...x?.data })).catch((e) => alive && setSeen({ key, error: e?.message })), 300);
    return () => { alive = false; clearTimeout(t); };
  }, [key]);
  const shown = seen?.key === key ? seen : null;
  const addDay = (d) => { if (d && !r.dates.includes(d)) set({ dates: [...r.dates, d].sort() }); setDay(""); };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Repeat" value={r.type} onChange={(e) => set({ type: e.target.value })} className={box}>
          {REPEAT_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        {r.type === "custom" && (
          <span className="inline-flex items-center gap-1.5 text-sm">
            every
            <input type="number" min={1} max={365} aria-label="Repeat every" value={r.every} onChange={(e) => set({ every: e.target.value })} className={`${box} w-16`} />
            <select aria-label="Repeat unit" value={r.unit} onChange={(e) => set({ unit: e.target.value })} className={box}>
              {["day", "week", "month", "year"].map((u) => <option key={u} value={u}>{u}(s)</option>)}
            </select>
          </span>
        )}
        {r.type === "dates" && (
          <span className="inline-flex items-center gap-1.5">
            <input type="date" aria-label="Add a date" value={day} onChange={(e) => setDay(e.target.value)} className={box} />
            <button type="button" onClick={() => addDay(day)} disabled={!day} className={`${box} px-3 hover:bg-gray-50 disabled:opacity-50`}>Add date</button>
          </span>
        )}
      </div>

      {(r.type === "weekdays" || (r.type === "custom" && r.unit === "week")) && (
        <div className="flex" role="group" aria-label="Weekdays">
          {DAYS.map((d, i) => {
            const on = r.weekdays.includes(i);
            return (
              <button key={d} type="button" aria-pressed={on}
                onClick={() => set({ weekdays: on ? r.weekdays.filter((x) => x !== i) : [...r.weekdays, i].sort() })}
                className={`h-[30px] px-2.5 text-[13px] border border-[#8f8f8f] -ml-px first:ml-0 ${on ? "bg-[#7fc3d4] font-semibold" : "bg-white hover:bg-gray-50"}`}>{d}</button>
            );
          })}
        </div>
      )}
      {r.type === "dates" && r.dates.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {r.dates.map((d) => (
            <button key={d} type="button" title="Remove" onClick={() => set({ dates: r.dates.filter((x) => x !== d) })}
              className="inline-flex items-center gap-1 border border-[#b5b5b5] bg-white px-1.5 text-[12px] hover:text-red-700">{fmtDate(d)} <X size={11} /></button>
          ))}
        </div>
      )}
      {r.type && r.type !== "dates" && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>Ends</span>
          <select aria-label="Ends" value={r.end} onChange={(e) => set({ end: e.target.value })} className={box}>
            <option value="never">Never</option><option value="date">On a date</option><option value="count">After some times</option>
          </select>
          {r.end === "date" && <input type="date" aria-label="Last date" min={startDate} value={r.endDate} onChange={(e) => set({ endDate: e.target.value })} className={box} />}
          {r.end === "count" && <><input type="number" min={1} max={1000} aria-label="Number of times" value={r.count} onChange={(e) => set({ count: e.target.value })} className={`${box} w-20`} /> times</>}
        </div>
      )}
      {r.type && (
        <label className="flex items-center gap-1.5 text-sm">
          <input type="checkbox" checked={r.skipDaysOff} onChange={(e) => set({ skipDaysOff: e.target.checked })} /> Leave out weekly offs and holidays
        </label>
      )}
      {r.type && (
        <p className="text-[12px] text-gray-700" aria-live="polite">
          {error || shown?.error ? <span className="text-red-700">{error || shown.error}</span> : shown ? (
            <><b>{shown.text}.</b> {shown.total != null && `${shown.total} ${noun}${shown.total === 1 ? "" : "s"}. `}
              {shown.dates.slice(0, 6).map(fmtDate).join(", ")}{(shown.total ?? 99) > 6 ? " …" : ""}</>
          ) : "Working out the dates…"}
        </p>
      )}
    </div>
  );
}
