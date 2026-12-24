"use client";

import { X } from "lucide-react";
import { BIRTHDAYS, EVENTS } from "@/config/events.config";
import { birthdayPreview, setPreview } from "@/lib/eventDay";
import { useEvent } from "./useEvent";

const days = EVENTS.flatMap((e) => [e.on].flat().map((d) => ({ d, name: e.name })))
  .concat({ d: "12-24", name: "Christmas Eve" }, { d: "12-25", name: "Christmas" })
  .sort((a, b) => { const [x, y] = [a, b].map((v) => v.d.split("-").map(Number)); return x[0] - y[0] || x[1] - y[1]; });
const label = (d) => new Date(2024, d.split("-")[0] - 1, d.split("-")[1]).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/** Only while a day is being tried with ?day=…: pick another day, play it again, or stop. */
export default function PreviewBar() {
  const { preview } = useEvent();
  const value = preview.b ? `b:${preview.t || ""}` : preview.d;
  const pick = (v) => {
    if (v.startsWith("b:")) setPreview(birthdayPreview(BIRTHDAYS.find((b) => b.key === v.slice(2)) || BIRTHDAYS[0]));
    else setPreview({ d: v, g: preview.g });
  };
  return (
    <div data-keep-colors="art" className="fixed bottom-2 left-1/2 z-[10003] flex max-w-[96vw] -translate-x-1/2 items-center gap-1.5 rounded border border-black/30 bg-white px-2 py-1.5 text-[12px] text-black shadow-lg print:hidden">
      <label className="flex min-w-0 items-center gap-1.5">
        <span className="hidden whitespace-nowrap sm:inline">Trying out</span>
        <select value={value} onChange={(e) => pick(e.target.value)} className="h-7 min-w-0 rounded border border-black/30 bg-white px-1">
          {!days.some((x) => x.d === value) && !preview.b && <option value={value}>{label(value)}: ordinary day</option>}
          <optgroup label="Birthday">
            {BIRTHDAYS.map((b) => <option key={b.id} value={`b:${b.key}`}>{b.theme} ({b.for || "neutral"})</option>)}
          </optgroup>
          <optgroup label="Days of the year">
            {days.map((x) => <option key={x.d} value={x.d}>{label(x.d)}: {x.name}</option>)}
          </optgroup>
        </select>
      </label>
      {!preview.b && (
        <select aria-label="As" value={preview.g || ""} onChange={(e) => setPreview({ ...preview, g: e.target.value || undefined })} className="h-7 rounded border border-black/30 bg-white px-1">
          <option value="">As anyone</option><option>Female</option><option>Male</option>
        </select>
      )}
      <button type="button" className="h-7 cursor-pointer rounded border border-black/30 px-2 hover:bg-black/5" onClick={() => setPreview(preview)}>Replay</button>
      <button type="button" aria-label="Stop trying out" className="grid h-7 w-7 cursor-pointer place-items-center rounded hover:bg-black/5" onClick={() => setPreview(null)}><X size={15} /></button>
    </div>
  );
}
