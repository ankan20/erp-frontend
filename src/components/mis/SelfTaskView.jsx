"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Loader2, Search, ChevronLeft, ChevronRight, Play, Check, Lock, Hourglass,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { getCookie } from "@/lib/cookies";
import SearchableSelect from "@/components/common/SearchableSelect";
import { useResizableTable } from "@/hooks/useResizableTable";
import DailyReportView from "./DailyReportView";
import TaskBoard from "./TaskBoard";
import TaskFormDialog from "./TaskFormDialog";
import TaskDetailSheet from "./TaskDetailSheet";
import TaskTimer, { useTick } from "./TaskTimer";
import ReopenRequestsDialog from "./ReopenRequestsDialog";
import { Btn, FigureStrip, Tabs } from "@/components/hr/common/HrKit";
import { GuideHelpButton, GuideTour } from "@/components/mis/guide/Guide";
import { HINTS } from "@/config/guideContent";
import {
  misTaskApi, startClock, TASK_STATUSES, TASK_PRIORITIES, PRIORITY_STYLE, PART_STYLE, TASKS_CHANGED,
  currentProject, doneBand, fmtDateTimeParts, stampFetched,
} from "@/lib/misTasks";

const PER_PAGE = 50;
const BOARD_LIMIT = 200;

const SCOPES = [
  { id: "daily", label: "Daily Task Sheet" },         // the day as a table; seniors open their people's (DailyReportView)
  { id: "my_all", label: "All Tasks" },               // everything I am in: mine, given by me, my team tasks
  { id: "team_task", label: "Team Task" },            // team tasks I created or am a member of
  { id: "team", label: "Staff Tasks", needsView: true }, // managers: tasks of the people they manage
];

// list columns, in the order of the daily sheet; `more` ones show with "Scores & details" — drag a header to reorder (order saved per user), drag its edge to resize
const LIST_COLS = [
  { id: "code", label: "Code" },
  { id: "type", label: "Type" },
  { id: "project", label: "Site Code" },
  { id: "title", label: "Task Description" },
  { id: "jobQty", label: "Job Qty" },
  { id: "doneQty", label: "Completed" },
  { id: "jobUnit", label: "Unit" },
  { id: "progress", label: "% Done" },
  { id: "assignedBy", label: "Assigned by" },
  { id: "assignedTo", label: "Assigned to" },
  { id: "due", label: "Due" },
  { id: "status", label: "Status" },
  { id: "handoverTo", label: "Handover to", more: true },
  { id: "priority", label: "Priority", more: true },
  { id: "time", label: "Time", more: true },
  { id: "effort", label: "Time vs Est.", more: true },
  { id: "result", label: "Result", more: true },
  { id: "productive", label: "Prod. Hr", more: true },
];

// plain score figure: green ≥ 85, amber ≥ 50, red below; "—" when not worked out yet
const scoreTone = (v) => (v == null ? "text-gray-400" : v >= 85 ? "text-emerald-700" : v >= 50 ? "text-amber-700" : "text-red-700");
const fmtScore = (v, unit = "") => (v == null ? "—" : `${Math.round(v)}${unit}`);

const SCORE_HELP = {
  effort: "Time vs Estimate — once Done, work time against the estimate. Within 110% of the estimate = 100; at 2× the estimate = 0.",
  result: "Result Score — once Done: 100, less 30 if finished after the deadline, less 20 for each reopen.",
  productive: "Productive Hour Ratio — clock time ÷ working hours from first Start to Done (company working hours less the break; HR weekly offs and holidays skipped). Overtime is not included.",
};

const readPref = (k, d) => { try { return sessionStorage.getItem(k) || d; } catch { return d; } };
const writePref = (k, v) => { try { sessionStorage.setItem(k, v); } catch {} };

/**
 * The whole Self Task screen. Reused by My Profile with lockScope="mine".
 *   lockScope — show only that scope (no scope tabs)
 *   compact   — hide KPI cards
 */
export default function SelfTaskView({ lockScope = null, compact = false }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const myId = Number(getCookie("userId")) || null;

  const [access, setAccess] = useState({ isSuperAdmin: false, canViewOthers: false, canEditOthers: false });
  const [scope, setScope] = useState(lockScope || "daily");
  const [savedView, setView] = useState("list");
  const [filters, setFilters] = useState({ search: "", status: "", priority: "", ownerUserId: "", projectCode: "", overdue: false });
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0 });
  const [stats, setStats] = useState(null);
  const [owners, setOwners] = useState([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [teamForm, setTeamForm] = useState(false);
  const [openId, setOpenId] = useState(null);

  // remembered list/board choice (per tab session)
  useEffect(() => { setView(readPref("mis-task-view", "list")); }, []);
  // scores, counts and the extra columns stay out of the way until asked for
  const [more, setMore] = useState(false);
  useEffect(() => { setMore(readPref("mis-task-more", "") === "1"); }, []);
  const view = more ? savedView : "list";             // the board is one of the extras
  const toggleMore = () => { setMore(!more); writePref("mis-task-more", more ? "" : "1"); };
  const changeView = (v) => { setView(v); writePref("mis-task-view", v); };

  useEffect(() => {
    misTaskApi.access().then((r) => r?.data && setAccess(r.data)).catch(() => {});
  }, []);

  const teamAllowed = access.isSuperAdmin || access.canViewOthers;
  useEffect(() => {
    if (!teamAllowed || lockScope) return;
    misTaskApi.owners().then((r) => setOwners((r?.data || []).map((u) => ({
      value: String(u.id), label: u.empCode ? `${u.name} (${u.empCode})` : u.name,
    })))).catch(() => {});
  }, [teamAllowed, lockScope]);

  // open a task straight from a link: ?task=<uuid>
  useEffect(() => {
    const uuid = searchParams?.get("task");
    if (!uuid) return;
    misTaskApi.getByUuid(uuid).then((r) => r?.data?.id && setOpenId(r.data.id)).catch(() => {});
  }, [searchParams]);

  // one person's tasks straight from the Task Dashboard: ?owner=<userId> → Staff Tasks, that person
  useEffect(() => {
    const owner = searchParams?.get("owner");
    if (!owner || lockScope) return;
    setScope("team");
    setFilters((f) => ({ ...f, ownerUserId: String(owner) }));
  }, [searchParams, lockScope]);

  // debounce the search box
  useEffect(() => {
    const t = setTimeout(() => setFilters((f) => (f.search === searchText ? f : { ...f, search: searchText })), 350);
    return () => clearTimeout(t);
  }, [searchText]);
  useEffect(() => { setPage(1); }, [filters, scope, view]);

  const daily = scope === "daily";
  const apiScope = daily ? "my_all" : scope === "team" && access.isSuperAdmin ? "all" : scope;

  const query = useMemo(() => ({
    scope: apiScope,
    search: filters.search,
    status: view === "board" ? "" : filters.status,
    priority: filters.priority,
    ownerUserId: scope === "team" ? filters.ownerUserId : "",
    projectCode: filters.projectCode,
    overdue: filters.overdue ? "1" : "",
    page: view === "board" ? 1 : page,
    perPage: view === "board" ? BOARD_LIMIT : PER_PAGE,
  }), [apiScope, filters, scope, view, page]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [l, s] = await Promise.all([
        misTaskApi.list(query),
        compact ? Promise.resolve(null) : misTaskApi.stats({ scope: apiScope, projectCode: filters.projectCode }),
      ]);
      const d = l?.data || { items: [], total: 0 };
      setData({ ...d, items: stampFetched(d.items || []) });
      if (s?.data) setStats(s.data);
    } catch (e) {
      setData({ items: [], total: 0 });
      if (!/permission/i.test(e?.message || "")) toast.error(e?.message || "Could not load tasks");
    } finally {
      setLoading(false);
    }
  }, [query, apiScope, filters.projectCode, compact]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const h = () => load();
    window.addEventListener(TASKS_CHANGED, h);
    return () => window.removeEventListener(TASKS_CHANGED, h);
  }, [load]);

  // a team task's status follows its members' parts — never moved from the list / board
  const canEditTask = useCallback(
    (t) => !t.isTeam && (access.isSuperAdmin || access.canEditOthers || t.ownerUserId === myId || t.createdBy === myId),
    [access, myId],
  );

  const moveTask = async (task, status) => {
    if (status === "Done" && !window.confirm(`Mark ${task.taskCode} Done?\n\nThe clock stops and the task is locked.`)) return;
    // optimistic: move the card now, undo on error
    setData((d) => ({ ...d, items: d.items.map((x) => (x.id === task.id ? { ...x, status } : x)) }));
    try {
      if (status === "In Progress") {
        if (!(await startClock(task.id))) { load(); return; }       // said no to overtime
      } else await misTaskApi.setStatus(task.id, status);
      toast.success(status === "In Progress" ? `${task.taskCode} started — time is being measured` : `${task.taskCode} → ${status}`);
    } catch (e) {
      toast.error(e?.message || "Could not move task");
      load();
    }
  };

  // live timers + reopen requests waiting for me
  const now = useTick(data.items.some((t) => t.isRunning));
  const [reqOpen, setReqOpen] = useState(false);

  const openCreate = (team = scope === "team_task") => { setEditing(null); setTeamForm(team); setFormOpen(true); };
  const openEdit = (t) => { setOpenId(null); setEditing(t); setFormOpen(true); };

  const cp = currentProject();
  const projectOptions = [
    { value: "", label: "All projects" },
    { value: "company", label: "Company (no project)" },
    ...(cp ? [{ value: cp.code, label: `${cp.code} : ${cp.name}` }] : []),
  ];

  const scopes = lockScope ? [] : SCOPES.filter((s) => !s.needsView || teamAllowed);
  const pages = Math.max(1, Math.ceil((data.total || 0) / PER_PAGE));
  const showOwner = scope !== "mine";
  const { columnOrder, tableRef, getThProps } = useResizableTable({ columns: LIST_COLS, storageKey: "misTaskSheetList" });

  const cols = columnOrder.filter((id) => more || !LIST_COLS.find((c) => c.id === id)?.more);

  const renderCell = (id, t) => {
    const td = "border border-[#b5b5b5] px-2 py-1 text-[13px]";
    switch (id) {
      case "code": return <td key={id} className={`${td} text-xs font-semibold text-gray-500 whitespace-nowrap`}>{t.taskCode}</td>;
      case "title": return (
        <td key={id} className={`${td} text-gray-800 font-medium max-w-[360px]`}>
          <span className={t.status === "Cancelled" ? "line-through text-gray-400" : ""}>{t.title}</span>
          {t.reopenCount > 0 && <span className="ml-2 text-[10px] text-purple-600">↺{t.reopenCount}</span>}
        </td>
      );
      case "type": return <td key={id} className={`${td} text-gray-700 whitespace-nowrap`}>{t.taskType || "—"}</td>;
      case "jobQty": case "doneQty": return <td key={id} className={`${td} text-right tabular-nums text-gray-800`}>{t[id] ?? "—"}</td>;
      case "jobUnit": return <td key={id} className={`${td} text-gray-700 whitespace-nowrap`}>{t.jobUnit || "—"}</td>;
      case "progress": return <td key={id} className={`${td} text-center tabular-nums font-semibold ${t.progress == null ? "" : doneBand(t.progress).cls}`}>{t.progress == null ? "—" : `${t.progress}%`}</td>;
      case "assignedBy": return <td key={id} className={`${td} text-gray-700 whitespace-nowrap`}>{t.createdByName || "—"}</td>;
      case "assignedTo": return t.isTeam ? (
        <td key={id} className={`${td} text-gray-700`} title={(t.teamNames || []).join(", ")}>
          <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-sm border border-indigo-200 bg-indigo-50 text-indigo-700 font-medium whitespace-nowrap">
            <Users size={11} /> Team · {t.teamDone ?? 0}/{t.teamSize ?? 0} done
          </span>
          {t.myPartStatus && (
            <span className={`ml-1.5 text-[10px] px-1.5 py-0.5 rounded border whitespace-nowrap ${PART_STYLE[t.myPartStatus] || ""}`}>my part: {t.myPartStatus}</span>
          )}
        </td>
      ) : <td key={id} className={`${td} text-gray-700 whitespace-nowrap`}>{t.ownerName || "—"}</td>;
      case "handoverTo": return <td key={id} className={`${td} text-gray-700 whitespace-nowrap`}>{t.handoverName || "—"}</td>;
      case "project": return <td key={id} className={`${td} text-gray-600 whitespace-nowrap`}>{t.projectCode || "Company"}</td>;
      case "priority": return <td key={id} className={td}><span className={`text-[11px] px-2 py-0.5 rounded border font-medium ${PRIORITY_STYLE[t.priority] || "bg-gray-50 text-gray-600 border-[#b5b5b5]"}`}>{t.priority}</span></td>;
      case "due": return <td key={id} className={`${td} whitespace-nowrap ${t.isOverdue ? "text-red-600 font-semibold" : "text-gray-600"}`}>{fmtDateTimeParts(t.dueDate, t.dueTime)}</td>;
      case "time": return <td key={id} className={td}><TaskTimer task={t} now={now} compact /></td>;
      case "effort": case "result": case "productive": {
        const v = t[{ effort: "effortScore", result: "resultScore", productive: "productiveRatio" }[id]];
        return <td key={id} title={SCORE_HELP[id]} className={`${td} text-right tabular-nums whitespace-nowrap font-semibold ${scoreTone(v)}`}>{fmtScore(v, id === "productive" ? "%" : "")}</td>;
      }
      case "status": return <td key={id} className={td}><span className="whitespace-nowrap text-black">{t.status}</span></td>;
      default: return null;
    }
  };

  const selectCls = "h-[30px] border border-[#8f8f8f] rounded-sm px-2 text-sm bg-white outline-none";

  return (
    <div className="space-y-2">
      {!compact && <GuideTour screen="tasks" />}
      {/* reopen requests waiting for me (higher level) */}
      {stats?.reopenToDecide > 0 && (
        <button onClick={() => setReqOpen(true)}
          className="w-full flex items-center gap-2 rounded-sm border border-amber-200 bg-amber-50 px-4 py-2.5 text-left text-sm text-amber-900 hover:bg-amber-100">
          <Hourglass size={15} /> <b>{stats.reopenToDecide}</b> reopen request{stats.reopenToDecide > 1 ? "s" : ""} waiting for your decision
          <span className="ml-auto text-xs font-semibold underline">Review</span>
        </button>
      )}

      {/* scope tabs + new */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex-1 min-w-[320px]">
          {scopes.length > 0 && (
            <Tabs value={scope === "self" ? "my_all" : scope} onChange={setScope}
              tabs={scopes.map((s) => ({ value: s.id, label: s.id === "team" && access.isSuperAdmin ? `${s.label} (All)` : s.label }))} />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {!daily && <Btn kind="plain" aria-pressed={more} onClick={toggleMore}>{more ? "Hide Details" : "Scores & Details"}</Btn>}
          {!daily && more && <Btn kind="plain" onClick={() => changeView(view === "board" ? "list" : "board")}>{view === "board" ? "List View" : "Board View"}</Btn>}
          <Btn kind="plain" onClick={load} loading={loading}>Refresh</Btn>
          <GuideHelpButton screen="tasks" />
          <Btn kind="draft" onClick={() => openCreate(true)}>New Team Task</Btn>
          <Btn kind="primary" data-shortcut="create" onClick={() => openCreate(false)}>New Task</Btn>
        </div>
      </div>

      {/* counts, and scores of the tasks done this month */}
      {!compact && !daily && more && (
        <div>
          <FigureStrip items={[
            { label: "To Do", f: { status: "To Do", overdue: false }, value: stats?.byStatus?.["To Do"] },
            { label: "In Progress", f: { status: "In Progress", overdue: false }, value: stats?.byStatus?.["In Progress"] },
            { label: "Overdue", f: { status: "", overdue: true }, value: stats?.overdue, tone: "text-red-700" },
            { label: "Due Today", value: stats?.dueToday },
            { label: "Done This Week", f: { status: "Done", overdue: false }, value: stats?.doneThisWeek },
          ].map(({ f, ...x }) => ({ ...x, value: x.value ?? 0, onClick: f && (() => setFilters((o) => ({ ...o, ...f }))) }))} />
          <FigureStrip items={[
            ["effort", "Time vs Estimate", stats?.scores?.effortScore, "", `${stats?.scores?.effortCount ?? 0} tasks with an estimate`],
            ["result", "Result Score", stats?.scores?.resultScore, "", `${stats?.scores?.resultCount ?? 0} tasks done this month`],
            ["productive", "Productive Hour Ratio", stats?.scores?.productiveRatio, "%", `${stats?.scores?.productiveHours ?? 0} h of ${stats?.scores?.officeHours ?? 0} working h`],
          ].map(([k, label, v, unit, sub]) => ({ label, sub, tone: scoreTone(v), value: <span title={SCORE_HELP[k]}>{fmtScore(v, unit)}</span> }))} />
        </div>
      )}

      {daily && <DailyReportView myId={myId} onOpenTask={setOpenId} />}

      {/* filters */}
      {!daily && <div className="flex flex-wrap gap-2 items-center border border-[#b5b5b5] bg-[#f2f2f2] px-2 py-1.5">
        <div className="relative">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input data-shortcut="search" type="text" placeholder="Search title / code…" value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="h-[30px] border border-[#8f8f8f] rounded-sm pl-8 pr-2 text-sm w-56 bg-white outline-none" />
        </div>
        {view === "list" && (
          <select value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))} className={selectCls}>
            <option value="">All status</option>
            {TASK_STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        )}
        {!lockScope && (scope === "my_all" || scope === "self") && (
          <select aria-label="Whose tasks" value={scope} onChange={(e) => setScope(e.target.value)} className={selectCls}>
            <option value="my_all">All my tasks</option>
            <option value="self">Only tasks I made</option>
          </select>
        )}
        {(more || filters.priority) && <select value={filters.priority} onChange={(e) => setFilters((f) => ({ ...f, priority: e.target.value }))} className={selectCls}>
          <option value="">All priority</option>
          {TASK_PRIORITIES.map((p) => <option key={p}>{p}</option>)}
        </select>}
        <div className="w-52">
          <SearchableSelect options={projectOptions} value={filters.projectCode}
            onChange={(v) => setFilters((f) => ({ ...f, projectCode: v ?? "" }))} placeholder="All projects" />
        </div>
        {scope === "team" && (
          <div className="w-56">
            <SearchableSelect options={owners} value={filters.ownerUserId} clearLabel="All employees"
              onChange={(v) => setFilters((f) => ({ ...f, ownerUserId: v ?? "" }))} placeholder="All employees" />
          </div>
        )}
        <label className="inline-flex items-center gap-1.5 text-sm text-gray-700 cursor-pointer select-none">
          <input type="checkbox" checked={filters.overdue} onChange={(e) => setFilters((f) => ({ ...f, overdue: e.target.checked }))}
            className="accent-red-600" /> Overdue only
        </label>
        {(filters.search || filters.status || filters.priority || filters.ownerUserId || filters.projectCode || filters.overdue) && (
          <button onClick={() => { setSearchText(""); setFilters({ search: "", status: "", priority: "", ownerUserId: "", projectCode: "", overdue: false }); }}
            className="text-xs text-blue-600 hover:underline">Clear filters</button>
        )}
      </div>}

      {/* content */}
      {daily ? null : loading && data.items.length === 0 ? (
        <div className="flex items-center justify-center py-16 text-gray-500 gap-2 text-sm"><Loader2 size={16} className="animate-spin" /> Loading…</div>
      ) : data.items.length === 0 ? (
        <div className="bg-white rounded-sm border border-dashed border-[#b5b5b5] py-14 text-center">
          <p className="text-sm text-gray-600">{HINTS.emptyTasks}</p>
          <button onClick={() => openCreate()} className="mt-3 text-sm text-blue-600 hover:underline">
            {scope === "team_task" ? "+ Create a team task" : "+ Create a task"}
          </button>
        </div>
      ) : view === "board" ? (
        <>
          <TaskBoard tasks={data.items} onOpen={(t) => setOpenId(t.id)} onMove={moveTask} canMove={(t) => !t.isLocked && canEditTask(t)} showOwner={showOwner} now={now} />
          {data.total > BOARD_LIMIT && (
            <p className="text-xs text-gray-500">Showing the first {BOARD_LIMIT} of {data.total} tasks. Use filters to narrow down.</p>
          )}
        </>
      ) : (
        <div className="bg-white border border-[#b5b5b5] overflow-hidden">
          <div className="overflow-x-auto">
            <table ref={tableRef} className="w-full text-sm border-collapse">
              <thead className="bg-[#d9d9d9]">
                <tr>
                  {cols.map((id) => (
                    <th key={id} {...getThProps(id, "border border-[#b5b5b5] px-2 py-1 text-left text-[13px] font-semibold text-black whitespace-nowrap")}>
                      {LIST_COLS.find((c) => c.id === id)?.label}
                    </th>
                  ))}
                  <th className="border border-[#b5b5b5] px-2 py-1 w-10" />
                </tr>
              </thead>
              <tbody>
                {data.items.map((t) => (
                  <tr key={t.id} onClick={() => setOpenId(t.id)} tabIndex={0}
                    onKeyDown={(e) => e.key === "Enter" && setOpenId(t.id)}
                    className="hover:bg-[#f2f8fb] cursor-pointer focus:outline-none focus:bg-[#e3f2f7]">
                    {cols.map((id) => renderCell(id, t))}
                    <td className="border border-[#b5b5b5] px-1 py-0.5" onClick={(e) => e.stopPropagation()}>
                      {t.isLocked ? (
                        <span title={t.reopenPending ? "Locked — reopen requested" : "Done — locked"} className="w-7 h-7 flex items-center justify-center text-gray-400">
                          {t.reopenPending ? <Hourglass size={14} className="text-amber-600" /> : <Lock size={14} />}
                        </span>
                      ) : canEditTask(t) && t.status === "To Do" ? (
                        <button title="Start — begins measuring work time" aria-label={`Start ${t.taskCode}`} onClick={() => moveTask(t, "In Progress")}
                          className="w-7 h-7 rounded-sm border border-blue-300 text-blue-600 hover:bg-blue-50 flex items-center justify-center"><Play size={13} /></button>
                      ) : canEditTask(t) && (t.status === "In Progress" || t.status === "On Hold") ? (
                        <button title="Done — stops the clock and locks the task" aria-label={`Mark ${t.taskCode} done`} onClick={() => moveTask(t, "Done")}
                          className="w-7 h-7 rounded-sm border border-[#b5b5b5] text-gray-400 hover:text-emerald-600 hover:border-emerald-500 flex items-center justify-center"><Check size={14} /></button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pages > 1 && (
            <div className="flex items-center justify-between px-4 py-2 border-t border-gray-100 text-xs text-gray-600">
              <span>{data.total} tasks · page {page} of {pages}</span>
              <div className="flex gap-1">
                <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page"
                  className="p-1.5 rounded border border-[#b5b5b5] disabled:opacity-40 hover:bg-gray-50"><ChevronLeft size={14} /></button>
                <button disabled={page >= pages} onClick={() => setPage((p) => p + 1)} aria-label="Next page"
                  className="p-1.5 rounded border border-[#b5b5b5] disabled:opacity-40 hover:bg-gray-50"><ChevronRight size={14} /></button>
              </div>
            </div>
          )}
        </div>
      )}

      <ReopenRequestsDialog open={reqOpen} onClose={() => setReqOpen(false)} onOpenTask={(id) => { setReqOpen(false); setOpenId(id); }} onChanged={load} />
      <TaskFormDialog open={formOpen} onClose={() => setFormOpen(false)} task={editing} access={access} onSaved={load} team={teamForm} />
      <TaskDetailSheet
        open={!!openId}
        taskId={openId}
        onClose={() => {
          setOpenId(null);
          if (searchParams?.get("task")) router.replace(window.location.pathname);
        }}
        onEdit={openEdit}
        onChanged={load}
      />
    </div>
  );
}
