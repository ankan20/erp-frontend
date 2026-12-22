"use client";

// Daily Task Sheet — one person's day as a table, like the Excel sheet it replaces:
// Sl No · Type · Site Code · Task Description · Job Qty · Completed Qty · Job Unit · Start · End · Minutes · Status.
// Status % = Completed Qty ÷ Job Qty; it is typed only for a task without a job qty and for team parts.
// Own report: add rows and change times / % done. Reports of people below: read only.

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import SearchableSelect from "@/components/common/SearchableSelect";
import { Btn } from "@/components/hr/common/HrKit";
import { misTaskApi, DONE_BANDS, TASKS_CHANGED, currentProject, doneBand, fmtDate, todayISO } from "@/lib/misTasks";
import { MisModal, btnPrimary, btnSecondary, inputCls } from "./MisModal";

const TH = "border border-gray-700 bg-[#fce4d6] px-2 py-1.5 text-[13px] font-bold text-black";
const TD = "border border-gray-700 px-2 py-1 text-[13px] text-black";
const CELL = "w-full bg-transparent px-1 h-7 text-[13px] rounded-sm outline-none border border-transparent hover:border-gray-300 focus:border-blue-500 focus:bg-white";
const NEW_CELL = "w-full bg-white px-1 h-7 text-[13px] rounded-sm outline-none border border-gray-300 focus:border-blue-500";

const num = (v) => (v == null ? "-" : String(v));
// same rule as the server: rounded down, only the full quantity is 100
const percent = (done, qty) => (Number(qty) > 0 ? Math.min(100, Math.floor(Math.round(Number(done || 0) * 1e4) / Number(qty) / 100 + 1e-9)) : null);

const shiftDay = (iso, n) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};
const minutes = (a, b) => {
  if (!a || !b) return null;
  const m = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  return m(b) - m(a);
};

export default function DailyReportView({ myId, onOpenTask }) {
  const [meta, setMeta] = useState(null);
  const [day, setDay] = useState(todayISO);
  const [who, setWho] = useState("");               // "" = me · "all" · user id
  const [openToo, setOpenToo] = useState(true);    // today: also my unfinished tasks of earlier days
  const [data, setData] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [typesOpen, setTypesOpen] = useState(false);
  const [undo, setUndo] = useState(0);              // bumped to put the saved values back in the cells
  const latest = useRef(0);

  const loadMeta = useCallback(() => misTaskApi.dailyMeta().then((r) => setMeta(r?.data || null))
    .catch((e) => toast.error(e?.message || "Could not load the report")), []);
  useEffect(() => { loadMeta(); }, [loadMeta]);

  const load = useCallback(async () => {
    const n = ++latest.current;                     // a slow answer for an old date must not win
    try {
      const r = await misTaskApi.daily({ date: day, userId: who, open: openToo && !who ? 1 : "" });
      if (n === latest.current) setData(r?.data || null);
    } catch (e) {
      if (n === latest.current) { setData({ sheets: [], noReport: [] }); toast.error(e?.message || "Could not load the report"); }
    }
  }, [day, who, openToo]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load on filter change
    load();
    window.addEventListener(TASKS_CHANGED, load);
    return () => window.removeEventListener(TASKS_CHANGED, load);
  }, [load]);

  const save = async (row, change) => {
    const finishes = change.progress === 100 || (change.doneQty != null && change.doneQty === row.jobQty);
    const go = async () => {
      try {
        await misTaskApi.saveDay(row.taskId, { date: day, ...change });     // fires TASKS_CHANGED → reload
        if (finishes) toast.success(`${row.taskCode} is Done`);
      } catch (e) {
        toast.error(e?.message || "Could not save");
        setUndo((n) => n + 1);
        load();
      }
    };
    if (!finishes) return go();
    if (row.status === "To Do" && !(row.startTime && row.endTime)) {
      toast.error("Fill the start and end time first, then complete the task");
      return setUndo((n) => n + 1);
    }
    return setConfirm({
      title: `Mark "${row.title}" Done?`,
      description: "All of it is completed, so the task becomes Done and is locked. Only a senior can reopen it.",
      confirmLabel: "Mark Done", onConfirm: go,
    });
  };

  const today = data?.today || todayISO();
  const people = (meta?.people || []).filter((p) => p.id !== myId);
  const options = [
    { value: "all", label: "Everyone I can see" },
    ...people.map((p) => ({ value: String(p.id), label: p.empCode ? `${p.name} (${p.empCode})` : p.name })),
  ];

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 border border-[#b5b5b5] bg-[#f2f2f2] px-2 py-1.5">
        <div className="flex items-center">
          <button type="button" aria-label="Previous day" onClick={() => setDay(shiftDay(day, -1))} className="h-[30px] px-1.5 border border-[#8f8f8f] bg-white hover:bg-gray-50"><ChevronLeft size={15} /></button>
          <input type="date" aria-label="Report date" value={day} max={today} onChange={(e) => e.target.value && setDay(e.target.value)}
            className="h-[30px] border-y border-[#8f8f8f] px-2 text-sm bg-white outline-none" />
          <button type="button" aria-label="Next day" disabled={day >= today} onClick={() => setDay(shiftDay(day, 1))} className="h-[30px] px-1.5 border border-[#8f8f8f] bg-white hover:bg-gray-50 disabled:opacity-40"><ChevronRight size={15} /></button>
        </div>
        {people.length > 0 && (
          <div className="w-64">
            <SearchableSelect options={options} value={who} clearLabel="My report" placeholder="My report" onChange={(v) => setWho(v ?? "")} />
          </div>
        )}
        {!who && day === today && (
          <label className="inline-flex items-center gap-1.5 text-sm text-gray-700 cursor-pointer select-none">
            <input type="checkbox" checked={openToo} onChange={(e) => setOpenToo(e.target.checked)} /> Show my pending tasks
          </label>
        )}
        {meta?.canSetTypes && (
          <Btn kind="plain" className="ml-auto" onClick={() => setTypesOpen(true)}>Task Types</Btn>
        )}
      </div>

      {!who && (
        <p className="text-[13px] text-black">
          1. Write your task in the last row and press <b>Add</b>. &nbsp; 2. Fill <b>Completed Qty</b> (total so far). The % is worked out by itself.
        </p>
      )}

      {!data || !meta ? (
        <div className="flex items-center justify-center py-16 text-gray-500 gap-2 text-sm"><Loader2 size={16} className="animate-spin" /> Loading…</div>
      ) : (
        <>
          {data.sheets.map((s) => (
            <Sheet key={`${s.userId}-${data.date}`} sheet={s} date={data.date} meta={meta} undo={undo} onSave={save} onOpenTask={onOpenTask} />
          ))}
          {!data.sheets.length && who === "all" && <p className="py-10 text-center text-sm text-gray-600">Nobody has a report for this day.</p>}
          {data.noReport?.length > 0 && (
            <p className="text-sm text-gray-700"><b>No report on {fmtDate(data.date)}:</b> {data.noReport.join(", ")}</p>
          )}
        </>
      )}

      <ConfirmDialog state={confirm} onClose={() => { setConfirm(null); setUndo((n) => n + 1); }} />
      {typesOpen && <TypesDialog types={meta.types} onClose={() => setTypesOpen(false)} onSaved={loadMeta} />}
    </div>
  );
}

/* ─────────────────────────── one person's sheet ─────────────────────────── */

function Sheet({ sheet, date, meta, undo, onSave, onOpenTask }) {
  const worked = sheet.rows.filter((r) => !r.isPending);
  const pending = sheet.rows.filter((r) => r.isPending);
  const lastEnd = sheet.rows.reduce((m, r) => (r.endTime && r.endTime > m ? r.endTime : m), "");
  return (
    <div className="bg-white border border-[#b5b5b5] p-2">
      <div className="grid grid-cols-1 sm:grid-cols-3 items-end gap-1 mb-2 text-sm font-bold text-black">
        <div className="leading-snug">
          <div>Name: {sheet.name}</div>
          <div>Employee Code: {sheet.empCode || "-"}</div>
          <div>Department: {sheet.department || "-"}</div>
        </div>
        <div className="sm:text-center underline text-[15px]">Daily Task Report</div>
        <div className="sm:text-right">Date: {fmtDate(date)}</div>
      </div>
      <div className="overflow-x-auto" data-grid="off" data-enter="native">
        <table className="w-full min-w-[1180px] border-collapse">
          <thead>
            <tr>
              <th className={`${TH} w-12`}>Sl No</th>
              <th className={`${TH} w-20`}>Type</th>
              <th className={`${TH} w-32`}>Site Code</th>
              <th className={`${TH} min-w-[230px]`}>Task Description</th>
              <th className={`${TH} w-20`}>Job Qty</th>
              <th className={`${TH} w-24`}>Completed Qty</th>
              <th className={`${TH} w-24`}>Job Unit</th>
              <th className={`${TH} w-28`}>Start Time</th>
              <th className={`${TH} w-28`}>End Time</th>
              <th className={`${TH} w-24`}>Duration (In Minutes)</th>
              <th className={`${TH} w-44`}>Status</th>
            </tr>
          </thead>
          <tbody>
            {worked.map((r, i) => (
              <Row key={`${r.taskId}-${undo}`} r={r} no={i + 1} canEdit={sheet.canEdit && !r.isLocked} onSave={onSave} onOpen={() => onOpenTask(r.taskId)} />
            ))}
            {!sheet.rows.length && !sheet.canEdit && (
              <tr><td colSpan={11} className={`${TD} text-center text-gray-600 py-4`}>No tasks on this day</td></tr>
            )}
            {sheet.canEdit && <NewRow key={sheet.rows.length} no={worked.length + 1} date={date} meta={meta} startAt={lastEnd} />}
            <tr>
              <td colSpan={9} className="text-right pr-2 py-1 text-[13px] font-bold">Total</td>
              <td className={`${TD} text-center font-bold tabular-nums`}>{sheet.totalMinutes}</td>
              <td title="Effort Score: % done of each task, weighted by its minutes. Tasks without time are not counted."
                className={`${TD} text-center font-bold ${sheet.effortScore == null ? "" : doneBand(sheet.effortScore).cls}`}>
                Effort Score: {sheet.effortScore ?? "-"}
              </td>
            </tr>
            {pending.length > 0 && (
              <tr><td colSpan={11} className={`${TD} bg-gray-100 font-bold`}>
                Pending tasks <span className="font-normal text-gray-700">— fill time or completed qty when you work on one, and it moves to today&apos;s list</span>
              </td></tr>
            )}
            {pending.map((r, i) => (
              <Row key={`${r.taskId}-${undo}`} r={r} no={i + 1} canEdit={sheet.canEdit && !r.isLocked} onSave={onSave} onOpen={() => onOpenTask(r.taskId)} />
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-[12px] text-black">
        {[["Below 70%", 2], ["70% to 99%", 1], ["100%", 0]].map(([range, i]) => (
          <span key={range} className="inline-flex items-center gap-1">
            <span className={`inline-block w-4 h-3 border border-gray-700 ${DONE_BANDS[i].cls}`} /> {DONE_BANDS[i].label} ({range})
          </span>
        ))}
      </div>
    </div>
  );
}

function Row({ r, no, canEdit, onSave, onOpen }) {
  const clock = r.timeSource === "clock";
  const own = canEdit && !r.isTeam;                  // a team task's qty belongs to the whole team
  const time = (k, label) => (canEdit && !clock
    ? <TimeCell key={r[k] || "-"} value={r[k]} label={`${label} of ${r.title}`} onSave={(v) => onSave(r, { [k]: v })} />
    : <span title={clock ? "From the work clock" : undefined}>{r[k] || (k === "endTime" && r.isRunning ? "Running" : "-")}</span>);
  return (
    <tr>
      <td className={`${TD} text-center`}>{no}</td>
      <td className={`${TD} text-center`}>{r.taskType || "-"}</td>
      <td className={`${TD} text-center`}>{r.siteCode || "Company"}</td>
      <td className={TD}>
        <button type="button" onClick={onOpen} title={`Open ${r.taskCode}`} className="text-left hover:underline break-words">
          {r.title}{r.part ? ` — ${r.part}` : ""}
        </button>
      </td>
      <td className={`${TD} text-center tabular-nums`}>
        {own ? <QtyCell key={num(r.jobQty)} value={r.jobQty} placeholder="Qty" label={`Job qty of ${r.title}`} onSave={(v) => onSave(r, { jobQty: v })} /> : num(r.jobQty)}
      </td>
      <td className={`${TD} text-center tabular-nums ${own && r.jobQty ? "bg-[#fffbe0]" : ""}`}>
        {own && r.jobQty
          ? <QtyCell key={num(r.doneQty)} value={r.doneQty} max={r.jobQty} boxed placeholder="0" label={`Completed qty of ${r.title}`} onSave={(v) => onSave(r, { doneQty: v })} />
          : num(r.doneQty)}
      </td>
      <td className={`${TD} text-center`}>{r.jobUnit || "-"}</td>
      <td className={`${TD} text-center tabular-nums`}>{time("startTime", "Start time")}</td>
      <td className={`${TD} text-center tabular-nums`}>{time("endTime", "End time")}</td>
      <td className={`${TD} text-center tabular-nums`}>{r.minutes ?? "-"}</td>
      <td className={`${TD} text-center font-semibold ${doneBand(r.progress).cls}`}>
        {r.isDone ? "Done" : canEdit && !(own && r.jobQty)
          ? <Percent key={r.progress} value={r.progress} label={`% done of ${r.title}`} onSave={(v) => onSave(r, { progress: v })} />
          : `${doneBand(r.progress).label} ${r.progress}%`}
      </td>
    </tr>
  );
}

// Enter = leave the cell (which saves it). preventDefault, or the same key press would also answer the
// "Mark Done?" question that opens.
const leaveOnEnter = (e) => {
  if (e.key !== "Enter") return;
  e.preventDefault();
  e.currentTarget.blur();
};

// typed time: saved when leaving the cell
function TimeCell({ value, label, onSave }) {
  const [v, setV] = useState(value || "");
  return (
    <input type="time" aria-label={label} value={v} className={`${CELL} text-center`} onChange={(e) => setV(e.target.value)}
      onBlur={() => v !== (value || "") && onSave(v)} onKeyDown={leaveOnEnter} />
  );
}

// job qty / completed qty: saved when leaving the cell
function QtyCell({ value, max, label, boxed, placeholder, onSave }) {
  const [v, setV] = useState(value == null ? "" : String(value));
  const commit = () => {
    const n = Math.round(Number(v) * 100) / 100;
    if (v !== "" && n === value) return;
    if (v === "" || Number.isNaN(n) || n < 0 || (max == null && n === 0) || (max != null && n > max)) {
      if (max != null && n > max) toast.error(`Completed qty cannot be more than the job qty (${max})`);
      setV(value == null ? "" : String(value));
      return;
    }
    onSave(n);
  };
  return (
    <input type="number" min={0} max={max} step="any" aria-label={label} value={v} placeholder={placeholder}
      className={`${boxed ? NEW_CELL : CELL} text-center`} onChange={(e) => setV(e.target.value)}
      onFocus={(e) => e.currentTarget.select()} onBlur={commit} onKeyDown={leaveOnEnter} />
  );
}

function Percent({ value, label, onSave }) {
  const [v, setV] = useState(String(value));
  const commit = () => {
    const n = Math.round(Number(v));
    if (v === "" || Number.isNaN(n) || n < 0 || n > 100) { setV(String(value)); return; }
    if (n !== value) onSave(n);
  };
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      {doneBand(value).label}
      <input type="number" min={0} max={100} step={10} aria-label={label} value={v} onChange={(e) => setV(e.target.value)}
        onFocus={(e) => e.currentTarget.select()} onBlur={commit} onKeyDown={leaveOnEnter}
        className="w-14 h-7 border border-gray-300 rounded-sm px-1 text-right tabular-nums outline-none focus:border-blue-500" />
      %
    </span>
  );
}

/* ─────────────────────────── add a row = create a task ─────────────────────────── */

function NewRow({ no, date, meta, startAt }) {
  const here = currentProject()?.code;
  const [f, setF] = useState({
    title: "", taskType: meta.types[0]?.code || "", jobQty: "1", jobUnit: "Nos", doneQty: "", startTime: startAt, endTime: "",
    projectCode: meta.projects.some((p) => p.code === here) ? here : "",
  });
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const mins = minutes(f.startTime, f.endTime);
  const pct = percent(f.doneQty, f.jobQty);

  const add = async () => {
    if (!f.title.trim()) { toast.error("Write the task description"); return; }
    if (mins != null && mins <= 0) { toast.error("End time must be after start time"); return; }
    if (!(Number(f.jobQty) > 0)) { toast.error("Write the job qty"); return; }
    if (Number(f.doneQty) > Number(f.jobQty)) { toast.error("Completed qty cannot be more than the job qty"); return; }
    if (pct === 100 && !(f.startTime && f.endTime)) { toast.error("Fill the start and end time of a completed task"); return; }
    setSaving(true);
    try {
      await misTaskApi.addDaily({
        ...f, date, title: f.title.trim(), projectCode: f.projectCode || null, jobQty: Number(f.jobQty),
        doneQty: f.doneQty === "" ? null : Number(f.doneQty),
        startTime: f.endTime ? f.startTime : f.startTime === startAt ? "" : f.startTime,   // suggested start alone is not an entry
      });
    } catch (e) {
      toast.error(e?.message || "Could not add the task");
      setSaving(false);
    }
  };
  const input = (k, label, extra) => <input aria-label={label} value={f[k]} onChange={set(k)} disabled={saving} className={NEW_CELL} {...extra} />;

  return (
    <tr className="bg-[#fff8f3]" onKeyDown={(e) => { if (e.key === "Enter" && e.target.tagName === "INPUT") { e.preventDefault(); add(); } }}>
      <td className={`${TD} text-center text-gray-500`}>{no}</td>
      <td className={TD}>
        <select aria-label="Type" value={f.taskType} onChange={set("taskType")} disabled={saving} className={NEW_CELL}>
          {meta.types.map((t) => <option key={t.code} value={t.code} title={t.name}>{t.code}</option>)}
        </select>
      </td>
      <td className={TD}>
        <select aria-label="Site code" value={f.projectCode} onChange={set("projectCode")} disabled={saving} className={NEW_CELL}>
          <option value="">Company</option>
          {meta.projects.map((p) => <option key={p.code} value={p.code} title={p.name}>{p.code}</option>)}
        </select>
      </td>
      <td className={TD}>{input("title", "Task description", { maxLength: 200, placeholder: "Write your task here" })}</td>
      <td className={TD}>{input("jobQty", "Job qty", { type: "number", min: 0, step: "any" })}</td>
      <td className={TD}>{input("doneQty", "Completed qty", { type: "number", min: 0, step: "any", placeholder: "0" })}</td>
      <td className={TD}>
        {input("jobUnit", "Job unit", { list: "daily-units", maxLength: 50 })}
        <datalist id="daily-units">{meta.units.map((u) => <option key={u} value={u} />)}</datalist>
      </td>
      <td className={TD}>{input("startTime", "Start time", { type: "time" })}</td>
      <td className={TD}>{input("endTime", "End time", { type: "time" })}</td>
      <td className={`${TD} text-center tabular-nums text-gray-600`}>{mins > 0 ? mins : "-"}</td>
      <td className={TD}>
        <div className="flex items-center gap-1">
          <span className="tabular-nums whitespace-nowrap">{pct ?? 0}%</span>
          <button type="button" onClick={add} disabled={saving} className="ml-auto h-7 px-2 inline-flex items-center gap-1 rounded-sm border border-[#4d8ea3] bg-[#7fc3d4] text-black text-[12px] hover:bg-[#6bb3c6] disabled:opacity-60">
            {saving ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />} Add
          </button>
        </div>
      </td>
    </tr>
  );
}

/* ─────────────────────────── task type list ─────────────────────────── */

function TypesDialog({ types, onClose, onSaved }) {
  const [rows, setRows] = useState(() => types.map((t, i) => ({ ...t, key: i })));
  const [busy, setBusy] = useState(false);
  const set = (key, k, v) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, [k]: v } : r)));
  const save = async () => {
    setBusy(true);
    try {
      await misTaskApi.saveTypes(rows.map(({ code, name }) => ({ code, name })));
      toast.success("Task types saved");
      await onSaved();
      onClose();
    } catch (e) {
      toast.error(e?.message || "Could not save");
      setBusy(false);
    }
  };
  return (
    <MisModal open title="Task types" onClose={onClose} onSubmit={save} footer={(
      <>
        <button type="button" className={btnSecondary} onClick={onClose}>Cancel</button>
        <button type="submit" data-shortcut="submit" className={btnPrimary} disabled={busy}>Save</button>
      </>
    )}>
      <p className="text-sm text-gray-600">The first type is used when nothing is chosen. Removing a type keeps it on old tasks.</p>
      {rows.map((r) => (
        <div key={r.key} className="flex gap-2">
          <input aria-label="Code" placeholder="Code" maxLength={20} value={r.code} onChange={(e) => set(r.key, "code", e.target.value.toUpperCase())} className={`${inputCls} !w-28`} />
          <input aria-label="Full name" placeholder="Full name" maxLength={100} value={r.name || ""} onChange={(e) => set(r.key, "name", e.target.value)} className={inputCls} />
          <button type="button" aria-label={`Remove ${r.code}`} disabled={rows.length === 1} onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
            className="px-2 text-gray-500 hover:text-red-600 disabled:opacity-40"><Trash2 size={15} /></button>
        </div>
      ))}
      <button type="button" className="inline-flex items-center gap-1 text-sm text-blue-700 hover:underline"
        onClick={() => setRows((rs) => [...rs, { key: Math.max(...rs.map((x) => x.key)) + 1, code: "", name: "" }])}><Plus size={14} /> Add type</button>
    </MisModal>
  );
}
