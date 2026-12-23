"use client";

// Calendar of the Task page: tasks, coming dates of repeating tasks, events, meetings, notices, holidays, leave and
// reminders of one person. Month / Week / Day / List. Click an empty day or hour to add something there.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, Loader2, Repeat } from "lucide-react";
import { toast } from "sonner";
import StepTabs from "@/components/common/StepTabs";
import SearchableSelect from "@/components/common/SearchableSelect";
import { Btn, HrDialog } from "@/components/hr/common/HrKit";
import { misTaskApi, TASKS_CHANGED, fmtDate, todayISO } from "@/lib/misTasks";
import {
  GROUPS, bars, blocks, dateText, daysFrom, groupOf, hm, isTimed, minutes, monday, moveBy, periodOf, periodTitle, timeText,
} from "@/lib/misCalendar";
import CalendarEntryDialog from "./CalendarEntryDialog";

const VIEWS = [{ value: "month", label: "Month" }, { value: "week", label: "Week" }, { value: "day", label: "Day" }, { value: "list", label: "List" }];
const HOUR = 44;            // px of one hour
const LANE = 21;            // px of one bar
const MONTH_LANES = 4;      // bars of a day before "+ more"
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const OPEN_TO = { me: "Only me", people: "Invited people", project: "Everyone in the project", all: "Everyone in the company" };

const readPref = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const writePref = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

const look = (i) => {
  const g = GROUPS[groupOf(i)] || GROUPS.solo;
  return { backgroundColor: g.bg, borderColor: g.line, borderStyle: g.dashed ? "dashed" : "solid" };
};
const stateText = (i) => (i.overdue ? "Overdue" : i.toAccept ? "To accept" : i.status || "");

function Label({ i, withTime }) {
  const done = i.status === "Done";
  return (
    <>
      {done && <Check size={11} className="inline shrink-0 mr-0.5 -mt-0.5" aria-label="Done" />}
      {i.repeats && <Repeat size={10} className="inline shrink-0 mr-0.5 -mt-0.5" aria-label="Repeats" />}
      {withTime && i.startTime && <span className="tabular-nums mr-1">{i.startTime}</span>}
      <span className={i.overdue ? "text-red-700 font-semibold" : done ? "text-gray-600" : ""}>{i.title}</span>
    </>
  );
}
const hint = (i) => [i.title, timeText(i), GROUPS[groupOf(i)]?.label, i.projectCode, i.place, stateText(i)].filter(Boolean).join(" · ");

/** One row of days with bars; `max` = how many before "+ more". */
function Bars({ days, items, max = Infinity, top = 0, onOpen, onMore }) {
  const all = bars(items, days);
  const lanes = all.reduce((n, b) => Math.max(n, b.lane + 1), 0);
  const shown = lanes > max ? max - 1 : lanes;
  return (
    <>
      {all.filter((b) => b.lane < shown).map((b) => (
        <button key={b.item.key} type="button" title={hint(b.item)} onClick={(e) => { e.stopPropagation(); onOpen(b.item); }}
          className={`absolute z-[1] truncate text-left text-[12px] leading-[17px] px-1 border text-black hover:brightness-95 focus-visible:outline-2 focus-visible:outline-blue-700 ${b.before ? "border-l-0" : "border-l-[3px]"} ${b.after ? "border-r-0" : ""}`}
          style={{ ...look(b.item), top: top + b.lane * LANE, height: LANE - 2, left: `calc(${(b.from * 100) / days.length}% + ${b.before ? 0 : 2}px)`, width: `calc(${(b.span * 100) / days.length}% - ${(b.before ? 0 : 2) + (b.after ? 0 : 3)}px)` }}>
          <Label i={b.item} withTime />
        </button>
      ))}
      {lanes > max && days.map((d, n) => {
        const left = all.filter((b) => b.lane >= shown && b.from <= n && b.from + b.span > n).length;
        return left > 0 && (
          <button key={d} type="button" onClick={(e) => { e.stopPropagation(); onMore(d); }} className="absolute z-[1] text-[12px] text-blue-800 px-1 hover:underline"
            style={{ top: top + shown * LANE, left: `calc(${(n * 100) / days.length}% + 2px)` }}>+ {left} more</button>
        );
      })}
    </>
  );
}

function Month({ date, from, to, items, today, off, onOpen, onDay, onAdd }) {
  const month = date.slice(0, 7), weeks = [];
  for (let d = from; d <= to; d = daysFrom(d, 8)[7]) weeks.push(daysFrom(d, 7));
  return (
    <div className="border border-[#b5b5b5] bg-white overflow-x-auto">
      <div className="min-w-[640px]">
        <div className="grid grid-cols-7 bg-[#d9d9d9] text-[13px] font-semibold">
          {WEEKDAYS.map((d) => <div key={d} className="px-2 py-1 border-r border-[#b5b5b5] last:border-r-0">{d}</div>)}
        </div>
        {weeks.map((days) => (
          <div key={days[0]} className="relative grid grid-cols-7 border-t border-[#b5b5b5]" style={{ height: 26 + MONTH_LANES * LANE + 4 }}>
            {days.map((d) => (
              <div key={d} onClick={() => onAdd(d)} className={`border-r border-[#d0d0d0] last:border-r-0 cursor-pointer hover:bg-[#f2f8fb] ${off.has(d) ? "bg-[#f3f3f3]" : ""}`}>
                <button type="button" aria-label={`Open ${dateText(d, { day: "numeric", month: "long" })}`} onClick={(e) => { e.stopPropagation(); onDay(d); }}
                  className={`m-0.5 min-w-[22px] h-[21px] px-1 text-[12px] text-left hover:underline ${d === today ? "bg-[#7c3aed] text-white font-bold text-center rounded-sm" : d.slice(0, 7) === month ? "font-semibold" : "text-gray-500"}`}>
                  {Number(d.slice(8))}{d.endsWith("-01") && d !== today ? ` ${dateText(d, { month: "short" })}` : ""}
                </button>
              </div>
            ))}
            <Bars days={days} items={items} max={MONTH_LANES} top={25} onOpen={onOpen} onMore={onDay} />
          </div>
        ))}
      </div>
    </div>
  );
}

function Hours({ days, items, today, off, hours, onOpen, onDay, onAdd }) {
  const box = useRef(null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(t); }, []);
  const open = minutes(hours.start), shut = minutes(hours.end);
  useEffect(() => { if (box.current) box.current.scrollTop = Math.max(0, (open / 60 - 1) * HOUR); }, [open]);
  const whole = items.filter((i) => !isTimed(i));
  const lanes = bars(whole, days).reduce((n, b) => Math.max(n, b.lane + 1), 0);
  const cols = { gridTemplateColumns: `52px repeat(${days.length}, minmax(0, 1fr))` };
  return (
    <div className="border border-[#b5b5b5] bg-white overflow-x-auto">
      <div className={days.length > 1 ? "min-w-[720px]" : ""}>
        <div ref={box} className="max-h-[62vh] overflow-y-auto">
          <div className="sticky top-0 z-[5] bg-white border-b border-[#8f8f8f]">
            <div className="grid bg-[#d9d9d9] text-[13px]" style={cols}>
              <div />
              {days.map((d) => (
                <button key={d} type="button" onClick={() => onDay(d)} className={`px-2 py-1 text-left border-l border-[#b5b5b5] hover:underline ${d === today ? "bg-[#f1eaff] text-[#5b21b6] font-bold" : "font-semibold"}`}>
                  {dateText(d, { weekday: "short", day: "numeric", month: "short" })}
                </button>
              ))}
            </div>
            <div className="grid" style={cols}>
              <div className="text-[11px] text-gray-600 px-1 py-1">All day</div>
              <div className="relative grid max-h-[150px] overflow-y-auto" style={{ gridColumn: `span ${days.length}`, gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
                {days.map((d) => <div key={d} onClick={() => onAdd(d)} className={`border-l border-[#d0d0d0] cursor-pointer hover:bg-[#f2f8fb] ${off.has(d) ? "bg-[#f3f3f3]" : ""}`} style={{ height: Math.max(1, lanes) * LANE + 6 }} />)}
                <Bars days={days} items={whole} top={3} onOpen={onOpen} />
              </div>
            </div>
          </div>
          <div className="grid" style={cols}>
            <div className="relative" style={{ height: 24 * HOUR }}>
              {daysFrom(today, 23).map((_, h) => <span key={h} className="absolute right-1 text-[11px] text-gray-600 tabular-nums" style={{ top: (h + 1) * HOUR - 8 }}>{hm((h + 1) * 60)}</span>)}
            </div>
            {days.map((d) => (
              <div key={d} className="relative border-l border-[#d0d0d0] cursor-pointer" style={{ height: 24 * HOUR, backgroundColor: off.has(d) ? "#f3f3f3" : "#fff",
                backgroundImage: `linear-gradient(#e2e2e2 1px, transparent 1px)${off.has(d) ? "" : `, linear-gradient(#f3f3f3 ${(open / 60) * HOUR}px, transparent 0, transparent ${(shut / 60) * HOUR}px, #f3f3f3 0)`}`, backgroundSize: `100% ${HOUR}px${off.has(d) ? "" : ", 100% 100%"}` }}
                onClick={(e) => onAdd(d, hm(Math.min(1410, Math.floor(((e.clientY - e.currentTarget.getBoundingClientRect().top) / HOUR) * 2) * 30)))}>
                {blocks(items.filter((i) => isTimed(i) && i.startDate === d)).map((b) => (
                  <button key={b.item.key} type="button" title={hint(b.item)} onClick={(e) => { e.stopPropagation(); onOpen(b.item); }}
                    className="absolute overflow-hidden border border-l-[3px] px-1 text-left text-[12px] leading-[15px] text-black hover:brightness-95 focus-visible:outline-2 focus-visible:outline-blue-700 flex flex-col justify-start"
                    style={{ ...look(b.item), top: (b.top / 60) * HOUR + 1, height: (b.height / 60) * HOUR - 2, left: `calc(${(b.col * 100) / b.cols}% + 1px)`, width: `calc(${100 / b.cols}% - 4px)` }}>
                    <span className={b.height < 45 ? "truncate w-full" : ""}><Label i={b.item} /></span>
                    {b.height >= 45 && <span className="text-[11px] text-gray-700 tabular-nums">{timeText(b.item)}{b.item.place ? ` · ${b.item.place}` : ""}</span>}
                  </button>
                ))}
                {d === today && <div aria-hidden className="absolute left-0 right-0 border-t-2 border-red-600 pointer-events-none" style={{ top: ((now.getHours() * 60 + now.getMinutes()) / 60) * HOUR }} />}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function List({ from, items, today, onOpen, onDay }) {
  const byDay = new Map();
  items.forEach((i) => { const d = i.startDate < from ? from : i.startDate; byDay.set(d, [...(byDay.get(d) || []), i]); });
  if (!byDay.size) return <div className="border border-dashed border-[#b5b5b5] bg-white py-14 text-center text-sm text-gray-600">Nothing on the calendar in this month</div>;
  return (
    <div className="border border-[#b5b5b5] bg-white">
      {[...byDay].sort(([a], [b]) => a.localeCompare(b)).map(([d, rows]) => (
        <div key={d} className="sm:flex border-b border-[#b5b5b5] last:border-b-0">
          <button type="button" onClick={() => onDay(d)} className={`block w-full sm:w-36 shrink-0 px-2 py-1.5 text-left text-[13px] hover:underline ${d === today ? "bg-[#f1eaff] text-[#5b21b6] font-bold" : "bg-[#f2f2f2] font-semibold"}`}>
            {dateText(d, { weekday: "short", day: "numeric", month: "short" })}
          </button>
          <div className="flex-1 min-w-0">
            {rows.map((i) => (
              <button key={i.key} type="button" onClick={() => onOpen(i)} className="w-full flex flex-wrap items-center gap-x-3 px-2 py-1 text-left text-[13px] border-b border-[#e2e2e2] last:border-b-0 hover:bg-[#f2f8fb]">
                <span className="w-24 shrink-0 tabular-nums text-gray-700">{timeText(i) || "All day"}</span>
                <span className="border border-l-[4px] px-1.5 text-[11px] whitespace-nowrap" style={look(i)}>{GROUPS[groupOf(i)]?.label}</span>
                <span className="font-medium min-w-0 break-words"><Label i={i} /></span>
                <span className="text-gray-600">{[i.endDate > i.startDate && `until ${fmtDate(i.endDate)}`, i.projectCode, i.place].filter(Boolean).join(" · ")}</span>
                <span className={`ml-auto whitespace-nowrap ${i.overdue ? "text-red-700 font-semibold" : "text-gray-700"}`}>{stateText(i)}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Everything about an item that is not a task (tasks open their own panel). */
function Detail({ item: i, onClose, onEdit, onChanged }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const cancel = async (date) => {
    if (!window.confirm(date ? `Cancel only ${fmtDate(date)}?` : `Cancel "${i.title}"${i.repeats ? " on every date" : ""}?`)) return;
    setBusy(true);
    try {
      await misTaskApi.cancelEntry(i.entryId, date);
      toast.success("Cancelled");
      onClose(); onChanged();
    } catch (e) { toast.error(e?.message || "Could not cancel it"); } finally { setBusy(false); }
  };
  const rows = [
    ["Date", `${fmtDate(i.startDate)}${i.endDate > i.startDate ? ` to ${fmtDate(i.endDate)}` : ""}`], ["Time", timeText(i) || "All day"],
    ["Repeats", i.repeatText], ["Place", i.place], ["Site Code", i.projectCode], ["Status", i.status], ["Note", i.note],
    ["Written by", i.byName], ["For", i.audience && (i.audience === "people" ? i.guests.map((g) => g.name).join(", ") : OPEN_TO[i.audience])], ["Details", i.details],
  ].filter(([, v]) => v);
  return (
    <HrDialog open title={GROUPS[groupOf(i)]?.label} onClose={onClose} width={480} footer={<>
      {i.canEdit && i.repeats && <Btn kind="plain" disabled={busy} onClick={() => cancel(i.startDate)}>Cancel This Date</Btn>}
      {i.canEdit && <Btn kind="danger" disabled={busy} onClick={() => cancel()}>{i.repeats ? "Cancel All" : `Cancel ${i.kind}`}</Btn>}
      {i.canEdit && <Btn kind="primary" onClick={() => onEdit(i.entryId)}>Edit</Btn>}
      {i.link && <Btn kind="primary" onClick={() => router.push(i.link)}>Open</Btn>}
      {!i.canEdit && !i.link && <Btn kind="plain" onClick={onClose}>Close</Btn>}
    </>}>
      <p className="text-[15px] font-semibold break-words">{i.title}</p>
      <dl className="grid grid-cols-[100px_1fr] gap-y-1 text-[13px]">
        {rows.map(([k, v]) => [<dt key={k} className="text-[#1c3a5e]">{k}</dt>, <dd key={`${k}v`} className="whitespace-pre-wrap break-words">{v}</dd>])}
      </dl>
      {i.type === "planned" && <p className="text-[12px] text-gray-600">The task is created on that day. Change or stop it on the Solo Tasks tab.</p>}
    </HrDialog>
  );
}

/**
 *   startDate  — day to open at (from a notification)
 *   people     — [{ value, label }] whose calendars I may open; empty = only mine
 *   onNewTask  — ({ startDate, startTime, dueDate }) opens the task form
 */
export default function CalendarView({ startDate, people = [], myId, onOpenTask, onNewTask }) {
  const [view, setView] = useState(() => (typeof window !== "undefined" && window.innerWidth < 640 ? "list" : readPref("mis-calendar-view", "month")));
  const [date, setDate] = useState(startDate || todayISO());
  const [person, setPerson] = useState("");
  const [hidden, setHidden] = useState(() => readPref("mis-calendar-hidden", []));
  const [got, setGot] = useState(null);                 // { key, data } of the last answer
  const [error, setError] = useState("");
  const [detail, setDetail] = useState(null);
  const [form, setForm] = useState(null);               // { startDate, startTime } new · { id } edit

  const [from, to] = periodOf(view, date);
  const key = `${from}|${to}|${person}`;
  const wanted = useRef(key);
  const load = useCallback(() => {
    const [a, b, userId] = key.split("|");
    wanted.current = key;
    return misTaskApi.calendar({ from: a, to: b, userId })
      .then((r) => { if (wanted.current === key) { setGot({ key, data: r?.data }); setError(""); } })
      .catch((e) => { if (wanted.current === key) setError(e?.message || "Could not load the calendar"); });
  }, [key]);
  useEffect(() => {
    load();
    window.addEventListener(TASKS_CHANGED, load);
    return () => window.removeEventListener(TASKS_CHANGED, load);
  }, [load]);

  const data = got?.data;
  const loading = got?.key !== key && !error;
  const items = useMemo(() => (got?.key === key ? data.items : []).filter((i) => !hidden.includes(groupOf(i))), [got, key, data, hidden]);
  const off = useMemo(() => new Set(data?.daysOff || []), [data]);
  const today = data?.today || todayISO();
  const mine = !person || person === String(myId);

  const change = (v) => { setView(v); writePref("mis-calendar-view", v); };
  const toggle = (g) => { const next = hidden.includes(g) ? hidden.filter((x) => x !== g) : [...hidden, g]; setHidden(next); writePref("mis-calendar-hidden", next); };
  const openDay = (d) => { setDate(d); change("day"); };
  const open = (i) => (i.taskId ? onOpenTask(i.taskId) : setDetail(i));
  const add = (d, t) => { if (mine) setForm({ startDate: d, startTime: t || "" }); };
  const shared = { items, today, off, onOpen: open, onDay: openDay, onAdd: add };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 border border-[#b5b5b5] bg-[#f2f2f2] px-2 py-1.5">
        <Btn kind="plain" onClick={() => setDate(today)}>Today</Btn>
        <span className="inline-flex">
          <button type="button" aria-label="Earlier" onClick={() => setDate(moveBy(view, date, -1))} className="h-[30px] w-8 border border-[#8f8f8f] bg-white flex items-center justify-center hover:bg-gray-50"><ChevronLeft size={16} /></button>
          <button type="button" aria-label="Later" onClick={() => setDate(moveBy(view, date, 1))} className="h-[30px] w-8 -ml-px border border-[#8f8f8f] bg-white flex items-center justify-center hover:bg-gray-50"><ChevronRight size={16} /></button>
        </span>
        <b className="text-[15px]" aria-live="polite">{periodTitle(view, date)}</b>
        <input type="date" aria-label="Go to date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="h-[30px] border border-[#8f8f8f] rounded-sm px-2 text-sm bg-white" />
        {loading && <Loader2 size={16} className="animate-spin text-gray-500" aria-label="Loading" />}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {people.length > 1 && <div className="w-56"><SearchableSelect options={people} value={person} clearLabel="My calendar" placeholder="My calendar" onChange={(v) => setPerson(v ? String(v) : "")} /></div>}
          <Btn kind="primary" disabled={!mine} onClick={() => setForm({ startDate: date < today && view !== "day" ? today : date, startTime: "" })}>Add to Calendar</Btn>
        </div>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <StepTabs label="Calendar view" value={view} onChange={change} tabs={VIEWS} />
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[12px]" role="group" aria-label="Show on the calendar">
          {Object.entries(GROUPS).map(([g, s]) => (
            <label key={g} className="inline-flex items-center gap-1 cursor-pointer select-none">
              <input type="checkbox" checked={!hidden.includes(g)} onChange={() => toggle(g)} />
              <span aria-hidden className="w-3.5 h-3.5 border border-l-[3px]" style={{ backgroundColor: s.bg, borderColor: s.line, borderStyle: s.dashed ? "dashed" : "solid" }} />{s.label}
            </label>
          ))}
        </div>
      </div>
      {error ? <p className="py-10 text-center text-sm text-red-700">{error}</p>
        : view === "month" ? <Month date={date} from={from} to={to} {...shared} />
          : view === "list" ? (loading ? null : <List from={from} {...shared} />)
            : <Hours days={view === "day" ? [date] : daysFrom(monday(date), 7)} hours={data?.hours || { start: "09:30", end: "18:30" }} {...shared} />}
      {mine && data?.undated > 0 && <p className="text-[12px] text-gray-600">{data.undated} open task{data.undated > 1 ? "s have" : " has"} no date, so {data.undated > 1 ? "they are" : "it is"} not on the calendar.</p>}
      {detail && <Detail item={detail} onClose={() => setDetail(null)} onChanged={load} onEdit={(id) => { setDetail(null); setForm({ id }); }} />}
      {form && <CalendarEntryDialog at={form} canPost={data?.canPost} onClose={() => setForm(null)} onSaved={load}
        onTask={(when) => { setForm(null); onNewTask(when); }} />}
    </div>
  );
}
