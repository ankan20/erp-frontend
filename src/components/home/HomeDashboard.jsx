"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search, Plus, Play, Pause, CheckCircle2, Loader2, LogOut, FolderOpen, RefreshCw, Info,
} from "lucide-react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { clearAuthCookies } from "@/lib/cookies";
import { clearLocalStorage, getLocalStorage } from "@/lib/localStorage";
import { sidebarConfig } from "@/config/sidebar.config";
import { getFirstAllowedPage } from "@/helper/getFirstAllowedPage";
import { selectProject, isPathAllowed } from "@/lib/projectSelect";
import {
  misTaskApi, startClock, STATUS_STYLE, PRIORITY_STYLE, TASKS_CHANGED, fmtDateTimeParts, stampFetched,
} from "@/lib/misTasks";
import TaskTimer, { useTick } from "@/components/mis/TaskTimer";
import TaskDetailSheet from "@/components/mis/TaskDetailSheet";
import TaskFormDialog from "@/components/mis/TaskFormDialog";
import TaskClockGuard from "@/components/mis/TaskClockGuard";

const PAGE = 30;
const VIEWS = [
  { id: "open", label: "Open", params: { status: "To Do,In Progress,On Hold" } },
  { id: "overdue", label: "Overdue", params: { overdue: "1" } },
  { id: "done", label: "Done", params: { status: "Done" } },
];
const TH = "px-3 py-2 text-left text-[11px] font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap";
const tone = (v) => (v == null ? "text-gray-400" : v >= 85 ? "text-emerald-700" : v >= 50 ? "text-amber-700" : "text-red-700");
const fmt = (v, unit = "") => (v == null ? "—" : `${Math.round(v)}${unit}`);

function Stat({ label, value, sub, cls = "text-gray-800", onClick, active }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick}
      className={`text-left bg-white rounded-lg border p-3 ${active ? "border-blue-500 ring-1 ring-blue-500" : "border-gray-200"} ${onClick ? "hover:border-blue-300" : ""}`}>
      <p className="text-[11px] text-gray-500 font-medium uppercase tracking-wide">{label}</p>
      <p className={`text-xl font-bold mt-0.5 tabular-nums ${cls}`}>{value}</p>
      {sub && <p className="text-[11px] text-gray-500 truncate">{sub}</p>}
    </Tag>
  );
}

/**
 * Home — the first page after login for normal users, before any project is chosen:
 * my tasks from every project, my month performance, and my projects to open.
 */
export default function HomeDashboard() {
  const router = useRouter();
  const [userName] = useState(() => { try { return getLocalStorage("userName") || ""; } catch { return ""; } });

  const [access, setAccess] = useState({});
  const [stats, setStats] = useState(null);
  const [view, setView] = useState("open");
  const [rows, setRows] = useState({ items: [], total: 0 });
  const [limit, setLimit] = useState(PAGE);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const [projects, setProjects] = useState([]);
  const [projLoading, setProjLoading] = useState(true);
  const [projQuery, setProjQuery] = useState("");
  const [entering, setEntering] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const v = VIEWS.find((x) => x.id === view);
      const [l, s] = await Promise.all([
        misTaskApi.list({ scope: "my_all", perPage: limit, ...v.params }),
        misTaskApi.stats({ scope: "my_all" }),
      ]);
      setRows({ items: stampFetched(l?.data?.items || []), total: l?.data?.total || 0 });
      setStats(s?.data || null);
    } catch (e) {
      toast.error(e?.message || "Could not load your tasks");
    } finally {
      setLoading(false);
    }
  }, [view, limit]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const h = () => load();
    window.addEventListener(TASKS_CHANGED, h);
    return () => window.removeEventListener(TASKS_CHANGED, h);
  }, [load]);
  useEffect(() => {
    misTaskApi.access().then((r) => r?.data && setAccess(r.data)).catch(() => {});
    apiRequest({ url: API_ENDPOINTS.SETTINGS.GET_ALL_PROJECTS })
      .then((r) => setProjects(r?.data || []))
      .catch((e) => toast.error(e?.message || "Failed to fetch projects"))
      .finally(() => setProjLoading(false));
  }, []);

  const now = useTick(rows.items.some((t) => t.isRunning));

  const act = async (t, kind) => {
    if (kind === "done" && !window.confirm(`Mark ${t.taskCode} Done?\n\nThe clock stops and the task is locked.`)) return;
    setBusyId(t.id);
    try {
      if (kind === "start") {
        if (!(await startClock(t.id))) return;
        toast.success(`${t.taskCode} started`);
      } else {
        await misTaskApi.setStatus(t.id, kind === "pause" ? "On Hold" : "Done");
        toast.success(kind === "pause" ? `${t.taskCode} paused` : `${t.taskCode} done`);
      }
    } catch (e) {
      toast.error(e?.message || "Could not update the task");
    } finally {
      setBusyId(null);
      load();
    }
  };

  const enterProject = async (p) => {
    if (entering) return;
    setEntering(p.id);
    try {
      const permissions = await selectProject(p);
      const returnTo = sessionStorage.getItem("returnTo");
      if (returnTo) {
        sessionStorage.removeItem("returnTo");
        if (isPathAllowed(returnTo, permissions, sidebarConfig)) { router.replace(returnTo); return; }
      }
      const first = getFirstAllowedPage(sidebarConfig, permissions);
      router.replace(first || "/task-management/todo");     // Self Task opens for everyone
    } catch (e) {
      toast.error(e?.message || "Failed to open the project");
      setEntering(null);
    }
  };

  const logout = async () => {
    try { await apiRequest({ url: API_ENDPOINTS.LOGOUT, method: "POST" }); } catch { /* local logout anyway */ }
    clearAuthCookies();
    clearLocalStorage();
    router.push("/login");
  };

  const filteredProjects = useMemo(() => {
    const q = projQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => [p.projectName, p.projectCode, p.clientName].some((x) => (x || "").toLowerCase().includes(q)));
  }, [projects, projQuery]);

  const sc = stats?.scores || {};
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "2-digit", month: "long", year: "numeric" });

  return (
    <div className="min-h-screen bg-[#f5f5f5]">
      <TaskClockGuard />
      <header className="border-b border-[#c4d1df] bg-[#efefef]">
        <div className="max-w-[1400px] mx-auto flex items-center justify-between gap-3 px-4 py-3">
          <div>
            <h1 className="text-lg font-bold text-gray-800">Welcome{userName ? `, ${userName}` : ""}</h1>
            <p className="text-xs text-gray-600">{today}</p>
          </div>
          <button onClick={logout} className="inline-flex items-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">
            <LogOut size={14} /> Logout
          </button>
        </div>
      </header>

      <main className="max-w-[1400px] mx-auto p-4 grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-4">
        <section className="space-y-4 min-w-0">
          {/* my work now + this month's performance */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Stat label="Open tasks" value={stats?.open ?? "…"} onClick={() => setView("open")} active={view === "open"} />
            <Stat label="In progress" value={stats?.byStatus?.["In Progress"] ?? "…"} cls="text-blue-700" />
            <Stat label="Overdue" value={stats?.overdue ?? "…"} cls={stats?.overdue ? "text-red-600" : "text-gray-800"}
              onClick={() => setView("overdue")} active={view === "overdue"} />
            <Stat label="Due today" value={stats?.dueToday ?? "…"} cls={stats?.dueToday ? "text-amber-700" : "text-gray-800"} />
          </div>
          <div className="bg-white rounded-lg border border-gray-200">
            <div className="px-4 py-2.5 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-gray-800">My performance — tasks done this month</h2>
              <span className="text-[11px] text-gray-500">{sc.resultCount ?? 0} done</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-gray-100">
              {[
                ["Effort score", fmt(sc.effortScore), tone(sc.effortScore), `${sc.effortCount ?? 0} with an estimate`],
                ["Result score", fmt(sc.resultScore), tone(sc.resultScore), "on time, no rework"],
                ["Productive hours", fmt(sc.productiveRatio, "%"), tone(sc.productiveRatio), `${sc.productiveHours ?? 0} of ${sc.officeHours ?? 0} h`],
                ["Overtime", `${sc.overtimeHours ?? 0} h`, sc.overtimeHours ? "text-purple-700" : "text-gray-800", "after working hours"],
              ].map(([l, v, c, sub]) => (
                <div key={l} className="px-4 py-3">
                  <p className="text-[11px] text-gray-500 font-medium uppercase tracking-wide">{l}</p>
                  <p className={`text-xl font-bold tabular-nums ${c}`}>{v}</p>
                  <p className="text-[11px] text-gray-500">{sub}</p>
                </div>
              ))}
            </div>
          </div>

          {/* my tasks from every project */}
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-gray-100 flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-gray-800 mr-2">My tasks <span className="font-normal text-gray-500">— all projects</span></h2>
              <div className="flex rounded-md border border-gray-300 overflow-hidden" role="radiogroup" aria-label="Show">
                {VIEWS.map((v) => (
                  <button key={v.id} role="radio" aria-checked={view === v.id} onClick={() => { setView(v.id); setLimit(PAGE); }}
                    className={`px-3 py-1 text-xs ${view === v.id ? "bg-blue-600 text-white" : "bg-white text-gray-700 hover:bg-gray-50"}`}>{v.label}</button>
                ))}
              </div>
              <button onClick={load} aria-label="Refresh" className="p-1.5 rounded-md border border-gray-300 bg-white hover:bg-gray-50">
                <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
              </button>
              <button onClick={() => { setEditing(null); setFormOpen(true); }}
                className="ml-auto inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700">
                <Plus size={14} /> New task
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200"><tr>
                  {["Code", "Title", "Project", "Assigned by", "Priority", "Due", "Time", "Status", ""].map((h, i) => <th key={i} className={TH}>{h}</th>)}
                </tr></thead>
                <tbody className="divide-y divide-gray-100">
                  {loading && !rows.items.length ? (
                    <tr><td colSpan={9} className="py-10 text-center text-gray-500"><Loader2 size={16} className="inline animate-spin mr-1" /> Loading…</td></tr>
                  ) : !rows.items.length ? (
                    <tr><td colSpan={9} className="py-10 text-center text-gray-500">No tasks here.</td></tr>
                  ) : rows.items.map((t) => (
                    <tr key={t.id} className="hover:bg-blue-50/40">
                      <td className="px-3 py-2 text-xs font-semibold text-gray-500 whitespace-nowrap">{t.taskCode}</td>
                      <td className="px-3 py-2 max-w-[320px]">
                        <button onClick={() => setOpenId(t.id)} className="text-left font-medium text-gray-800 hover:text-blue-700 hover:underline">{t.title}</button>
                        {t.isTeam && <span className="ml-1 text-[10px] text-gray-500">(team)</span>}
                      </td>
                      <td className="px-3 py-2 text-xs text-gray-700 whitespace-nowrap">{t.projectCode || "Company"}</td>
                      <td className="px-3 py-2 text-xs text-gray-700 whitespace-nowrap">{t.createdByName}</td>
                      <td className="px-3 py-2"><span className={`text-[11px] px-2 py-0.5 rounded border ${PRIORITY_STYLE[t.priority] || ""}`}>{t.priority}</span></td>
                      <td className={`px-3 py-2 text-xs whitespace-nowrap ${t.isOverdue ? "text-red-600 font-semibold" : "text-gray-700"}`}>{fmtDateTimeParts(t.dueDate, t.dueTime)}</td>
                      <td className="px-3 py-2"><TaskTimer task={t} now={now} compact /></td>
                      <td className="px-3 py-2"><span className={`text-[11px] px-2 py-0.5 rounded-full border ${STATUS_STYLE[t.status] || ""}`}>{t.status}</span></td>
                      <td className="px-3 py-2 whitespace-nowrap text-right">
                        {!t.isTeam && !t.isLocked && (
                          busyId === t.id ? <Loader2 size={14} className="inline animate-spin text-gray-500" /> : (
                            <span className="inline-flex gap-1">
                              {(t.status === "To Do" || t.status === "On Hold") && (
                                <button title={t.status === "To Do" ? "Start" : "Resume"} onClick={() => act(t, "start")}
                                  className="p-1.5 rounded border border-gray-300 bg-white text-blue-700 hover:bg-blue-50"><Play size={13} /></button>
                              )}
                              {t.status === "In Progress" && (
                                <button title="Pause" onClick={() => act(t, "pause")}
                                  className="p-1.5 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"><Pause size={13} /></button>
                              )}
                              {(t.status === "In Progress" || t.status === "On Hold") && (
                                <button title="Done" onClick={() => act(t, "done")}
                                  className="p-1.5 rounded border border-gray-300 bg-white text-emerald-700 hover:bg-emerald-50"><CheckCircle2 size={13} /></button>
                              )}
                            </span>
                          )
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.total > rows.items.length && (
              <div className="px-4 py-2 border-t border-gray-100 text-center">
                <button onClick={() => setLimit((l) => l + PAGE)} className="text-sm text-blue-700 hover:underline">
                  Show more ({rows.items.length} of {rows.total})
                </button>
              </div>
            )}
          </div>
          <p className="text-[11px] text-gray-500 inline-flex items-start gap-1">
            <Info size={12} className="mt-0.5 shrink-0" />
            Every task given to you or by you, from all projects. The clock counts only working hours; after office hours it counts only if you continue as overtime.
          </p>
        </section>

        {/* my projects */}
        <aside className="bg-white rounded-lg border border-gray-200 flex flex-col max-h-[calc(100vh-110px)] xl:sticky xl:top-4">
          <div className="px-4 py-2.5 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-800">My projects</h2>
            <p className="text-[11px] text-gray-500">Open a project to work in its modules</p>
            <div className="relative mt-2">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input value={projQuery} onChange={(e) => setProjQuery(e.target.value)} placeholder="Search name, code or client…"
                className="w-full h-8 rounded-md border border-gray-300 pl-8 pr-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
            {projLoading ? (
              <p className="py-8 text-center text-sm text-gray-500"><Loader2 size={14} className="inline animate-spin mr-1" /> Loading…</p>
            ) : !filteredProjects.length ? (
              <p className="py-8 text-center text-sm text-gray-500">{projQuery ? "No projects match." : "No projects assigned to you."}</p>
            ) : filteredProjects.map((p) => (
              <button key={p.id} onClick={() => enterProject(p)} disabled={!!entering}
                className="w-full text-left px-4 py-2.5 hover:bg-blue-50/50 disabled:opacity-60 flex items-start gap-3">
                <span className="mt-0.5 shrink-0 text-blue-700">
                  {entering === p.id ? <Loader2 size={16} className="animate-spin" /> : <FolderOpen size={16} />}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-gray-800">{p.projectCode}{p.status ? <span className="ml-2 text-[11px] font-normal text-gray-500">{p.status}</span> : null}</span>
                  <span className="block text-xs text-gray-700 leading-snug">{p.projectName}</span>
                  {p.clientName && <span className="block text-[11px] text-gray-500 truncate">{p.clientName}</span>}
                </span>
              </button>
            ))}
          </div>
          <div className="px-4 py-2 border-t border-gray-100 text-[11px] text-gray-500 text-center">
            {projects.length} project{projects.length === 1 ? "" : "s"}
          </div>
        </aside>
      </main>

      <TaskDetailSheet open={!!openId} taskId={openId} onClose={() => setOpenId(null)} onChanged={load}
        onEdit={(t) => { setOpenId(null); setEditing(t); setFormOpen(true); }} />
      <TaskFormDialog open={formOpen} task={editing} onClose={() => setFormOpen(false)} access={access}
        onSaved={() => { setFormOpen(false); setEditing(null); load(); }} />
    </div>
  );
}
