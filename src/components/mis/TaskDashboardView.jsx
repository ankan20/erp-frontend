"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Loader2, Info, Save, Clock } from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import SearchableSelect from "@/components/common/SearchableSelect";
import TaskDetailSheet from "./TaskDetailSheet";
import { misTaskApi, stampFetched } from "@/lib/misTasks";

const TH = "px-3 py-2.5 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap";
const TD = "px-3 py-2.5 tabular-nums";
const thisMonth = () => new Date().toISOString().slice(0, 7);
const shiftMonth = (ym, dir) => {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(y, m - 1 + dir, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};
const monthLabel = (ym) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleString("en-IN", { month: "long", year: "numeric" });
};
const tone = (v) => (v == null ? "text-gray-400" : v >= 85 ? "text-emerald-700" : v >= 50 ? "text-amber-700" : "text-red-700");
const fmt = (v, unit = "") => (v == null ? "—" : `${Math.round(v)}${unit}`);

function Stat({ label, value, sub, cls = "text-gray-800" }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">{label}</p>
      <p className={`text-2xl font-bold mt-1 tabular-nums ${cls}`}>{value}</p>
      {sub && <p className="text-[11px] text-gray-500">{sub}</p>}
    </div>
  );
}

function Field({ label, children }) {
  return <label className="flex flex-col gap-1 text-xs text-gray-600">{label}{children}</label>;
}

/** Company working hours — every dashboard viewer sees them, editors change them. */
function WorkHoursCard({ initial, canEdit }) {
  const [f, setF] = useState(initial);
  const [saving, setSaving] = useState(false);
  useEffect(() => { setF(initial); }, [initial]);
  if (!f) return null;
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const save = async () => {
    setSaving(true);
    try {
      const r = await misTaskApi.saveWorkHours({
        ...f, breakStart: f.breakStart || "", breakEnd: f.breakEnd || "",
        reminderMinutes: Number(f.reminderMinutes), overtimeMaxHours: Number(f.overtimeMaxHours),
      });
      setF(r?.data || f);
      toast.success("Working hours saved");
    } catch (e) {
      toast.error(e?.message || "Could not save");
    } finally {
      setSaving(false);
    }
  };
  const input = "h-8 rounded-md border border-gray-300 px-2 text-sm disabled:bg-gray-50 disabled:text-gray-600";
  return (
    <div className="bg-white rounded-xl border border-gray-200">
      <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-2">
        <Clock size={15} className="text-gray-500" />
        <h3 className="text-sm font-semibold text-gray-800">Working hours</h3>
        <span className="text-[11px] text-gray-500">— the task clock counts only these hours, for everyone</span>
      </div>
      <div className="p-4 grid grid-cols-2 md:grid-cols-6 gap-3 items-end">
        <Field label="Office start"><input type="time" className={input} value={f.start} onChange={set("start")} disabled={!canEdit} /></Field>
        <Field label="Office end"><input type="time" className={input} value={f.end} onChange={set("end")} disabled={!canEdit} /></Field>
        <Field label="Break from"><input type="time" className={input} value={f.breakStart || ""} onChange={set("breakStart")} disabled={!canEdit} /></Field>
        <Field label="Break to"><input type="time" className={input} value={f.breakEnd || ""} onChange={set("breakEnd")} disabled={!canEdit} /></Field>
        <Field label="Overtime reminder (min before end)">
          <input type="number" min={0} max={120} className={input} value={f.reminderMinutes} onChange={set("reminderMinutes")} disabled={!canEdit} />
        </Field>
        <Field label="Overtime stops after (h)">
          <input type="number" min={0.5} max={16} step={0.5} className={input} value={f.overtimeMaxHours} onChange={set("overtimeMaxHours")} disabled={!canEdit} />
        </Field>
      </div>
      <div className="px-4 pb-3 flex items-center justify-between gap-3">
        <p className="text-[11px] text-gray-500 inline-flex items-start gap-1">
          <Info size={12} className="mt-0.5 shrink-0" />
          Weekly offs and holidays come from HR settings. Before office end, anyone with a running task is asked whether to continue as overtime; if not, the clock stops at office end.
        </p>
        {canEdit && (
          <button onClick={save} disabled={saving} data-shortcut="submit"
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 shrink-0">
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save
          </button>
        )}
      </div>
    </div>
  );
}

/** MIS → Task Dashboard (mis_task_dashboard.VIEW): everyone's tasks, month performance, working hours. */
export default function TaskDashboardView() {
  const router = useRouter();
  const [access, setAccess] = useState(null);
  const [month, setMonth] = useState(thisMonth);
  const [project, setProject] = useState("");
  const [projects, setProjects] = useState([]);
  const [state, setState] = useState({ key: null, data: null, error: "" });
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    misTaskApi.access().then((r) => setAccess(r?.data || {})).catch(() => setAccess({}));
    apiRequest({ url: API_ENDPOINTS.SETTINGS.GET_ALL_PROJECTS })
      .then((r) => setProjects((r?.data || []).map((p) => ({ value: p.projectCode, label: `${p.projectCode} : ${p.projectName}` }))))
      .catch(() => {});
  }, []);

  const key = `${month}|${project}`;
  const load = useCallback(() => {
    misTaskApi.dashboard({ month, projectCode: project })
      .then((r) => setState({ key, data: r?.data ? { ...r.data, running: stampFetched(r.data.running) } : null, error: "" }))
      .catch((e) => setState({ key, data: null, error: e?.message || "Could not load" }));
  }, [month, project, key]);
  useEffect(() => { if (access?.canDashboard) load(); }, [access, load]);

  const projectOptions = useMemo(() => [{ value: "", label: "All projects" }, { value: "company", label: "Company (no project)" }, ...projects], [projects]);

  if (access && !access.canDashboard) {
    return <p className="py-16 text-center text-sm text-gray-600">You do not have access to the Task Dashboard. Ask your admin for the permission.</p>;
  }
  const d = state.data;
  const loading = state.key !== key;
  const t = d?.totals;
  const isNow = month === thisMonth();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <button onClick={() => setMonth((m) => shiftMonth(m, -1))} aria-label="Previous month" className="p-2 rounded-md border border-gray-300 bg-white hover:bg-gray-50"><ChevronLeft size={15} /></button>
          <span className="min-w-[140px] text-center text-sm font-semibold text-gray-800">{monthLabel(month)}</span>
          <button onClick={() => setMonth((m) => shiftMonth(m, 1))} disabled={isNow} aria-label="Next month" className="p-2 rounded-md border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40"><ChevronRight size={15} /></button>
        </div>
        <div className="w-64"><SearchableSelect options={projectOptions} value={project} onChange={(v) => setProject(v || "")} placeholder="All projects" /></div>
      </div>

      {state.error && !loading ? (
        <p className="py-10 text-center text-sm text-red-700">{state.error}</p>
      ) : !d ? (
        <div className="py-16 flex justify-center gap-2 text-sm text-gray-500"><Loader2 size={16} className="animate-spin" /> Loading…</div>
      ) : (
        <div className={`space-y-4 ${loading ? "opacity-60" : ""}`}>
          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-3">
            <Stat label="Open now" value={t.open} sub={`${t.people} people`} />
            <Stat label="Working now" value={t.running} sub="clocks running" cls="text-blue-700" />
            <Stat label="Overdue" value={t.overdue} cls={t.overdue ? "text-red-600" : "text-gray-800"} />
            <Stat label="Done" value={t.done} sub={`in ${monthLabel(month)}`} />
            <Stat label="Time vs estimate" value={fmt(t.effortScore)} sub={`${t.effortCount} tasks with estimate`} cls={tone(t.effortScore)} />
            <Stat label="Result score" value={fmt(t.resultScore)} sub={`${t.resultCount} tasks done`} cls={tone(t.resultScore)} />
            <Stat label="Productive hours" value={fmt(t.productiveRatio, "%")} sub={`${t.productiveHours} of ${t.officeHours} h`} cls={tone(t.productiveRatio)} />
            <Stat label="Overtime" value={`${t.overtimeHours} h`} sub="after working hours" cls={t.overtimeHours ? "text-purple-700" : "text-gray-800"} />
          </div>

          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100">
              <h3 className="text-sm font-semibold text-gray-800">By person <span className="text-gray-400 font-normal">(most overdue first · click a name to see that person&apos;s tasks)</span></h3>
            </div>
            {d.people.length === 0 ? <p className="p-4 text-sm text-gray-500">No tasks.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-200"><tr>
                    {["Emp Code", "Person", "Open", "In progress", "Overdue", "Done", "Time vs Est.", "Result", "Prod. Hr", "Worked h", "Overtime h", "Working on now"].map((h) => <th key={h} className={TH}>{h}</th>)}
                  </tr></thead>
                  <tbody className="divide-y divide-gray-100">
                    {d.people.map((p) => (
                      <tr key={p.userId} className="hover:bg-blue-50/40">
                        <td className="px-3 py-2.5 text-xs font-semibold text-gray-500">{p.empCode || "—"}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <button className="font-medium text-blue-700 hover:underline" onClick={() => router.push(`/task-management/todo?owner=${p.userId}`)}>{p.name}</button>
                        </td>
                        <td className={TD}>{p.open}</td>
                        <td className={TD}>{p.inProgress}</td>
                        <td className={`${TD} ${p.overdue ? "text-red-600 font-semibold" : ""}`}>{p.overdue}</td>
                        <td className={TD}>{p.done}</td>
                        <td className={`${TD} ${tone(p.effortScore)}`}>{fmt(p.effortScore)}</td>
                        <td className={`${TD} ${tone(p.resultScore)}`}>{fmt(p.resultScore)}</td>
                        <td className={`${TD} ${tone(p.productiveRatio)}`}>{fmt(p.productiveRatio, "%")}</td>
                        <td className={TD}>{p.workedHours}</td>
                        <td className={`${TD} ${p.overtimeHours ? "text-purple-700" : ""}`}>{p.overtimeHours}</td>
                        <td className="px-3 py-2.5 text-xs text-gray-700 max-w-[260px] truncate">
                          {p.running ? (
                            <button className="hover:underline text-left" onClick={() => setOpenId(p.running.id)} title={p.running.title}>
                              <b>{p.running.taskCode}</b> {p.running.title}
                              {p.running.clockState === "overtime" && <span className="ml-1 text-purple-700">(overtime)</span>}
                              {p.running.clockState === "idle" && <span className="ml-1 text-gray-500">(not counting)</span>}
                            </button>
                          ) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <WorkHoursCard initial={d.workHours} canEdit={!!d.canSetHours} />

          <p className="text-[11px] text-gray-500 inline-flex items-start gap-1">
            <Info size={12} className="mt-0.5 shrink-0" />
            Open, in-progress, overdue and “working on now” are as of now. Done and the scores are for tasks finished in the chosen month (team tasks are not included).
            Worked hours count only working hours; overtime is shown apart and never lowers or raises a score.
          </p>
        </div>
      )}
      <TaskDetailSheet open={!!openId} taskId={openId} onClose={() => setOpenId(null)} onChanged={load} />
    </div>
  );
}
