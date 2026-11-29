"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ClipboardList, Download, HardHat, Loader2, Pencil, Plus, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import DataTable from "@/components/common/DataTable";
import {
  ChartLegend, ChartSection, DotTimeline, FilterSelect, KpiCard, ShareBar, StatusPill, TrackBars, fmtNumber,
} from "@/components/common/dashboard";
import MobilizationFormModal, { EMPTY_MOB, mobPayload, mobToForm } from "./MobilizationFormModal";
import { refreshGangProjects } from "./ProjectPicker";
import { fmtDate, todayStr } from "./shared";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import {
  MOB_STATUSES, MOB_STATUS_COLOR, bySite, bySkill, byStatus, deriveRows, summarize,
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

/** Gang Mobilization tab of Gang Tracker: planned vs deployed manpower per gang and site. */
export default function MobilizationPanel({ reloadKey = 0, onOpenGangs, onChanged }) {
  const [rows, setRows] = useState([]);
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
      const r = await apiRequest({ url: EP.MOBILIZATION });
      setRows(r?.data || []);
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
  const sites = useMemo(() => [...new Set(all.map((r) => r.site).filter(Boolean))].sort(), [all]);
  const skills = useMemo(() => [...new Set(all.map((r) => r.skill).filter(Boolean))].sort(), [all]);
  const view = useMemo(() => all.filter((r) =>
    (!filters.site || r.site === filters.site) &&
    (!filters.skill || r.skill === filters.skill) &&
    (!filters.status || r.status === filters.status)), [all, filters]);
  const k = useMemo(() => summarize(view), [view]);
  const siteRows = useMemo(() => bySite(view), [view]);
  const statusRows = useMemo(() => byStatus(view), [view]);
  const skillRows = useMemo(() => bySkill(view), [view]);
  const pending = useMemo(() => view.filter((r) => r.shortBy > 0)
    .sort((a, b) => b.daysLate - a.daysLate || (a.plannedReportDate || "").localeCompare(b.plannedReportDate || "")), [view]);
  const setFilter = (key) => (v) => setFilters((f) => ({ ...f, [key]: v }));
  const anyFilter = filters.site || filters.skill || filters.status;

  // ── add / edit / delete ──
  const openAdd = () => { setEditId(null); setForm({ ...EMPTY_MOB, site: filters.site || "" }); setModal(true); };
  const [history, setHistory] = useState(null);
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
      toast.success(editId ? "Requirement updated" : form.lines?.filter((l) => l.skill.trim()).length > 1 ? "Requirement created for each skill" : "Requirement created");
      setModal(false);
      fetchRows(); fetchLookups(); refreshGangProjects(); onChanged?.();
    } catch (e) {
      toast.error(e?.message || "Could not save");
    } finally {
      setSaving(false);
    }
  };
  const askDelete = (row) => setConfirmDel({
    title: "Delete requirement?", description: `${row.gangId}${row.skill ? ` (${row.skill})` : ""} at ${row.site} will be removed.`,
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
    const head = ["Gang", "Gang leader", "Skill", "Labour contractor", "Site", "Origin", "Planned", "Deployed", "Short by", "Fill %",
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
    { header: "Planned", accessor: "planned", align: "right" },
    {
      header: "Short", accessor: "shortBy", align: "right",
      render: (r) => (
        <input type="number" min="0" max={r.planned} value={draftOf(r).short} onClick={stop}
          onChange={(e) => setDraft(r, "short", e.target.value)} onKeyDown={(e) => e.key === "Enter" && saveDraft(r)}
          className={`${cellInput} w-16 text-right tabular-nums`} title="Workers still to arrive" />
      ),
    },
    { header: "Planned reporting", accessor: "plannedReportDate", render: date("plannedReportDate") },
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
        <button type="button" onClick={(e) => { stop(e); saveDraft(r); }} disabled={savingRow === r.id} title="Save short and remark"
          className="h-7 px-2.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50">
          {savingRow === r.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />} Save
        </button>
      ) : null,
    },
  ];
  const skillCols = [
    { header: "Skill", accessor: "skill" },
    { header: "Requirements", accessor: "lines", align: "right" },
    { header: "Sites", accessor: "sites", align: "right" },
    { header: "Gangs", accessor: "gangs", align: "right" },
    { header: "Gangs complete", accessor: "gangsFull", align: "right" },
    { header: "Gangs pending", accessor: "gangsShort", align: "right" },
    { header: "Planned", accessor: "planned", align: "right" },
    { header: "Deployed", accessor: "actual", align: "right" },
    { header: "Pending", accessor: "pending", align: "right", render: (s) => <span className={s.pending ? "text-amber-700 font-semibold" : "text-gray-400"}>{s.pending}</span> },
    { header: "Fill", accessor: "fillPct", render: (s) => <FillCell row={{ fillPct: s.fillPct, status: s.pending ? (s.actual ? "Partially Mobilized" : "Pending") : "Mobilized" }} /> },
    { header: "Overdue", accessor: "overdue", align: "right", render: (s) => <span className={s.overdue ? "text-red-600 font-semibold" : "text-gray-400"}>{s.overdue}</span> },
  ];
  const registerCols = [
    { header: "Gang", accessor: "gangId" },
    { header: "Gang leader", accessor: "gangLeader" },
    { header: "Leader phone", accessor: "leaderPhone" },
    { header: "Skill", accessor: "skill" },
    { header: "Labour contractor", accessor: "contractor" },
    { header: "Site", accessor: "site" },
    { header: "Origin", accessor: "originState" },
    { header: "Planned", accessor: "planned", align: "right" },
    { header: "Deployed", accessor: "actual", align: "right" },
    { header: "Fill", accessor: "fillPct", render: (r) => <FillCell row={r} /> },
    { header: "Planned reporting", accessor: "plannedReportDate", render: date("plannedReportDate") },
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
            {k.gangs > 0 && (
              <p className="text-xs text-gray-700 mt-1.5" id="takeaway">
                <b>{fmtNumber(k.actual)}</b> of <b>{fmtNumber(k.planned)}</b> planned workers are on site (<b>{pct1(k.pct)}</b>).{" "}
                <b>{fmtNumber(k.pending)}</b> workers are still to be mobilized, and <b className={k.overdue ? "text-red-600" : ""}>{n(k.overdue, "gang")}</b> {k.overdue === 1 ? "is" : "are"} short past the reporting date.
              </p>
            )}
          </div>
          {onOpenGangs && (
            <button onClick={onOpenGangs} className={ghostBtn}><HardHat className="w-3.5 h-3.5" /> Active Gangs</button>
          )}
          <button onClick={exportCSV} disabled={!view.length} className={ghostBtn} title="Export CSV"><Download className="w-3.5 h-3.5" /> Export CSV</button>
          <button onClick={() => window.print()} className={ghostBtn} title="Print"><Printer className="w-3.5 h-3.5" /></button>
          <button onClick={openAdd} className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5">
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
        ) : !rows.length ? (
          <div className="bg-white rounded-xl border border-gray-200 flex flex-col items-center justify-center py-20 text-gray-400 gap-2">
            <ClipboardList className="w-10 h-10 text-gray-300" strokeWidth={1.5} />
            <p className="text-sm font-medium">No requirements yet</p>
            <p className="text-xs text-gray-400">Create a requirement: the site, how many workers, which gang and when they should report.</p>
          </div>
        ) : (<>
          {/* KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-2" id="kpis">
            <KpiCard id="kpi-planned" label="Planned manpower" value={fmtNumber(k.planned)} sub={`${n(k.gangs, "gang")} · ${n(skillRows.length, "skill")}`} tone="blue" />
            <KpiCard id="kpi-actual" label="Deployed on site" value={fmtNumber(k.actual)} sub={`${n(k.gangsFull, "gang")} at full strength`} tone="emerald" />
            <KpiCard id="kpi-pct" label="Mobilization achieved" value={pct1(k.pct)} meter={k.pct} sub="deployed ÷ planned manpower" tone="gray" />
            <KpiCard id="kpi-pending" label="Pending mobilization" value={fmtNumber(k.pending)} unit="workers" sub={`${n(k.gangsShort, "gang")} still short`} tone="amber" />
            <KpiCard id="kpi-overdue" label="Overdue gangs" value={k.overdue} sub={`short past reporting date · ${k.noShow} not reported`} tone="red" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <ChartSection id="site-allocation" title={`${allocBy === "site" ? "Site" : "Skill"} allocation: deployed vs planned`}
              hint={`Grey track is planned manpower, filled bar is deployed. Select a ${allocBy} to filter the page.`}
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
                    key: s.skill, label: s.skill, value: s.actual, total: s.planned,
                    note: `${n(s.gangs, "gang")} (${s.gangsFull} complete)${s.pending ? ` · ${fmtNumber(s.pending)} workers pending` : " · fully mobilized"}`,
                  }))} />
              )}
            </ChartSection>

            <ChartSection id="deployment-status" title="Deployment status"
              hint="Share of requirement lines (gang × skill) in each status, with their planned manpower. Select a status to filter.">
              <ShareBar unit="lines" selected={filters.status} onSelect={setFilter("status")}
                items={statusRows.map((s) => ({
                  key: s.status, label: s.status, value: s.gangs, color: MOB_STATUS_COLOR[s.status],
                  sub: `· ${fmtNumber(s.planned)} workers`,
                }))} />
            </ChartSection>
          </div>

          <ChartSection id="reporting-timeline" title="Reporting dates by site"
            hint="Each dot is a gang at its planned reporting date; dot size is planned manpower. A line runs on to the actual reporting date where the gang arrived late."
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

          <ChartSection id="skill-summary" title="Skill-wise mobilization"
            hint="Manpower and gangs per skill: how many are planned, on site and still pending. Select a row to filter the page by that skill.">
            {skillRows.length
              ? <DataTable columns={skillCols} data={skillRows} paginate={false} showCreatedOn={false} storageKey="gang-mobilization-skills"
                  onRowClick={(s) => setFilter("skill")(filters.skill === s.skill ? "" : s.skill)} />
              : <p className="py-6 text-center text-xs text-gray-400">No requirements in view.</p>}
          </ChartSection>

          <ChartSection id="pending-mobilization" title="Pending mobilization"
            hint="Still short of planned strength, most overdue first. Enter how many are still short and a remark, then Save (or press Enter).">
            {pending.length
              ? <DataTable columns={pendingCols} data={pending} paginate={false} showCreatedOn={false} storageKey="gang-mobilization-pending" onRowClick={openEdit} />
              : <p className="py-6 text-center text-xs text-gray-400">Every gang in view is at full strength.</p>}
          </ChartSection>

          <ChartSection id="gang-register" title="Requirement register" hint={`${n(view.length, "line")} (gang × skill) shown`}>
            <DataTable columns={registerCols} data={view} storageKey="gang-mobilization-register" onRowClick={openEdit} />
          </ChartSection>
        </>)}
      </div>

      <MobilizationFormModal open={modal} onClose={() => setModal(false)} isEdit={!!editId} form={form} setForm={setForm}
        history={history} source={editRow?.thread?.topic}
        saving={saving} onSave={save} options={options} />

      <ConfirmDialog state={confirmDel} onClose={() => setConfirmDel(null)} />
    </>
  );
}
