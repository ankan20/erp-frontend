"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ClipboardList, Download, HardHat, Loader2, Pencil, Plus, Printer, Trash2 } from "lucide-react";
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
  MOB_STATUSES, MOB_STATUS_COLOR, bySite, byStatus, deriveRows, summarize,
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

function DueCell({ row }) {
  const cls = row.daysLate > 0 ? "text-red-600 font-semibold" : row.dueText === "Due today" ? "text-amber-700 font-semibold" : "text-gray-600";
  return <span className={cls}>{row.dueText}</span>;
}

/** Gang Mobilization tab of Gang Tracker: planned vs deployed manpower per gang and site. */
export default function MobilizationPanel({ reloadKey = 0, onOpenGangs, onChanged }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({ site: "", trade: "", status: "" });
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
  const trades = useMemo(() => [...new Set(all.map((r) => r.trade).filter(Boolean))].sort(), [all]);
  const view = useMemo(() => all.filter((r) =>
    (!filters.site || r.site === filters.site) &&
    (!filters.trade || r.trade === filters.trade) &&
    (!filters.status || r.status === filters.status)), [all, filters]);
  const k = useMemo(() => summarize(view), [view]);
  const siteRows = useMemo(() => bySite(view), [view]);
  const statusRows = useMemo(() => byStatus(view), [view]);
  const pending = useMemo(() => view.filter((r) => r.shortBy > 0)
    .sort((a, b) => b.daysLate - a.daysLate || (a.plannedReportDate || "").localeCompare(b.plannedReportDate || "")), [view]);
  const setFilter = (key) => (v) => setFilters((f) => ({ ...f, [key]: v }));
  const anyFilter = filters.site || filters.trade || filters.status;

  // ── add / edit / delete ──
  const openAdd = () => { setEditId(null); setForm({ ...EMPTY_MOB, site: filters.site || "" }); setModal(true); };
  const [history, setHistory] = useState(null);
  const openEdit = (row) => {
    setEditId(row.id); setForm(mobToForm(row)); setHistory(null); setModal(true);
    apiRequest({ url: EP.MOBILIZATION_ITEM + row.id }).then((r) => setHistory(r?.data?.history || [])).catch(() => setHistory([]));
  };
  const editRow = editId ? rows.find((r) => r.id === editId) : null;
  const save = async () => {
    setSaving(true);
    try {
      const data = mobPayload(form);
      if (editId) await apiRequest({ url: EP.MOBILIZATION_ITEM + editId, method: "PUT", data });
      else await apiRequest({ url: EP.MOBILIZATION, method: "POST", data });
      toast.success(editId ? "Requirement updated" : "Requirement created");
      setModal(false);
      fetchRows(); fetchLookups(); refreshGangProjects(); onChanged?.();
    } catch (e) {
      toast.error(e?.message || "Could not save");
    } finally {
      setSaving(false);
    }
  };
  const askDelete = (row) => setConfirmDel({
    title: "Delete requirement?", description: `${row.gangId} at ${row.site} will be removed.`,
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
    const head = ["Gang", "Gang leader", "Trade", "Labour contractor", "Site", "Origin", "Planned", "Deployed", "Short by", "Fill %",
      "Planned reporting", "Actual reporting", "Due", "Status", "Remarks"];
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = view.map((r) => [r.gangId, r.gangLeader, r.trade, r.contractor, r.site, r.originState, r.planned, r.actual, r.shortBy,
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
  const pendingCols = [
    { header: "Gang", accessor: "gangId" },
    { header: "Gang leader", accessor: "gangLeader" },
    { header: "Site", accessor: "site" },
    { header: "Trade", accessor: "trade" },
    { header: "Short by", accessor: "shortBy", align: "right" },
    { header: "Planned reporting", accessor: "plannedReportDate", render: date("plannedReportDate") },
    { header: "Due", accessor: "dueText", render: (r) => <DueCell row={r} /> },
    { header: "Remarks", accessor: "remarks" },
  ];
  const registerCols = [
    { header: "Gang", accessor: "gangId" },
    { header: "Gang leader", accessor: "gangLeader" },
    { header: "Leader phone", accessor: "leaderPhone" },
    { header: "Trade", accessor: "trade" },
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
          <FilterSelect label="Trade" value={filters.trade} options={trades} onChange={setFilter("trade")} allLabel="All trades" />
          <FilterSelect label="Deployment status" value={filters.status} options={MOB_STATUSES} onChange={setFilter("status")} allLabel="All statuses" />
          {anyFilter && (
            <button onClick={() => setFilters({ site: "", trade: "", status: "" })} className="text-xs text-blue-600 hover:underline pb-2">Clear filters</button>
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
            <KpiCard id="kpi-planned" label="Planned manpower" value={fmtNumber(k.planned)} sub={`across ${n(k.gangs, "gang")}`} tone="blue" />
            <KpiCard id="kpi-actual" label="Deployed on site" value={fmtNumber(k.actual)} sub={`${n(k.gangsFull, "gang")} at full strength`} tone="emerald" />
            <KpiCard id="kpi-pct" label="Mobilization achieved" value={pct1(k.pct)} meter={k.pct} sub="deployed ÷ planned manpower" tone="gray" />
            <KpiCard id="kpi-pending" label="Pending mobilization" value={fmtNumber(k.pending)} unit="workers" sub={`${n(k.gangsShort, "gang")} still short`} tone="amber" />
            <KpiCard id="kpi-overdue" label="Overdue gangs" value={k.overdue} sub={`short past reporting date · ${k.noShow} not reported`} tone="red" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <ChartSection id="site-allocation" title="Site allocation: deployed vs planned"
              hint="Grey track is planned manpower, filled bar is deployed. Select a site to filter the page.">
              <TrackBars selected={filters.site} onSelect={setFilter("site")}
                rows={siteRows.map((s) => ({
                  key: s.site, label: s.site, value: s.actual, total: s.planned,
                  note: `${n(s.gangs, "gang")}${s.pending ? ` · ${fmtNumber(s.pending)} workers pending` : " · fully mobilized"}`,
                }))} />
            </ChartSection>

            <ChartSection id="deployment-status" title="Deployment status by gang"
              hint="Share of gangs in each status, with their planned manpower. Select a status to filter.">
              <ShareBar unit="gangs" selected={filters.status} onSelect={setFilter("status")}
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
                title: `${r.gangId} · ${r.gangLeader || "—"} · ${r.trade || ""}`,
                lines: [
                  `Planned ${fmtDate(r.plannedReportDate)}${r.actualReportDate ? ` · arrived ${fmtDate(r.actualReportDate)}` : ""}`,
                  `${r.actual} / ${r.planned} deployed · ${r.status} · ${r.dueText}`,
                ],
              }))} />
          </ChartSection>

          <ChartSection id="pending-mobilization" title="Pending mobilization" hint="Gangs still short of planned strength, most overdue first.">
            {pending.length
              ? <DataTable columns={pendingCols} data={pending} paginate={false} showCreatedOn={false} storageKey="gang-mobilization-pending" onRowClick={openEdit} />
              : <p className="py-6 text-center text-xs text-gray-400">Every gang in view is at full strength.</p>}
          </ChartSection>

          <ChartSection id="gang-register" title="Gang-wise mobilization register" hint={`${n(view.length, "gang")} shown`}>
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
