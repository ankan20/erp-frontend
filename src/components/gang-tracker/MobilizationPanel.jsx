"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ClipboardList, Download, HardHat, Info, Loader2, Pencil, Plus, Printer, Trash2, Truck } from "lucide-react";
import { toast } from "sonner";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import DataTable from "@/components/common/DataTable";
import {
  ChartLegend, DotTimeline, FilterSelect, HoverCard, KpiCard, SegmentBars, ShareBar, StatusPill, TabbedSection, TrackBars, fmtNumber,
} from "@/components/common/dashboard";
import MobilizationFormModal, { EMPTY_MOB, mobPayload, mobToForm } from "./MobilizationFormModal";
import RequirementFormModal, { EMPTY_REQ, emptyReqLine, reqPayload, reqToForm } from "./RequirementFormModal";
import { refreshGangProjects } from "./ProjectPicker";
import { fmtDate, todayStr } from "./shared";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import {
  MOB_STATUSES, MOB_STATUS_COLOR, REQ_STATES, REQ_STATE_COLOR, bySite, byStatus, deriveReqs, deriveRows, reqLines, skillFulfilment, summarize,
} from "@/lib/gangMobilization";
import { downloadReport } from "@/lib/excel/erpExcel";

const EP = API_ENDPOINTS.HR.GANG_TRACKER;
const ghostBtn = "border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 rounded-lg px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50";
const pct1 = (v) => `${(v || 0).toFixed(1)}%`;
const n = (count, word) => `${fmtNumber(count)} ${word}${count === 1 ? "" : "s"}`;

function FillCell({ row }) {
  const c = MOB_STATUS_COLOR[row.status] || "#9ca3af";
  return (
    <span className="inline-flex items-center gap-2 w-full">
      <span className="h-1.5 w-14 rounded-full bg-gray-200 overflow-hidden shrink-0">
        <span className="block h-full rounded-full" style={{ width: `${Math.min(100, row.fillPct)}%`, background: c }} />
      </span>
      <span className="tabular-nums text-gray-600">{row.fillPct}%</span>
    </span>
  );
}

const cellInput = "h-7 rounded-md border border-gray-300 bg-white px-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500";

// colours for "how far a skill is filled": on site / promised but not arrived / no gang yet
const FILL_LEGEND = [
  { key: "mobilised", label: "Mobilised", color: "#10b981" },
  { key: "pending", label: "Pending (promised)", color: "#f59e0b" },
  { key: "noGang", label: "No gang yet", color: "#fca5a5" },
];
const fillSegments = (x) => [
  { key: "mobilised", value: x.deployed },
  { key: "pending", value: Math.max((x.assigned || 0) - (x.deployed || 0), 0) },
  { key: "noGang", value: x.unassigned || 0 },
];

/** One stacked line: mobilised · pending · no gang, out of what is needed. */
function FillBar({ x, total }) {
  const t = Math.max(total || 0, 1);
  return (
    <div className="h-2 rounded-full bg-gray-100 overflow-hidden flex">
      {fillSegments(x).filter((g) => g.value > 0).map((g) => (
        <div key={g.key} className="h-full" style={{ width: `${(g.value / t) * 100}%`, background: FILL_LEGEND.find((l) => l.key === g.key).color }} />
      ))}
    </div>
  );
}

/** Floating card for a requirement: each skill, how far it is filled, and which gangs fill it. */
function RequirementBreakdown({ req }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold text-gray-800">{req.code} · {req.site}</p>
        <StatusPill label={req.state} color={REQ_STATE_COLOR[req.state]} />
      </div>
      <p className="text-[11px] text-gray-500">
        Needed {req.required}{req.requiredBy ? ` by ${fmtDate(req.requiredBy)}` : ""} · promised {req.assigned} · mobilised <b className="text-gray-700">{req.deployed}</b>
      </p>
      <ChartLegend items={FILL_LEGEND} />
      <ul className="divide-y divide-gray-100 border-t border-gray-100">
        {req.lines.map((l) => (
          <li key={l.id} className="py-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-medium text-gray-800">{l.skill}</span>
              <span className="tabular-nums text-gray-500"><b className="text-gray-800">{l.deployed}</b> / {l.required}
                {l.pending > 0 && <span className="text-amber-700"> · {l.pending} pending</span>}
                {l.unassigned > 0 && <span className="text-red-600"> · {l.unassigned} no gang</span>}
              </span>
            </div>
            <div className="mt-1"><FillBar x={l} total={Math.max(l.required, l.assigned)} /></div>
            {l.gangs.length > 0 && (
              <p className="mt-1 text-[11px] text-gray-500">
                {l.gangs.map((g) => `${g.gangId} ${g.gangLeader || ""}: ${g.actual}/${g.planned}`).join(" · ")}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Floating card for a skill across requirements. */
function SkillCard({ s }) {
  return (
    <div className="space-y-2">
      <p className="font-semibold text-gray-800">{s.skill}</p>
      <div className="grid grid-cols-3 gap-2 text-center">
        {[["Required", s.required, "text-gray-800"], ["Promised", s.assigned, "text-gray-800"], ["Mobilised", s.deployed, "text-emerald-700"],
          ["Pending", s.pendingPromised, "text-amber-700"], ["No gang yet", s.unassigned, "text-red-600"], ["Gangs", s.gangs, "text-gray-800"]].map(([l, v, c]) => (
          <div key={l} className="rounded-lg bg-gray-50 py-1.5">
            <p className={`text-sm font-bold tabular-nums ${c}`}>{fmtNumber(v)}</p>
            <p className="text-[10px] text-gray-500 uppercase tracking-wide">{l}</p>
          </div>
        ))}
      </div>
      {s.gangList.length > 0 && (
        <div>
          <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide mb-1">Gangs (mobilised / promised)</p>
          <ul className="space-y-0.5">
            {s.gangList.map((g) => (
              <li key={g.gangId} className="flex justify-between gap-2"><span>{g.gangId} · {g.gangLeader || "—"}</span><span className="tabular-nums"><b>{g.actual}</b> / {g.planned}</span></li>
            ))}
          </ul>
        </div>
      )}
      {s.reqCodes.length > 0 && <p className="text-[11px] text-gray-500">In {s.reqCodes.join(", ")}</p>}
      <p className="text-[10px] text-gray-400">Click the bar to filter the page by this skill.</p>
    </div>
  );
}

function DueCell({ row }) {
  const cls = row.daysLate > 0 ? "text-red-600 font-semibold" : row.dueText === "Due today" ? "text-amber-700 font-semibold" : "text-gray-600";
  return <span className={cls}>{row.dueText}</span>;
}

/**
 * Gang Mobilization tab of Gang Tracker. Requirements say what each site needs (skill, manpower,
 * by when); gangs are assigned against them, and the page shows how far the gangs fill them.
 */
export default function MobilizationPanel({ reloadKey = 0, onOpenGangs, onChanged }) {
  const [rows, setRows] = useState([]);
  const [reqs, setReqs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({ site: "", skill: "", status: "" });
  // which list / chart tab is open; remembered per browser
  const remembered = (k, d) => { try { return (typeof window !== "undefined" && localStorage.getItem(k)) || d; } catch { return d; } };
  const [workTab, setWorkTabState] = useState("pending");
  const [chartTab, setChartTabState] = useState("skills");
  useEffect(() => {
    // read after mount so the server render and the first client render match
    setWorkTabState(remembered("gm.workTab", "pending")); setChartTabState(remembered("gm.chartTab", "skills"));
  }, []);
  const keep = (k, set) => (v) => { set(v); try { localStorage.setItem(k, v); } catch { /* private mode */ } };
  const setWorkTab = keep("gm.workTab", setWorkTabState);
  const setChartTab = keep("gm.chartTab", setChartTabState);
  const [options, setOptions] = useState({});

  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(EMPTY_MOB);
  const [saving, setSaving] = useState(false);
  const [confirmDel, setConfirmDel] = useState(null);

  const fetchRows = useCallback(async () => {
    setLoading(true);
    try {
      // gangs and requirements load separately, so one failing doesn't blank the whole page
      const [r, q] = await Promise.allSettled([apiRequest({ url: EP.MOBILIZATION }), apiRequest({ url: EP.REQUIREMENTS })]);
      if (r.status === "rejected" && q.status === "rejected") throw r.reason;
      setRows(r.status === "fulfilled" ? r.value?.data || [] : []);
      setReqs(q.status === "fulfilled" ? q.value?.data || [] : []);
      if (r.status === "rejected" || q.status === "rejected") toast.error(`${r.status === "rejected" ? "Gang mobilizations" : "Requirements"} could not be loaded.`);
      setError("");
    } catch (e) {
      setError(e?.message || "The gang register could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchLookups = useCallback(() => {
    apiRequest({ url: EP.MOBILIZATION_OPTIONS }).then((r) => setOptions(r?.data || {})).catch(() => {});
  }, []);

  useEffect(() => { fetchRows(); fetchLookups(); }, [fetchRows, fetchLookups, reloadKey]);

  // ── derived numbers (follow the filters) ──
  const today = todayStr();
  const all = useMemo(() => deriveRows(rows, today), [rows, today]);
  // requirements: one per site/date with many skill lines; numbers come from the lines in view
  const allReqs = useMemo(() => deriveReqs(reqs, today), [reqs, today]);
  const allLines = useMemo(() => reqLines(allReqs), [allReqs]);
  const sites = useMemo(() => [...new Set([...all, ...allReqs].map((r) => r.site).filter(Boolean))].sort(), [all, allReqs]);
  const skills = useMemo(() => [...new Set([...all, ...allLines].map((r) => r.skill).filter(Boolean))].sort(), [all, allLines]);
  const reqView = useMemo(() => allReqs.filter((r) =>
    (!filters.site || r.site === filters.site) && (!filters.skill || r.skills.includes(filters.skill))), [allReqs, filters]);
  const lineView = useMemo(() => allLines.filter((l) =>
    (!filters.site || l.site === filters.site) && (!filters.skill || l.skill === filters.skill)), [allLines, filters]);
  const kr = useMemo(() => {
    const sum = (f) => lineView.reduce((t, r) => t + f(r), 0);
    return {
      count: reqView.length, required: sum((r) => r.required), assigned: sum((r) => r.assigned),
      unassigned: sum((r) => r.unassigned), open: reqView.filter((r) => r.unassigned > 0).length,
      overdue: reqView.filter((r) => r.overdue).length, fulfilled: reqView.filter((r) => r.state === "Fulfilled").length,
    };
  }, [reqView, lineView]);
  const view = useMemo(() => all.filter((r) =>
    (!filters.site || r.site === filters.site) &&
    (!filters.skill || r.skill === filters.skill) &&
    (!filters.status || r.status === filters.status)), [all, filters]);
  const k = useMemo(() => summarize(view), [view]);
  const siteRows = useMemo(() => bySite(view), [view]);
  const statusRows = useMemo(() => byStatus(view), [view]);
  const skillRows = useMemo(() => skillFulfilment(lineView, view), [lineView, view]);
  const achieved = kr.required ? Math.round((k.actual / kr.required) * 1000) / 10 : k.pct;
  const pending = useMemo(() => view.filter((r) => r.shortBy > 0)
    .sort((a, b) => b.daysLate - a.daysLate || (a.plannedReportDate || "").localeCompare(b.plannedReportDate || "")), [view]);
  const setFilter = (key) => (v) => setFilters((f) => ({ ...f, [key]: v }));
  const anyFilter = filters.site || filters.skill || filters.status;

  // ── add / edit / delete ──
  const [history, setHistory] = useState(null);
  // Mobilize; from a requirement row, its site and date with a skill split of what still has no gang
  const openAssign = (req = null) => {
    setEditId(null); setHistory(null);
    let extra = {};
    if (req) {
      const open = req.lines.filter((l) => l.unassigned > 0);
      const lines = (open.length ? open : req.lines).map((l) => ({ skill: l.skill, planned: open.length ? l.unassigned : l.required, actual: "" }));
      extra = { site: req.site, plannedReportDate: req.requiredBy || "", split: true, lines };
    }
    setForm({ ...EMPTY_MOB, site: filters.site || "", skill: filters.skill || "", ...extra });
    setModal(true);
  };

  // ── requirements: add / edit / delete ──
  const [reqModal, setReqModal] = useState(false);
  const [reqEditId, setReqEditId] = useState(null);
  const [reqForm, setReqForm] = useState(EMPTY_REQ);
  const [reqHistory, setReqHistory] = useState(null);
  const [reqSaving, setReqSaving] = useState(false);
  const openNewReq = () => {
    setReqEditId(null);
    setReqForm({ ...EMPTY_REQ, site: filters.site || "", lines: [emptyReqLine(filters.skill || "")] });
    setReqModal(true);
  };
  const openEditReq = (r) => {
    setReqEditId(r.id); setReqForm(reqToForm(r)); setReqHistory(null); setReqModal(true);
    apiRequest({ url: EP.REQUIREMENT + r.id }).then((x) => setReqHistory(x?.data?.history || [])).catch(() => setReqHistory([]));
  };
  const saveReq = async () => {
    setReqSaving(true);
    try {
      if (reqEditId) {
        await apiRequest({ url: EP.REQUIREMENT + reqEditId, method: "PUT", data: reqPayload(reqForm) });
        toast.success("Requirement updated");
      } else {
        const r = await apiRequest({ url: EP.REQUIREMENTS, method: "POST", data: reqPayload(reqForm) });
        toast.success(r?.message || "Requirement created");
      }
      setReqModal(false);
      fetchRows(); fetchLookups(); refreshGangProjects();
    } catch (e) {
      toast.error(e?.message || "Could not save");
    }
    setReqSaving(false);
  };
  const askDeleteReq = (r) => setConfirmDel({
    title: "Delete requirement?", description: `${r.code} at ${r.site} (${r.skills.join(", ")}) will be removed. Gangs already mobilised stay.`,
    confirmLabel: "Delete", variant: "destructive",
    onConfirm: async () => {
      try {
        await apiRequest({ url: EP.REQUIREMENT + r.id, method: "DELETE" });
        toast.success(`${r.code} deleted`);
        fetchRows();
      } catch (e) {
        toast.error(e?.message || "Could not delete");
      }
    },
  });
  const reqEditRow = reqEditId ? reqs.find((r) => r.id === reqEditId) : null;
  const openEdit = (row) => {
    setEditId(row.id); setForm(mobToForm(row)); setHistory(null); setModal(true);
    apiRequest({ url: EP.MOBILIZATION_ITEM + row.id }).then((r) => setHistory(r?.data?.history || [])).catch(() => setHistory([]));
  };
  const editRow = editId ? rows.find((r) => r.id === editId) : null;

  // ── quick entry in the pending list: how many are still short, and a remark ──
  const [drafts, setDrafts] = useState({});
  const [savingRow, setSavingRow] = useState(null);
  const draftOf = (r) => drafts[r.id] || { short: String(r.shortBy), remarks: r.remarks || "" };
  const setDraft = (r, k, v) => setDrafts((d) => ({ ...d, [r.id]: { ...draftOf(r), [k]: v } }));
  const isDirty = (r) => {
    const d = drafts[r.id];
    return !!d && (Number(d.short) !== r.shortBy || (d.remarks || "") !== (r.remarks || ""));
  };
  const saveDraft = async (r) => {
    const d = draftOf(r);
    const short = Number(d.short);
    if (!Number.isFinite(short) || short < 0 || short > r.planned) return toast.error(`Short must be between 0 and ${r.planned}`);
    setSavingRow(r.id);
    try {
      await apiRequest({
        url: EP.MOBILIZATION_ITEM + r.id, method: "PUT",
        data: {
          actual: r.planned - short, remarks: d.remarks,
          ...(r.status === "In Transit" ? {} : { status: "Auto" }),
          changeNote: "Updated from the pending list",
        },
      });
      toast.success(`${r.gangId} · ${r.skill || ""}: ${short ? `${short} short` : "fully mobilized"}`);
      setDrafts((x) => { const { [r.id]: _drop, ...rest } = x; return rest; });
      fetchRows(); onChanged?.();
    } catch (e) {
      toast.error(e?.message || "Could not save");
    }
    setSavingRow(null);
  };
  const save = async () => {
    setSaving(true);
    try {
      const data = mobPayload(form);
      if (editId) await apiRequest({ url: EP.MOBILIZATION_ITEM + editId, method: "PUT", data });
      else await apiRequest({ url: EP.MOBILIZATION, method: "POST", data });
      toast.success(editId ? "Gang mobilization updated" : "Gang mobilized");
      setModal(false);
      fetchRows(); fetchLookups(); refreshGangProjects(); onChanged?.();
    } catch (e) {
      toast.error(e?.message || "Could not save");
    } finally {
      setSaving(false);
    }
  };
  const askDelete = (row) => setConfirmDel({
    title: "Remove gang mobilization?", description: `${row.gangId}${row.skill ? ` (${row.skill})` : ""} at ${row.site} will be removed.`,
    confirmLabel: "Delete", variant: "destructive", onConfirm: () => remove(row),
  });
  const remove = async (row) => {
    try {
      await apiRequest({ url: EP.MOBILIZATION_ITEM + row.id, method: "DELETE" });
      toast.success(`${row.gangId} deleted`);
      fetchRows(); onChanged?.();
    } catch (e) {
      toast.error(e?.message || "Could not delete");
    }
  };

  // ── export ──
  const exportExcel = () => {
    const text = (head, key, width) => ({ head, key, width });
    const count = (head, key) => ({ head, key, type: "plain", width: 11 });
    return downloadReport({
      file: `Gang_Mobilization_${today}`, title: "GANG MOBILIZATION", sheet: "Mobilization", landscape: true,
      columns: [
        { head: "Gang", key: "gangId", type: "code", width: 12 }, text("Gang Leader", "gangLeader", 24), text("Skill", "skill", 16), text("Labour Contractor", "contractor", 24),
        text("Site", "site", 16), text("Origin", "originState", 16), count("Promised", "planned"), count("Mobilised", "actual"), count("Pending", "shortBy"),
        { head: "Fill %", key: "fillPct", type: "percent", width: 10 }, { head: "Planned Reporting", key: "plannedReportDate", type: "date", width: 14 }, { head: "Actual Reporting", key: "actualReportDate", type: "date", width: 14 },
        text("Due", "dueText", 16), text("Status", "status", 16), text("Remarks", "remarks", 28),
      ],
      rows: view,
    });
  };

  // ── table columns ──
  const pill = (r) => <StatusPill label={r.status} color={MOB_STATUS_COLOR[r.status]} />;
  const date = (key) => function DateCell(r) { return <span className="tabular-nums">{fmtDate(r[key]) || "—"}</span>; };
  const stop = (e) => e.stopPropagation();
  const pendingCols = [
    { header: "Gang", accessor: "gangId" },
    { header: "Gang leader", accessor: "gangLeader" },
    { header: "Site", accessor: "site" },
    { header: "Skill", accessor: "skill" },
    { header: "Promised", accessor: "planned", align: "right" },
    { header: "Mobilised", accessor: "actual", align: "right", render: (r) => {
      const sh = Number(draftOf(r).short);
      return <span className="tabular-nums">{Number.isFinite(sh) ? Math.max(r.planned - sh, 0) : r.actual}</span>;
    } },
    {
      header: "Pending", accessor: "shortBy", align: "right",
      render: (r) => (
        <input type="number" min="0" max={r.planned} value={draftOf(r).short} onClick={stop}
          onChange={(e) => setDraft(r, "short", e.target.value)} onKeyDown={(e) => e.key === "Enter" && saveDraft(r)}
          className={`${cellInput} w-16 text-right tabular-nums`} title="Promised workers still to arrive" />
      ),
    },
    { header: "Reporting date", accessor: "plannedReportDate", render: date("plannedReportDate") },
    { header: "Due", accessor: "dueText", render: (r) => <DueCell row={r} /> },
    {
      header: "Remarks", accessor: "remarks", sortable: false,
      render: (r) => (
        <input value={draftOf(r).remarks} onClick={stop} onChange={(e) => setDraft(r, "remarks", e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && saveDraft(r)} placeholder="Add remark…" className={`${cellInput} w-56`} />
      ),
    },
    {
      header: "", accessor: "_save", sortable: false, filterable: false,
      render: (r) => isDirty(r) ? (
        <button data-shortcut="save" type="button" onClick={(e) => { stop(e); saveDraft(r); }} disabled={savingRow === r.id} title="Save pending and remark"
          className="h-7 px-2.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50">
          {savingRow === r.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />} Save
        </button>
      ) : null,
    },
  ];
  const num = (cls) => function NumCell(v) { return <span className={v ? cls : "text-gray-400"}>{fmtNumber(v)}</span>; };
  const reqCols = [
    { header: "Req.", accessor: "code" },
    { header: "Site", accessor: "site" },
    {
      header: "Skills", accessor: "skillsText", sortable: false,
      render: (r) => (
        <HoverCard content={<RequirementBreakdown req={r} />} width={380}>
          <span className="inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap max-w-[260px]" title="Hover or click for the skill-wise breakdown">
            <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-700 font-semibold border border-blue-100 shrink-0">
              {r.lines.length} skill{r.lines.length === 1 ? "" : "s"} · {r.lines.filter((l) => l.short === 0).length} done
            </span>
            <span className="text-xs text-gray-600 truncate">{r.skills.join(", ")}</span>
            <Info className="w-3.5 h-3.5 text-gray-400 shrink-0" />
          </span>
        </HoverCard>
      ),
    },
    { header: "Required", accessor: "required", align: "right" },
    { header: "Required by", accessor: "requiredBy", render: (r) => (
      <span className={`tabular-nums ${r.overdue ? "text-red-600 font-semibold" : ""}`}>{fmtDate(r.requiredBy) || "—"}</span>
    ) },
    { header: "Filled", accessor: "fillPct", sortable: false, render: (r) => (
      <div className="min-w-[120px]">
        <FillBar x={r} total={Math.max(r.required, r.assigned)} />
        <p className="text-[10px] text-gray-500 mt-0.5 tabular-nums">
          {r.deployed} mobilised{r.pending ? ` · ${r.pending} pending` : ""}{r.unassigned ? ` · ${r.unassigned} no gang` : ""}
        </p>
      </div>
    ) },
    { header: "Gangs", accessor: "gangCount", align: "right" },
    { header: "Status", accessor: "state", render: (r) => <StatusPill label={r.state} color={REQ_STATE_COLOR[r.state]} /> },
    { header: "Remarks", accessor: "remarks" },
    {
      header: "", accessor: "_act", sortable: false, filterable: false,
      render: (r) => (
        <span className="inline-flex gap-1">
          <button type="button" title="Mobilize a gang for this requirement (site, date and open skills prefilled)" onClick={(e) => { e.stopPropagation(); openAssign(r); }}
            className="h-7 px-2 rounded-md border border-gray-200 bg-white hover:bg-blue-50 text-blue-700 text-[11px] font-semibold inline-flex items-center gap-1"><Truck className="w-3.5 h-3.5" /> Mobilize</button>
          <button type="button" title="Edit requirement, add or change skills" onClick={(e) => { e.stopPropagation(); openEditReq(r); }} className="p-1 rounded hover:bg-blue-50 text-blue-600"><Pencil className="w-3.5 h-3.5" /></button>
          <button type="button" title="Delete requirement" onClick={(e) => { e.stopPropagation(); askDeleteReq(r); }} className="p-1 rounded hover:bg-red-50 text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
        </span>
      ),
    },
  ];
  const reqRows = useMemo(() => reqView.map((r) => ({
    ...r, skillsText: r.skills.join(", "), gangCount: r.gangs.length,
    fillPct: r.required ? Math.round((r.deployed / r.required) * 100) : 0,
  })), [reqView]);

  const registerCols = [
    { header: "Gang", accessor: "gangId" },
    { header: "Gang leader", accessor: "gangLeader" },
    { header: "Leader phone", accessor: "leaderPhone" },
    { header: "Skill", accessor: "skill" },
    { header: "Labour contractor", accessor: "contractor" },
    { header: "Site", accessor: "site" },
    { header: "Origin", accessor: "originState" },
    { header: "Promised", accessor: "planned", align: "right" },
    { header: "Mobilised", accessor: "actual", align: "right" },
    { header: "Pending", accessor: "shortBy", align: "right", render: (r) => num("text-amber-700 font-semibold")(r.shortBy) },
    { header: "Fill", accessor: "fillPct", render: (r) => <FillCell row={r} /> },
    { header: "Reporting date", accessor: "plannedReportDate", render: date("plannedReportDate") },
    { header: "Actual reporting", accessor: "actualReportDate", render: date("actualReportDate") },
    { header: "Status", accessor: "status", render: pill },
    { header: "Remarks", accessor: "remarks" },
    {
      header: "", accessor: "_act", sortable: false, filterable: false,
      render: (r) => (
        <span className="inline-flex gap-1">
          <button type="button" title="Edit" onClick={(e) => { e.stopPropagation(); openEdit(r); }} className="p-1 rounded hover:bg-blue-50 text-blue-600"><Pencil className="w-3.5 h-3.5" /></button>
          <button type="button" title="Delete" onClick={(e) => { e.stopPropagation(); askDelete(r); }} className="p-1 rounded hover:bg-red-50 text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
        </span>
      ),
    },
  ];

  return (
    <>
      <div className="space-y-3">
        {/* heading, takeaway, filters and actions in one compact bar */}
        <div className="bg-white rounded-xl border border-gray-200 px-4 py-2.5" id="header">
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-0 mr-auto">
              <h1 className="text-sm font-bold text-gray-800 leading-5">Labour Gang Mobilization
                <span className="ml-2 text-[11px] font-normal text-gray-500">as of {fmtDate(today)} · {filters.site || "all sites"}</span>
              </h1>
              {(kr.count > 0 || k.gangs > 0) && (
                <p className="text-[11px] text-gray-600 truncate" id="takeaway" title="Mobilised against required, with what is still open">
                  <b>{fmtNumber(k.actual)}</b>/<b>{fmtNumber(kr.required)}</b> mobilised ({pct1(achieved)}) ·{" "}
                  <b className={kr.unassigned ? "text-red-600" : ""}>{fmtNumber(kr.unassigned)}</b> no gang ·{" "}
                  <b className="text-amber-700">{fmtNumber(k.pending)}</b> pending ·{" "}
                  <b className={k.overdue ? "text-red-600" : ""}>{n(k.overdue, "gang")}</b> overdue
                </p>
              )}
            </div>
            {onOpenGangs && <button onClick={onOpenGangs} className={ghostBtn} title="Active Gang Members"><HardHat className="w-3.5 h-3.5" /><span className="hidden xl:inline">Active Gang Members</span></button>}
            <button onClick={exportExcel} disabled={!view.length} className={ghostBtn} title="Export Excel"><Download className="w-3.5 h-3.5" /><span className="hidden xl:inline">Export</span></button>
            <button onClick={() => window.print()} className={ghostBtn} title="Print"><Printer className="w-3.5 h-3.5" /></button>
            <button onClick={() => openAssign()} className={ghostBtn}><Truck className="w-3.5 h-3.5" /> Mobilize Gang</button>
            <button onClick={openNewReq} className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" /> New Requirement
            </button>
          </div>
          <div className="flex flex-wrap items-end gap-2 mt-2 pt-2 border-t border-gray-100" id="filters">
            <FilterSelect label="Site" value={filters.site} options={sites} onChange={setFilter("site")} allLabel="All sites" />
            <FilterSelect label="Skill" value={filters.skill} options={skills} onChange={setFilter("skill")} allLabel="All skills" />
            <FilterSelect label="Status" value={filters.status} options={MOB_STATUSES} onChange={setFilter("status")} allLabel="All statuses" />
            {anyFilter && (
              <button onClick={() => setFilters({ site: "", skill: "", status: "" })} className="text-xs text-blue-600 hover:underline pb-2">Clear filters</button>
            )}
          </div>
        </div>

        {error ? (
          <div className="bg-white rounded-xl border border-red-200 px-4 py-10 text-center text-sm text-red-600">{error}</div>
        ) : loading && !rows.length ? (
          <div className="flex items-center justify-center py-20 text-gray-400 gap-2"><Loader2 className="animate-spin w-5 h-5" /> Loading…</div>
        ) : !rows.length && !reqs.length ? (
          <div className="bg-white rounded-xl border border-gray-200 flex flex-col items-center justify-center py-20 text-gray-400 gap-2">
            <ClipboardList className="w-10 h-10 text-gray-300" strokeWidth={1.5} />
            <p className="text-sm font-medium">No requirements yet</p>
            <p className="text-xs text-gray-400">Create a requirement: the site, each skill, how many workers and by when. Then mobilize gangs to it.</p>
          </div>
        ) : (<>
          {/* KPIs: one compact strip */}
          <div className="grid grid-cols-3 md:grid-cols-6 gap-2" id="kpis">
            <KpiCard compact id="kpi-required" label="Required" value={fmtNumber(kr.required)} sub={`${n(kr.count, "requirement")} · ${n(skillRows.length, "skill")}`} tone="blue" />
            <KpiCard compact id="kpi-unassigned" label="No gang yet" value={fmtNumber(kr.unassigned)} sub={`${n(kr.open, "requirement")} still open`} tone="red" />
            <KpiCard compact id="kpi-assigned" label="Promised" value={fmtNumber(k.planned)} sub={`by ${n(k.gangs, "gang")}`} tone="gray" />
            <KpiCard compact id="kpi-actual" label="Mobilised" value={fmtNumber(k.actual)} sub={`${n(k.gangsFull, "gang")} fully mobilised`} tone="emerald" />
            <KpiCard compact id="kpi-pending" label="Pending" value={fmtNumber(k.pending)} sub={`${n(k.gangsShort, "gang")} pending · ${k.overdue} overdue`} tone="amber" />
            <KpiCard compact id="kpi-pct" label="Fulfilled" value={pct1(achieved)} meter={achieved} sub={`mobilised ÷ required · ${n(kr.fulfilled, "requirement")} done`} tone="gray" />
          </div>

          {/* work: the lists people act on, one tab each */}
          <TabbedSection id="work" value={workTab} onChange={setWorkTab} tabs={[
            {
              key: "pending", label: "Pending mobilization", count: pending.length,
              hint: "Promised workers still to arrive, most overdue first. Enter how many are still pending and a remark, then Save (or press Enter).",
              content: pending.length
                ? <DataTable columns={pendingCols} data={pending} paginate={false} showCreatedOn={false} storageKey="gang-mobilization-pending" onRowClick={openEdit} />
                : <p className="py-6 text-center text-xs text-gray-400">Every gang in view is at full strength.</p>,
            },
            {
              key: "requirements", label: "Requirements", count: reqRows.length,
              hint: `What each site needs, skill by skill; gangs at the same site and skill fill it, earliest date first.${kr.overdue ? ` ${n(kr.overdue, "requirement")} past the required date.` : ""} Hover the skills for the breakdown; click a row to edit or add skills.`,
              actions: <div className="hidden lg:block"><ChartLegend items={REQ_STATES.map((x) => ({ label: x, color: REQ_STATE_COLOR[x] }))} /></div>,
              content: reqRows.length
                ? <DataTable columns={reqCols} data={reqRows} storageKey="gang-mobilization-requirements" onRowClick={openEditReq} />
                : <p className="py-6 text-center text-xs text-gray-400">No requirements in view.</p>,
            },
            {
              key: "gangs", label: "Gang mobilizations", count: view.length,
              hint: "One line per gang, site and skill. Click a row to edit it.",
              content: <DataTable columns={registerCols} data={view} storageKey="gang-mobilization-register" onRowClick={openEdit} />,
            },
          ]} />

          {/* insights: the charts, one tab each */}
          <TabbedSection id="insights" value={chartTab} onChange={setChartTab} tabs={[
            {
              key: "skills", label: "Skill-wise manpower", count: skillRows.length,
              hint: "Mobilised, promised but not arrived, and still without a gang, against what is required. Hover a bar for the gangs; click to filter.",
              content: (
                <SegmentBars columns={2} legend={FILL_LEGEND} unit="workers" selected={filters.skill} onSelect={setFilter("skill")}
                  renderCard={(row) => <SkillCard s={row.s} />}
                  rows={skillRows.map((x) => ({
                    key: x.skill, label: x.skill, s: x,
                    total: Math.max(x.required, x.assigned), segments: fillSegments(x),
                    right: <><b className="text-gray-800">{fmtNumber(x.deployed)}</b> / {fmtNumber(x.required || x.assigned)}{x.required ? "" : " promised"}</>,
                  }))} />
              ),
            },
            {
              key: "sites", label: "Sites & status", count: siteRows.length,
              hint: "Left: promised (grey) vs mobilised per site. Right: gang lines by status. Click a site or status to filter.",
              content: (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <TrackBars selected={filters.site} onSelect={setFilter("site")}
                    rows={siteRows.map((x) => ({
                      key: x.site, label: x.site, value: x.actual, total: x.planned,
                      note: `${n(x.gangs, "gang")}${x.pending ? ` · ${fmtNumber(x.pending)} workers pending` : " · fully mobilized"}`,
                    }))} />
                  <ShareBar unit="assignments" selected={filters.status} onSelect={setFilter("status")}
                    items={statusRows.map((x) => ({
                      key: x.status, label: x.status, value: x.gangs, color: MOB_STATUS_COLOR[x.status],
                      sub: `· ${fmtNumber(x.planned)} workers`,
                    }))} />
                </div>
              ),
            },
            {
              key: "timeline", label: "Reporting dates",
              hint: "Each dot is a gang at its reporting date; size is promised manpower. A line runs to the actual date where it arrived late.",
              actions: <div className="hidden lg:block"><ChartLegend items={MOB_STATUSES.map((x) => ({ label: x, color: MOB_STATUS_COLOR[x] }))} /></div>,
              content: (
                <DotTimeline today={today} sizeLabel="workers promised"
                  lanes={siteRows.map((x) => x.site)}
                  points={view.filter((r) => r.plannedReportDate).map((r) => ({
                    key: r.id, lane: r.site || "—", date: r.plannedReportDate, endDate: r.actualReportDate,
                    size: r.planned, color: MOB_STATUS_COLOR[r.status] || "#9ca3af",
                    title: `${r.gangId} · ${r.gangLeader || "—"} · ${r.skill || ""}`,
                    lines: [
                      `Reporting ${fmtDate(r.plannedReportDate)}${r.actualReportDate ? ` · arrived ${fmtDate(r.actualReportDate)}` : ""}`,
                      `${r.actual} / ${r.planned} mobilised · ${r.status} · ${r.dueText}`,
                    ],
                  }))} />
              ),
            },
          ]} />
        </>)}
      </div>

      <MobilizationFormModal open={modal} onClose={() => setModal(false)} isEdit={!!editId} form={form} setForm={setForm}
        history={history} source={editRow?.thread?.topic}
        saving={saving} onSave={save} options={options} />

      <RequirementFormModal open={reqModal} onClose={() => setReqModal(false)} isEdit={!!reqEditId} form={reqForm} setForm={setReqForm}
        saving={reqSaving} onSave={saveReq} skills={options.skills || []} history={reqHistory} row={reqEditRow} />

      <ConfirmDialog state={confirmDel} onClose={() => setConfirmDel(null)} />
    </>
  );
}
