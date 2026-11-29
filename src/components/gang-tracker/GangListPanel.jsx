"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart3, Download, Loader2, Pencil, Plus, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import DataTable from "@/components/common/DataTable";
import { FilterSelect, KpiCard, StatusPill, fmtNumber } from "@/components/common/dashboard";
import GangFormModal, { EMPTY_GANG, GANG_STATUSES, gangToForm } from "./GangFormModal";
import { todayStr } from "./shared";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";

const EP = API_ENDPOINTS.HR.GANG_TRACKER;
const ghostBtn = "border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 rounded-lg px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50";
const n = (count, word) => `${fmtNumber(count)} ${word}${count === 1 ? "" : "s"}`;
const uniq = (rows, key) => [...new Set(rows.map((r) => r[key]).filter(Boolean))].sort();

/** Gang List tab of Gang Tracker: every gang under its leader (a Gang Tracker member). */
export default function GangListPanel({ reloadKey = 0, onOpenMobilization, onChanged }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({ trade: "", contractor: "", status: "" });

  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(EMPTY_GANG);
  const [history, setHistory] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirmDel, setConfirmDel] = useState(null);

  const fetchRows = useCallback(async () => {
    setLoading(true);
    try {
      const r = await apiRequest({ url: EP.GANGS });
      setRows(r?.data || []);
      setError("");
    } catch (e) {
      setError(e?.message || "The gang list could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { fetchRows(); }, [fetchRows, reloadKey]);

  const options = useMemo(() => ({
    trades: uniq(rows, "trade"), contractors: uniq(rows, "contractor"), states: uniq(rows, "originState"),
  }), [rows]);
  const view = useMemo(() => rows.filter((g) =>
    (!filters.trade || g.trade === filters.trade) &&
    (!filters.contractor || g.contractor === filters.contractor) &&
    (!filters.status || g.status === filters.status)), [rows, filters]);
  const k = useMemo(() => ({
    gangs: view.length,
    active: view.filter((g) => g.status === "Active").length,
    onSite: view.filter((g) => g.deployed > 0).length,
    strength: view.reduce((s, g) => s + (g.strength || 0), 0),
    deployed: view.reduce((s, g) => s + (g.deployed || 0), 0),
  }), [view]);
  const setFilter = (key) => (v) => setFilters((f) => ({ ...f, [key]: v }));
  const anyFilter = filters.trade || filters.contractor || filters.status;

  // ── add / edit / delete ──
  const openAdd = () => { setEditId(null); setForm(EMPTY_GANG); setHistory(null); setModal(true); };
  const openEdit = (g) => {
    setEditId(g.id); setForm(gangToForm(g)); setHistory(null); setModal(true);
    apiRequest({ url: EP.GANG + g.id }).then((r) => setHistory(r?.data?.history || [])).catch(() => setHistory([]));
  };
  const save = async () => {
    setSaving(true);
    try {
      if (editId) await apiRequest({ url: EP.GANG + editId, method: "PUT", data: form });
      else await apiRequest({ url: EP.GANGS, method: "POST", data: form });
      toast.success(editId ? "Gang updated" : "Gang added");
      setModal(false);
      fetchRows(); onChanged?.();
    } catch (e) {
      toast.error(e?.message || "Could not save");
    } finally {
      setSaving(false);
    }
  };
  const askDelete = (g) => setConfirmDel({
    title: "Delete gang?", description: `${g.code} (${g.leaderName}) will be removed from the Gang List.`,
    confirmLabel: "Delete", variant: "destructive", onConfirm: () => remove(g),
  });
  const remove = async (g) => {
    try {
      await apiRequest({ url: EP.GANG + g.id, method: "DELETE" });
      toast.success(`${g.code} deleted`);
      fetchRows(); onChanged?.();
    } catch (e) {
      toast.error(e?.message || "Could not delete");
    }
  };

  const exportCSV = () => {
    const head = ["Gang", "Gang leader", "Leader phone", "Trade", "Labour contractor", "Origin", "Strength", "Status",
      "Sites", "Mobilizations", "Planned", "Deployed", "Remarks"];
    const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = view.map((g) => [g.code, g.leaderName, g.leaderPhone, g.trade, g.contractor, g.originState, g.strength, g.status,
      (g.sites || []).join("; "), g.mobilizations, g.planned, g.deployed, g.remarks].map(esc).join(","));
    const blob = new Blob([[head.map(esc).join(","), ...lines].join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `gang-list-${todayStr()}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const cols = [
    { header: "Gang", accessor: "code" },
    { header: "Gang leader", accessor: "leaderName" },
    { header: "Leader phone", accessor: "leaderPhone" },
    { header: "Trade", accessor: "trade" },
    { header: "Labour contractor", accessor: "contractor" },
    { header: "Origin", accessor: "originState" },
    { header: "Strength", accessor: "strength", align: "right" },
    { header: "Sites", accessor: "sitesText", render: (g) => g.sitesText || <span className="text-gray-400">Not on site</span> },
    { header: "Planned", accessor: "planned", align: "right" },
    { header: "Deployed", accessor: "deployed", align: "right" },
    { header: "Status", accessor: "status", render: (g) => <StatusPill label={g.status} color={g.status === "Active" ? "#10b981" : "#9ca3af"} /> },
    { header: "Remarks", accessor: "remarks" },
    {
      header: "", accessor: "_act", sortable: false, filterable: false,
      render: (g) => (
        <span className="inline-flex gap-1">
          <button type="button" title="Edit" onClick={(e) => { e.stopPropagation(); openEdit(g); }} className="p-1 rounded hover:bg-blue-50 text-blue-600"><Pencil className="w-3.5 h-3.5" /></button>
          <button type="button" title="Delete" onClick={(e) => { e.stopPropagation(); askDelete(g); }} className="p-1 rounded hover:bg-red-50 text-red-500"><Trash2 className="w-3.5 h-3.5" /></button>
        </span>
      ),
    },
  ];
  const tableRows = useMemo(() => view.map((g) => ({ ...g, sitesText: (g.sites || []).join(", ") })), [view]);

  return (
    <>
      <div className="space-y-3">
        <div className="bg-white rounded-xl border border-gray-200 px-4 py-3 flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-base font-bold text-gray-800">Gang List</h1>
            <p className="text-[11px] text-gray-500">
              Every labour gang under its leader. Leaders are Gang Tracker members; a new leader name adds both the member and the gang.
            </p>
          </div>
          {onOpenMobilization && (
            <button onClick={onOpenMobilization} className={ghostBtn}><BarChart3 className="w-3.5 h-3.5" /> Gang Mobilization</button>
          )}
          <button onClick={exportCSV} disabled={!view.length} className={ghostBtn} title="Export CSV"><Download className="w-3.5 h-3.5" /> Export CSV</button>
          <button onClick={() => window.print()} className={ghostBtn} title="Print"><Printer className="w-3.5 h-3.5" /></button>
          <button onClick={openAdd} className="bg-blue-600 hover:bg-blue-700 text-white rounded-lg px-4 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Add Gang
          </button>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 px-4 py-3 flex flex-wrap items-end gap-3">
          <FilterSelect label="Trade" value={filters.trade} options={options.trades} onChange={setFilter("trade")} allLabel="All trades" />
          <FilterSelect label="Labour contractor" value={filters.contractor} options={options.contractors} onChange={setFilter("contractor")} allLabel="All contractors" />
          <FilterSelect label="Status" value={filters.status} options={GANG_STATUSES} onChange={setFilter("status")} allLabel="All statuses" />
          {anyFilter && (
            <button onClick={() => setFilters({ trade: "", contractor: "", status: "" })} className="text-xs text-blue-600 hover:underline pb-2">Clear filters</button>
          )}
        </div>

        {error ? (
          <div className="bg-white rounded-xl border border-red-200 px-4 py-10 text-center text-sm text-red-600">{error}</div>
        ) : loading && !rows.length ? (
          <div className="flex items-center justify-center py-20 text-gray-400 gap-2"><Loader2 className="animate-spin w-5 h-5" /> Loading…</div>
        ) : !rows.length ? (
          <div className="bg-white rounded-xl border border-gray-200 flex flex-col items-center justify-center py-20 text-gray-400 gap-2">
            <p className="text-4xl">👷</p>
            <p className="text-sm font-medium">No gangs yet</p>
            <p className="text-xs text-gray-400">Add a gang here, or type a new leader name when adding a gang on Gang Mobilization.</p>
          </div>
        ) : (<>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <KpiCard label="Gangs" value={fmtNumber(k.gangs)} sub={`${fmtNumber(k.active)} active`} tone="blue" />
            <KpiCard label="On a site" value={fmtNumber(k.onSite)} sub={`${n(k.gangs - k.onSite, "gang")} not deployed`} tone="emerald" />
            <KpiCard label="Total strength" value={fmtNumber(k.strength)} unit="workers" sub="usual headcount of these gangs" tone="gray" />
            <KpiCard label="Deployed now" value={fmtNumber(k.deployed)} unit="workers" sub="across all their sites" tone="amber" />
          </div>

          <div className="bg-white rounded-xl border border-gray-200 p-3">
            <DataTable columns={cols} data={tableRows} storageKey="gang-list" onRowClick={openEdit} />
          </div>
        </>)}
      </div>

      <GangFormModal open={modal} onClose={() => setModal(false)} isEdit={!!editId} form={form} setForm={setForm}
        saving={saving} onSave={save} options={options} history={history} />

      <ConfirmDialog state={confirmDel} onClose={() => setConfirmDel(null)} />
    </>
  );
}
