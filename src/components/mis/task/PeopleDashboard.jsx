"use client";

// Superior's view: everyone below me, then project-wise and team-wise. A name opens that person's dashboard.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import StepTabs from "@/components/common/StepTabs";
import SearchableSelect from "@/components/common/SearchableSelect";
import { FigureStrip, GridTable } from "@/components/hr/common/HrKit";
import { misTaskApi, TASKS_CHANGED } from "@/lib/misTasks";
import MyTaskDashboard from "./MyTaskDashboard";

const COUNTS = [
  { key: "pending", header: "Pending", align: "right", width: 90 },
  { key: "inProgress", header: "In Progress", align: "right", width: 100 },
  { key: "delayed", header: "Delayed", align: "right", width: 90, render: (r) => <span className={r.delayed ? "text-red-700 font-semibold" : ""}>{r.delayed}</span> },
  { key: "completed", header: "Completed", align: "right", width: 100 },
  { key: "toAccept", header: "To accept", align: "right", width: 90 },
];
const h = (m) => Math.round(m / 6) / 10;

export default function PeopleDashboard({ openId, onOpenTask, person, onPerson }) {
  const [tab, setTab] = useState("people");
  const [project, setProject] = useState("");
  const [days, setDays] = useState("30");
  const [search, setSearch] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [projects, setProjects] = useState([]);
  const load = useCallback(() => misTaskApi.people({ projectCode: project, days }).then((r) => {
    setData(r?.data);
    setError("");
    if (!project) setProjects((r?.data?.projects || []).map((p) => ({ value: p.projectCode || "company", label: p.projectCode || "Company (no project)" })));
  }).catch((e) => setError(e?.message || "Could not load your people")), [project, days]);
  useEffect(() => {
    load();
    window.addEventListener(TASKS_CHANGED, load);
    return () => window.removeEventListener(TASKS_CHANGED, load);
  }, [load]);
  const people = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.people || []).filter((p) => !q || `${p.name} ${p.empCode || ""}`.toLowerCase().includes(q));
  }, [data, search]);

  if (person) return <MyTaskDashboard key={person} userId={person} openId={openId} onOpenTask={onOpenTask} onBack={() => onPerson(null)} />;
  if (error) return <p className="py-10 text-center text-sm text-red-700">{error}</p>;
  if (!data) return <div className="py-16 flex justify-center gap-2 text-sm text-gray-500"><Loader2 size={16} className="animate-spin" /> Loading…</div>;
  const t = data.totals;
  const site = { key: "projectCode", header: "Site Code", render: (r) => r.projectCode || "Company" };
  const count = { key: "people", header: "People", align: "right", width: 80 };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 border border-[#b5b5b5] bg-[#f2f2f2] px-2 py-1.5 text-sm">
        <input value={search} onChange={(e) => { setSearch(e.target.value); setTab("people"); }} placeholder="Search name / code…" aria-label="Search a person" className="h-[30px] w-52 border border-[#8f8f8f] rounded-sm px-2 bg-white outline-none" />
        <div className="w-56"><SearchableSelect options={projects} value={project} clearLabel="All projects" placeholder="All projects" onChange={(v) => setProject(v ?? "")} /></div>
        <label className="inline-flex items-center gap-1.5">Completed in the last
          <select value={days} onChange={(e) => setDays(e.target.value)} className="h-[30px] border border-[#8f8f8f] rounded-sm px-2 bg-white">
            {["7", "30", "90"].map((d) => <option key={d} value={d}>{d} days</option>)}
          </select>
        </label>
      </div>
      <FigureStrip items={[
        { label: "People", value: t.people }, { label: "Pending", value: t.pending }, { label: "In Progress", value: t.inProgress },
        { label: "Delayed", value: t.delayed, tone: t.delayed ? "text-red-700" : undefined }, { label: "Completed", value: t.completed, tone: "text-emerald-700" },
      ]} />
      <div>
        <StepTabs label="Group by" value={tab} onChange={setTab} tabs={[{ value: "people", label: "By Person" }, { value: "projects", label: "By Project" }, { value: "teams", label: "By Team" }]} />
        <div role="tabpanel" className="pt-2">
          {tab === "people" && <GridTable rowKey="userId" rows={people} empty="Nobody found" onRowClick={(r) => onPerson(r.userId)} columns={[
            { key: "name", header: "Person", render: (r) => <span className="text-blue-700 font-medium">{r.name}{r.empCode ? ` (${r.empCode})` : ""}</span> },
            { key: "teams", header: "Team", render: (r) => r.teams.join(", ") || "-" }, ...COUNTS,
            { key: "load", header: "Next 7 days", align: "right", width: 150, render: (r) => <span className={`tabular-nums ${r.plannedMinutes > r.capacityMinutes ? "text-red-700 font-semibold" : ""}`}>{h(r.plannedMinutes)} of {h(r.capacityMinutes)} h</span> },
          ]} />}
          {tab === "projects" && <GridTable rowKey="k" rows={data.projects.map((r) => ({ ...r, k: r.projectCode || "-" }))} empty="No tasks" columns={[site, count, ...COUNTS]} />}
          {tab === "teams" && <GridTable rowKey="k" rows={data.teams.map((r) => ({ ...r, k: `${r.projectCode}|${r.team}` }))} empty="No tasks" columns={[{ key: "team", header: "Team" }, site, count, ...COUNTS]} />}
        </div>
      </div>
    </div>
  );
}
