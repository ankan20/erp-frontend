"use client";

// One person's dashboard: what is late, what is for today, what comes next, and the week's workload.
// userId = someone below me (read only view for a superior); empty = me.

import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Btn, FigureStrip, GridTable, Section } from "@/components/hr/common/HrKit";
import { misTaskApi, CATEGORY_LABEL, TASKS_CHANGED, doneBand, fmtDate, fmtDateTime, fmtDateTimeParts } from "@/lib/misTasks";

const VIEWS = {
  today: { label: "Today", lists: ["overdue", "today"] },
  overdue: { label: "Overdue", lists: ["overdue"], tone: "text-red-700" },
  upcoming: { label: "Upcoming", lists: ["upcoming"] },
  pending: { label: "Pending", lists: ["overdue", "today", "waiting", "noDate", "upcoming"] },
  completed: { label: "Completed", lists: ["completed"], tone: "text-emerald-700" },
};
const TITLES = { overdue: "Overdue", today: "Today", upcoming: "Upcoming", noDate: "Without a date", waiting: "Waiting for my turn", completed: "Completed" };
const hours = (min) => `${Math.floor(min / 60)}h${min % 60 ? ` ${Math.round(min % 60)}m` : ""}`;
const dayName = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-IN", { weekday: "short" });

function List({ name, rows, openId, onOpen, waitingTitle }) {
  const columns = [
    { key: "title", header: "Task", render: (r) => <><span className={r.planned ? "text-gray-600" : "font-medium"}>{r.title}</span>{r.part && <span className="text-gray-600"> · {r.part}</span>}</> },
    { key: "category", header: "Kind", width: 110, render: (r) => CATEGORY_LABEL[r.category] },
    { key: "projectCode", header: "Site Code", width: 110, render: (r) => r.projectCode || "Company" },
    { key: "assignedByName", header: "Given by", width: 130 },
    name === "completed"
      ? { key: "completedAt", header: "Completed", width: 160, render: (r) => fmtDateTime(r.completedAt) }
      : { key: "dueDate", header: name === "upcoming" ? "Start to due" : "Due", width: name === "upcoming" ? 240 : 150,
        render: (r) => <span className={name === "overdue" ? "text-red-700 font-semibold" : ""}>{name === "upcoming" && r.startDate ? `${fmtDateTimeParts(r.startDate, r.startTime)} to ` : ""}{fmtDateTimeParts(r.dueDate, r.dueTime)}</span> },
    { key: "progress", header: "% Done", width: 70, align: "center", render: (r) => (r.progress == null ? "-" : <span className={`px-1.5 font-semibold ${doneBand(r.progress).cls}`}>{r.progress}%</span>) },
    { key: "status", header: "Status", width: 130, render: (r) => (r.acceptStatus === "Pending" && r.status === "To Do" ? <b className="text-[#7f6000]">To accept</b> : r.status) },
  ];
  return (
    <Section title={`${name === "waiting" ? waitingTitle : TITLES[name]} (${rows.length})`} bodyClass="">
      <GridTable columns={columns} empty={name === "today" ? "Nothing planned for today" : "Nothing here"}
        rows={rows.map((r, i) => ({ ...r, key: r.id ? `t${r.id}` : `s${r.seriesId}-${i}`, _rowClass: r.id && r.id === openId ? "!bg-[#cfe8ef]" : r.planned ? "!cursor-default" : "" }))} rowKey="key"
        onRowClick={(r) => r.id && onOpen(r.id)} />
    </Section>
  );
}

function Week({ days, today, onOpen }) {
  return (
    <Section title="Workload, next 7 days" bodyClass="">
      <GridTable rowKey="date" rows={days.map((d) => ({ ...d, _rowClass: d.date === today ? "bg-[#f2f8fb]" : "" }))} columns={[
        { key: "date", header: "Day", width: 130, render: (d) => <span className={d.date === today ? "font-semibold" : ""}>{dayName(d.date)} {fmtDate(d.date).slice(0, 5)}</span> },
        { key: "minutes", header: "Planned", width: 220, render: (d) => {
          const over = d.minutes > d.capacity;
          return !d.capacity && !d.minutes ? <span className="text-gray-500">Day off</span> : (
            <div className="flex items-center gap-2">
              <div className="h-2.5 w-24 border border-[#8f8f8f] bg-white" aria-hidden><div className={`h-full ${over ? "bg-[#e06666]" : "bg-[#7fc3d4]"}`} style={{ width: `${d.capacity ? Math.min(100, (d.minutes * 100) / d.capacity) : 100}%` }} /></div>
              <span className={`tabular-nums whitespace-nowrap ${over ? "text-red-700 font-semibold" : ""}`}>{hours(d.minutes)} of {hours(d.capacity)}</span>
            </div>
          );
        } },
        { key: "items", header: "Work", render: (d) => (d.items.length ? (
          <div className="flex flex-wrap gap-x-4">
            {d.items.map((i, n) => (
              <button key={n} type="button" disabled={!i.taskId} onClick={() => onOpen(i.taskId)} className="text-left enabled:hover:underline">
                {i.fixed && <b className="tabular-nums font-semibold">{i.from} to {i.to} </b>}{i.title}
              </button>
            ))}
          </div>) : <span className="text-gray-500">Free</span>) },
      ]} />
      <p className="px-2 py-1 text-[12px] text-gray-600">Counts tasks with a start time or estimated hours.</p>
    </Section>
  );
}

export default function MyTaskDashboard({ userId = null, projectCode = "", openId, onOpenTask, onBack }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [view, setView] = useState("today");
  const load = useCallback(() => misTaskApi.myDashboard({ userId, projectCode })
    .then((r) => { setData(r?.data); setError(""); }).catch((e) => setError(e?.message || "Could not load the dashboard")), [userId, projectCode]);
  useEffect(() => {
    load();
    window.addEventListener(TASKS_CHANGED, load);
    return () => window.removeEventListener(TASKS_CHANGED, load);
  }, [load]);

  if (error) return <div className="py-10 text-center text-sm text-red-700">{error}{onBack && <div className="mt-2"><Btn kind="plain" onClick={onBack}>Back</Btn></div>}</div>;
  if (!data) return <div className="py-16 flex justify-center gap-2 text-sm text-gray-500"><Loader2 size={16} className="animate-spin" /> Loading…</div>;
  const { person, counts, lists } = data;
  const names = VIEWS[view].lists.filter((n, i) => lists[n].length || VIEWS[view].lists.length === 1 || n === "today" && (view === "today" || i === 0));
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-[14px]">
        {onBack && <Btn kind="plain" size="sm" onClick={onBack}>Back to my people</Btn>}
        <b>{person.isMe ? "My tasks" : `${person.name}${person.empCode ? ` (${person.empCode})` : ""}`}</b>
        <span className="text-gray-600">{dayName(data.today)}, {fmtDate(data.today)}</span>
        {counts.toAccept > 0 && <span className="ml-auto px-2 border border-[#b38f2a] bg-[#fff2cc] text-[13px]">{counts.toAccept} new task{counts.toAccept > 1 ? "s" : ""} to accept</span>}
      </div>
      <FigureStrip items={Object.entries(VIEWS).map(([k, v]) => ({
        label: v.label, value: counts[k], tone: counts[k] ? v.tone : undefined, active: view === k, onClick: () => setView(k),
        sub: k === "completed" ? `last ${data.completedDays} days` : k === "today" && counts.overdue ? `and ${counts.overdue} overdue` : " ",
      }))} />
      {names.map((n) => <List key={n} name={n} openId={openId} onOpen={onOpenTask} waitingTitle={person.isMe ? TITLES.waiting : "Waiting for their turn"}
        rows={view === "pending" ? lists[n].filter((r) => !r.planned) : lists[n]} />)}
      <Week days={data.workload} today={data.today} onOpen={onOpenTask} />
    </div>
  );
}
