"use client";

// One person's task list (open, today, overdue, upcoming, finished) and the week's workload.
// userId = someone below me (read only view for a superior); empty = me.

import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Btn, FigureStrip, GridTable, Section } from "@/components/hr/common/HrKit";
import { getCookie } from "@/lib/cookies";
import { misTaskApi, TASKS_CHANGED, fmtDate } from "@/lib/misTasks";
import TaskTable from "./TaskTable";

const VIEWS = {
  pending: { label: "All Open", lists: ["overdue", "today", "waiting", "noDate", "upcoming"], empty: "No open tasks. Add one with the buttons on top." },
  today: { label: "Today", lists: ["overdue", "today"], empty: "Nothing for today" },
  overdue: { label: "Overdue", lists: ["overdue"], tone: "text-red-700", empty: "Nothing is overdue" },
  upcoming: { label: "Upcoming", lists: ["upcoming"], empty: "Nothing is coming up" },
  completed: { label: "Finished", lists: ["completed"], tone: "text-emerald-700", empty: "Nothing finished yet" },
};
const hours = (min) => `${Math.floor(min / 60)}h${min % 60 ? ` ${Math.round(min % 60)}m` : ""}`;
const dayName = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-IN", { weekday: "short" });

// late first, then Immediate, then the nearest date
const order = (r) => `${r.isOverdue ? 0 : 1}${r.priority === "Immediate" ? 0 : 1}${r.dueDate || r.startDate || "9999"}${r.dueTime || "99"}`;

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
  const [view, setView] = useState("pending");
  const [search, setSearch] = useState("");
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
  const q = search.trim().toLowerCase();
  const rows = VIEWS[view].lists.flatMap((n) => lists[n])
    .filter((r) => (view !== "pending" || !r.planned) && (!q || `${r.title} ${r.taskCode || ""} ${r.projectName || ""} ${r.projectCode || ""} ${r.assignedByName || ""}`.toLowerCase().includes(q)));
  if (view !== "completed" && view !== "upcoming") rows.sort((a, b) => order(a).localeCompare(order(b)));
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-[14px]">
        {onBack && <Btn kind="plain" size="sm" onClick={onBack}>Back to my people</Btn>}
        <b>{person.isMe ? "My tasks" : `${person.name}${person.empCode ? ` (${person.empCode})` : ""}`}</b>
        <span className="text-gray-600">{dayName(data.today)}, {fmtDate(data.today)}</span>
        {counts.toAccept > 0 && <span className="px-2 border border-[#b38f2a] bg-[#fff2cc] text-[13px]">{counts.toAccept} new task{counts.toAccept > 1 ? "s" : ""} for you</span>}
        <input data-shortcut="search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search task, site or person" aria-label="Search tasks"
          className="ml-auto h-[30px] w-64 border border-[#8f8f8f] rounded-sm px-2 text-sm bg-white outline-none focus:border-blue-700" />
      </div>
      <FigureStrip items={Object.entries(VIEWS).map(([k, v]) => ({
        label: v.label, value: counts[k], tone: counts[k] ? v.tone : undefined, active: view === k, onClick: () => setView(k),
        sub: k === "completed" ? `last ${data.completedDays} days` : k === "today" && counts.overdue ? `and ${counts.overdue} overdue` : " ",
      }))} />
      <TaskTable rows={rows} myId={Number(getCookie("userId")) || null} readOnly={!person.isMe} openId={openId} onOpen={onOpenTask}
        empty={q ? "No task matches the search" : VIEWS[view].empty} />
      <Week days={data.workload} today={data.today} onOpen={onOpenTask} />
    </div>
  );
}
