"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ClipboardList, Download, HardHat, Loader2, Pencil, Plus, Printer, Trash2, Truck } from "lucide-react";
import { toast } from "sonner";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import DataTable from "@/components/common/DataTable";
import {
  ChartLegend, ChartSection, DotTimeline, FilterSelect, KpiCard, ShareBar, StatusPill, TrackBars, fmtNumber,
} from "@/components/common/dashboard";
import MobilizationFormModal, { EMPTY_MOB, fromRequirement, mobPayload, mobToForm } from "./MobilizationFormModal";
import RequirementFormModal, { EMPTY_REQ, reqToForm } from "./RequirementFormModal";
import { refreshGangProjects } from "./ProjectPicker";
import { fmtDate, todayStr } from "./shared";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import {
  MOB_STATUSES, MOB_STATUS_COLOR, REQ_STATES, REQ_STATE_COLOR, bySite, byStatus, deriveReqs, deriveRows, skillFulfilment, summarize,
} from "@/lib/gangMobilization";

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

function Segmented({ value, onChange, items }) {
  return (
    <div className="inline-flex shrink-0 rounded-lg border border-gray-200 bg-gray-50 p-0.5">
      {items.map(([k, label]) => (
        <button key={k} type="button" onClick={() => onChange(k)}
          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap ${value === k ? "bg-white text-blue-700 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
          {label}
        </button>
      ))}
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
  const [allocBy, setAllocBy] = useState("site");   // allocation chart: by site or by skill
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
  const allReqs = useMemo(() => deriveReqs(reqs, today), [reqs, today]);
  const sites = useMemo(() => [...new Set([...all, ...allReqs].map((r) => r.site).filter(Boolean))].sort(), [all, allReqs]);
  const skills = useMemo(() => [...new Set([...all, ...allReqs].map((r) => r.skill).filter(Boolean))].sort(), [all, allReqs]);
  const reqView = useMemo(() => allReqs.filter((r) =>
    (!filters.site || r.site === filters.site) && (!filters.skill || r.skill === filters.skill)), [allReqs, filters]);
  const kr = useMemo(() => {
    const sum = (f) => reqView.reduce((t, r) => t + f(r), 0);
    return {
      count: reqView.length, required: sum((r) => r.required), assigned: sum((r) => r.assigned),
      unassigned: sum((r) => r.unassigned), open: reqView.filter((r) => r.unassigned > 0).length,
      overdue: reqView.filter((r) => r.overdue).length, fulfilled: reqView.filter((r) => r.state === "Fulfilled").length,
    };
  }, [reqView]);
  const view = useMemo(() => all.filter((r) =>
    (!filters.site || r.site === filters.site) &&
    (!filters.skill || r.skill === filters.skill) &&
    (!filters.status || r.status === filters.status)), [all, filters]);
  const k = useMemo(() => summarize(view), [view]);
  const siteRows = useMemo(() => bySite(view), [view]);
  const statusRows = useMemo(() => byStatus(view), [view]);
  const skillRows = useMemo(() => skillFulfilment(reqView, view), [reqView, view]);
  const achieved = kr.required ? Math.round((k.actual / kr.required) * 1000) / 10 : k.pct;
  const pending = useMemo(() => view.filter((r) => r.shortBy > 0)
    .sort((a, b) => b.daysLate - a.daysLate || (a.plannedReportDate || "").localeCompare(b.plannedReportDate || "")), [view]);
  const setFilter = (key) => (v) => setFilters((f) => ({ ...f, [key]: v }));
  const anyFilter = filters.site || filters.skill || filters.status;

  // ── add / edit / delete ──
  const [history, setHistory] = useState(null);
  const openAssign = (req = null) => {
    setEditId(null); setHistory(null);
    setForm({ ...EMPTY_MOB, site: filters.site || "", skill: filters.skill || "", ...fromRequirement(req) });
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
    setReqForm({ ...EMPTY_REQ, site: filters.site || "", lines: [{ skill: filters.skill || "", required: "", requiredBy: "" }] });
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
        await apiRequest({ url: EP.REQUIREMENT + reqEditId, method: "PUT", data: reqForm });
        toast.success("Requirement updated");
      } else {
        const lines = reqForm.lines.filter((l) => l.skill.trim() || l.required);
        const r = await apiRequest({ url: EP.REQUIREMENTS, method: "POST", data: { ...reqForm, lines } });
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
    title: "Delete requirement?", description: `${r.code} (${r.skill}, ${r.required} at ${r.site}) will be removed.`,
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
  const exportCSV = () => {
    const head = ["Gang", "Gang leader", "Skill", "Labour contractor", "Site", "Origin", "Promised", "Mobilised", "Pending", "Fill %",
      "Planned reporting", "Actual reporting", "Due", "Status", "Remarks"];
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = view.map((r) => [r.gangId, r.gangLeader, r.skill, r.contractor, r.site, r.originState, r.planned, r.actual, r.shortBy,
      r.fillPct, r.plannedReportDate, r.actualReportDate, r.dueText, r.status, r.remarks].map(esc).join(","));
    const blob = new Blob([[head.map(esc).join(","), ...lines].join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `gang-mobilization-${today}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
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
        <button type="button" onClick={(e) => { stop(e); saveDraft(r); }} disabled={savingRow === r.id} title="Save pending and remark"
          className="h-7 px-2.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50">
          {savingRow === r.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />} Save
        </button>
      ) : null,
    },
  ];
  const num = (cls) => function NumCell(v) { return <span className={v ? cls : "text-gray-400"}>{fmtNumber(v)}</span>; };
  const skillCols = [
    { header: "Skill", accessor: "skill" },
    { header: "Requirements", accessor: "requirements", align: "right" },
    { header: "Sites", accessor: "sites", align: "right" },
    { header: "Required", accessor: "required", align: "right" },
    { header: "Promised by gangs", accessor: "assigned", align: "right" },
    { header: "No gang yet", accessor: "unassigned", align: "right", render: (x) => num("text-red-600 font-semibold")(x.unassigned) },
    { header: "Mobilised", accessor: "deployed", align: "right" },
    { header: "Pending", accessor: "pendingPromised", align: "right", render: (x) => num("text-amber-700 font-semibold")(x.pendingPromised) },
    { header: "Short of requirement", accessor: "short", align: "right", render: (x) => num("text-gray-700")(x.short) },
    { header: "Fill", accessor: "fillPct", render: (x) => <FillCell row={{ fillPct: x.fillPct, status: x.short ? (x.deployed ? "Partially Mobilized" : "Pending") : "Mobilized" }} /> },
    { header: "Gangs", accessor: "gangs", align: "right" },
    { header: "Gangs complete", accessor: "gangsFull", align: "right" },
    { header: "Gangs pending", accessor: "gangsShort", align: "right" },
  ];
  const reqCols = [
    { header: "Req.", accessor: "code" },
    { header: "Site", accessor: "site" },
    { header: "Skill", accessor: "skill" },
    { header: "Required", accessor: "required", align: "right" },
    { header: "Required by", accessor: "requiredBy", render: (r) => (
      <span className={`tabular-nums ${r.overdue ? "text-red-600 font-semibold" : ""}`}>{fmtDate(r.requiredBy) || "—"}</span>
    ) },
    { header: "Promised", accessor: "assigned", align: "right" },
    { header: "Mobilised", accessor: "deployed", align: "right" },
    { header: "Pending", accessor: "pendingPromised", align: "right", render: (r) => num("text-amber-700 font-semibold")(r.pendingPromised) },
    { header: "No gang yet", accessor: "unassigned", align: "right", render: (r) => num("text-red-600 font-semibold")(r.unassigned) },
    { header: "Gangs", accessor: "gangsText", render: (r) => r.gangsText || <span className="text-gray-400">None yet</span> },
    { header: "Status", accessor: "state", render: (r) => <StatusPill label={r.state} color={REQ_STATE_COLOR[r.state]} /> },
    { header: "Remarks", accessor: "remarks" },
    {
      header: "", accessor: "_act", sortable: false, filterable: false,
      render: (r) => (
        <span className="inline-flex gap-1">
          <button type="button" title="Mobilize a gang for this requirement (site and skill prefilled)" onClick={(e) => { e.stopPropagation(); openAssign(r); }}
            className="h-7 px-2 rounded-md border border-gray-200 bg-white hover:bg-blue-50 text-blue-700 text-[11px] font-semibold inline-flex items-center gap-1"><Truck className="w-3.5 h-3.5" /> Mobilize</button>
          <button type="button" title="Edit requirement" onClick={(e) => { e.stopPropagation(); openEditReq(r); }} className="p-1 rounded hover:bg-blue-50 text-blue-600"><Pencil className="w-3.5 h-3.5" /></button>
          <button type="button" title="Delete requirement" onClick={(e) => { e.stopPropagation(); askDeleteReq(r); }} className="p-1 rounded hover:bg-red-50 text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
        </span>
      ),
    },
  ];
  const reqRows = useMemo(() => reqView.map((r) => ({
    ...r, gangsText: [...new Set(r.gangs.map((g) => g.gangId))].join(", "), pendingPromised: Math.max(r.assigned - r.deployed, 0),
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
        {/* heading + takeaway */}
        <div className="bg-white rounded-xl border border-gray-200 px-4 py-3 flex flex-wrap items-start gap-3" id="header">
          <div className="min-w-0 flex-1">
            <h1 className="text-base font-bold text-gray-800">Labour Gang Mobilization</h1>
            <p className="text-[11px] text-gray-500">Deployment status as of {fmtDate(today)} · {filters.site || "all project sites"}</p>
            {(kr.count > 0 || k.gangs > 0) && (
              <p className="text-xs text-gray-700 mt-1.5" id="takeaway">
                <b>{fmtNumber(k.actual)}</b> of <b>{fmtNumber(kr.required)}</b> required workers are mobilised (<b>{pct1(achieved)}</b>).{" "}
                <b className={kr.unassigned ? "text-red-600" : ""}>{fmtNumber(kr.unassigned)}</b> still have no gang assigned,{" "}
                <b>{fmtNumber(k.pending)}</b> promised workers are still pending, and <b className={k.overdue ? "text-red-600" : ""}>{n(k.overdue, "gang")}</b> {k.overdue === 1 ? "is" : "are"} short past the reporting date.
              </p>
            )}
          </div>
          {onOpenGangs && (
            <button onClick={onOpenGangs} className={ghostBtn}><HardHat className="w-3.5 h-3.5" /> Active Gangs</button>
          )}
          <button onClick={exportCSV} disabled={!view.length} className={ghostBtn} title="Export CSV"><Download className="w-3.5 h-3.5" /> Export CSV</button>
          <button onClick={() => window.print()} className={ghostBtn} title="Print"><Printer className="w-3.5 h-3.5" /></button>
          <button onClick={() => openAssign()} className={ghostBtn}><Truck className="w-3.5 h-3.5" /> Mobilize Gang</button>
          <button onClick={openNewReq} className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> New Requirement
          </button>
        </div>

        {/* filters */}
        <div className="bg-white rounded-xl border border-gray-200 px-4 py-3 flex flex-wrap items-end gap-3" id="filters">
          <FilterSelect label="Project site" value={filters.site} options={sites} onChange={setFilter("site")} allLabel="All sites" />
          <FilterSelect label="Skill" value={filters.skill} options={skills} onChange={setFilter("skill")} allLabel="All skills" />
          <FilterSelect label="Deployment status" value={filters.status} options={MOB_STATUSES} onChange={setFilter("status")} allLabel="All statuses" />
          {anyFilter && (
            <button onClick={() => setFilters({ site: "", skill: "", status: "" })} className="text-xs text-blue-600 hover:underline pb-2">Clear filters</button>
          )}
        </div>

        {error ? (
          <div className="bg-white rounded-xl border border-red-200 px-4 py-10 text-center text-sm text-red-600">{error}</div>
        ) : loading && !rows.length ? (
          <div className="flex items-center justify-center py-20 text-gray-400 gap-2"><Loader2 className="animate-spin w-5 h-5" /> Loading…</div>
        ) : !rows.length && !reqs.length ? (
          <div className="bg-white rounded-xl border border-gray-200 flex flex-col items-center justify-center py-20 text-gray-400 gap-2">
            <ClipboardList className="w-10 h-10 text-gray-300" strokeWidth={1.5} />
            <p className="text-sm font-medium">No requirements yet</p>
            <p className="text-xs text-gray-400">Create a requirement: the site, each skill, how many workers and by when. Then assign gangs to it.</p>
          </div>
        ) : (<>
          {/* KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2" id="kpis">
            <KpiCard id="kpi-required" label="Required manpower" value={fmtNumber(kr.required)} sub={`${n(kr.count, "requirement")} · ${n(skillRows.length, "skill")}`} tone="blue" />
            <KpiCard id="kpi-unassigned" label="Not assigned to a gang" value={fmtNumber(kr.unassigned)} unit="workers" sub={`${n(kr.open, "requirement")} still open`} tone="red" />
            <KpiCard id="kpi-assigned" label="Promised by gangs" value={fmtNumber(k.planned)} unit="workers" sub={`by ${n(k.gangs, "gang")}`} tone="gray" />
            <KpiCard id="kpi-actual" label="Mobilised" value={fmtNumber(k.actual)} unit="workers" sub={`${n(k.gangsFull, "gang")} fully mobilised`} tone="emerald" />
            <KpiCard id="kpi-pending" label="Pending (promised, not arrived)" value={fmtNumber(k.pending)} unit="workers" sub={`${n(k.gangsShort, "gang")} pending · ${k.overdue} overdue`} tone="amber" />
            <KpiCard id="kpi-pct" label="Requirement fulfilled" value={pct1(achieved)} meter={achieved} sub={`mobilised ÷ required · ${n(kr.fulfilled, "requirement")} done`} tone="gray" />
          </div>

          <ChartSection id="requirements" title="Requirements"
            hint={`The central list of what each site needs. Gangs mobilised to the same site and skill count towards it, earliest date first. ${kr.overdue ? `${n(kr.overdue, "requirement")} past the required date and not fulfilled. ` : ""}Click a row to edit it.`}
            actions={<div className="hidden md:block"><ChartLegend items={REQ_STATES.map((x) => ({ label: x, color: REQ_STATE_COLOR[x] }))} /></div>}>
            {reqRows.length
              ? <DataTable columns={reqCols} data={reqRows} storageKey="gang-mobilization-requirements" onRowClick={openEditReq} />
              : <p className="py-6 text-center text-xs text-gray-400">No requirements in view.</p>}
          </ChartSection>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <ChartSection id="site-allocation" title={`${allocBy === "site" ? "Site" : "Skill"} allocation: mobilised vs ${allocBy === "site" ? "promised" : "required"}`}
              hint={`Grey track is ${allocBy === "skill" ? "required" : "promised"} manpower, filled bar is mobilised. Select a ${allocBy} to filter the page.`}
              actions={<Segmented value={allocBy} onChange={setAllocBy} items={[["site", "By site"], ["skill", "By skill"]]} />}>
              {allocBy === "site" ? (
                <TrackBars selected={filters.site} onSelect={setFilter("site")}
                  rows={siteRows.map((s) => ({
                    key: s.site, label: s.site, value: s.actual, total: s.planned,
                    note: `${n(s.gangs, "gang")}${s.pending ? ` · ${fmtNumber(s.pending)} workers pending` : " · fully mobilized"}`,
                  }))} />
              ) : (
                <TrackBars selected={filters.skill} onSelect={setFilter("skill")}
                  rows={skillRows.map((s) => ({
                    key: s.skill, label: s.skill, value: s.deployed, total: s.required || s.assigned,
                    note: `${n(s.gangs, "gang")} (${s.gangsFull} complete)${s.unassigned ? ` · ${fmtNumber(s.unassigned)} not assigned` : ""}${s.short ? ` · ${fmtNumber(s.short)} short on site` : " · fulfilled"}`,
                  }))} />
              )}
            </ChartSection>

            <ChartSection id="deployment-status" title="Deployment status"
              hint="Share of gang assignments in each status, with their manpower. Select a status to filter.">
              <ShareBar unit="assignments" selected={filters.status} onSelect={setFilter("status")}
                items={statusRows.map((s) => ({
                  key: s.status, label: s.status, value: s.gangs, color: MOB_STATUS_COLOR[s.status],
                  sub: `· ${fmtNumber(s.planned)} workers`,
                }))} />
            </ChartSection>
          </div>

          <ChartSection id="reporting-timeline" title="Reporting dates by site"
            hint="Each dot is a gang at its reporting date; dot size is promised manpower. A line runs on to the actual reporting date where the gang arrived late."
            actions={<div className="hidden md:block"><ChartLegend items={MOB_STATUSES.map((s) => ({ label: s, color: MOB_STATUS_COLOR[s] }))} /></div>}>
            <div className="md:hidden mb-2"><ChartLegend items={MOB_STATUSES.map((s) => ({ label: s, color: MOB_STATUS_COLOR[s] }))} /></div>
            <DotTimeline today={today} sizeLabel="workers planned"
              lanes={siteRows.map((s) => s.site)}
              points={view.filter((r) => r.plannedReportDate).map((r) => ({
                key: r.id, lane: r.site || "—", date: r.plannedReportDate, endDate: r.actualReportDate,
                size: r.planned, color: MOB_STATUS_COLOR[r.status] || "#9ca3af",
                title: `${r.gangId} · ${r.gangLeader || "—"} · ${r.skill || ""}`,
                lines: [
                  `Planned ${fmtDate(r.plannedReportDate)}${r.actualReportDate ? ` · arrived ${fmtDate(r.actualReportDate)}` : ""}`,
                  `${r.actual} / ${r.planned} deployed · ${r.status} · ${r.dueText}`,
                ],
              }))} />
          </ChartSection>

          <ChartSection id="skill-summary" title="Skill-wise fulfilment"
            hint="Per skill: required, promised by gangs, mobilised and still pending, and the gangs on it. Select a row to filter the page by that skill.">
            {skillRows.length
              ? <DataTable columns={skillCols} data={skillRows} paginate={false} showCreatedOn={false} storageKey="gang-mobilization-skills"
                  onRowClick={(s) => setFilter("skill")(filters.skill === s.skill ? "" : s.skill)} />
              : <p className="py-6 text-center text-xs text-gray-400">No requirements in view.</p>}
          </ChartSection>

          <ChartSection id="pending-mobilization" title="Pending mobilization"
            hint="Gangs with promised workers still to arrive, most overdue first. Enter how many are still pending and a remark, then Save (or press Enter).">
            {pending.length
              ? <DataTable columns={pendingCols} data={pending} paginate={false} showCreatedOn={false} storageKey="gang-mobilization-pending" onRowClick={openEdit} />
              : <p className="py-6 text-center text-xs text-gray-400">Every gang in view is at full strength.</p>}
          </ChartSection>

          <ChartSection id="gang-register" title="Gang mobilizations" hint={`${n(view.length, "line")} shown · one line per gang, site and skill`}>
            <DataTable columns={registerCols} data={view} storageKey="gang-mobilization-register" onRowClick={openEdit} />
          </ChartSection>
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
