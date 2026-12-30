"use client";

/**
 * Cash Flow — Finance › Accounts › Cash Flow
 *
 * One month split into W1…W5 (editable date ranges). For each week:
 *   + inflow    sale bills falling due in the week (invoice date + payment-terms days)
 *   − outflow   purchase bills billed in the week (bill / processing date)
 *   = net
 *
 * Two tabs: System Generated (all of the above, read only) and Budgeted Cash Flow (CashFlowInput: the same
 * figures to type over, as Liabilities for this month and Investment for the next).
 *
 * Scope: the selected project, or All projects (admins only).
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle, CalendarRange, ChevronLeft, ChevronRight, Loader2, Plus, RefreshCw,
  RotateCcw, Trash2,
} from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import StepTabs from "@/components/common/StepTabs";
import { LEGACY } from "@/components/profile/DashboardOverview";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { getLocalStorage } from "@/lib/localStorage";
import { getfmtDisplaydate } from "@/helper/getfmtDisplayDate";
import { C_IN, C_NET, C_OUT, FlowKpi, PartyBars, WeeklyFlowChart, byParty, rs, rsShort } from "./CashFlowCharts";
import CashFlowInput from "./CashFlowInput";

const EP = API_ENDPOINTS.FINANCE.CASH_FLOW;
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const shortDate = (s) => (s ? new Date(`${s}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) : "");
const thisMonth = () => ymd(new Date()).slice(0, 7);
const shiftMonth = (key, n) => {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return ymd(d).slice(0, 7);
};
const monthLabel = (key) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
};
const defaultWeeks = (key) => {
  const [y, m] = key.split("-").map(Number);
  const last = new Date(y, m, 0).getDate();
  return [[1, 7], [8, 14], [15, 21], [22, 28], [29, last]]
    .filter(([a]) => a <= last)
    .map(([a, b]) => ({ start: `${key}-${String(a).padStart(2, "0")}`, end: `${key}-${String(b).padStart(2, "0")}` }));
};

const STATUS_OPTIONS = [
  { value: "submitted", label: "Approved + pending approval" },
  { value: "approved",  label: "Approved only" },
  { value: "all",       label: "All incl. drafts" },
];
const SOURCE_TEXT = {
  project: "custom ranges for this project",
  company: "company ranges",
  default: "default ranges",
};

const STATUS_CLS = {
  Approved: "bg-emerald-50 text-emerald-700",
  Draft:    "bg-gray-100 text-gray-600",
};
const StatusChip = ({ s }) => (
  <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${STATUS_CLS[s] || "bg-amber-50 text-amber-700"}`}>
    {String(s || "").replace(/_/g, " ")}
  </span>
);

/** Edit W1…W5 date ranges for one month. */
function WeeksDialog({ month, projectCode, scopeLabel, current, source, onClose, onSaved }) {
  const [rows, setRows] = useState(current.map((w) => ({ start: w.start, end: w.end })));
  const [saving, setSaving] = useState(false);
  const set = (i, k, v) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const add = () => setRows((r) => {
    const prevEnd = r.length ? new Date(`${r[r.length - 1].end}T00:00:00`) : new Date(`${month}-01T00:00:00`);
    const s = new Date(prevEnd); if (r.length) s.setDate(s.getDate() + 1);
    const e = new Date(s); e.setDate(e.getDate() + 6);
    return [...r, { start: ymd(s), end: ymd(e) }];
  });
  const remove = (i) => setRows((r) => r.filter((_, j) => j !== i));

  const problem = useMemo(() => {
    for (let i = 0; i < rows.length; i++) {
      const { start, end } = rows[i];
      if (!start || !end) return `W${i + 1}: pick both dates`;
      if (start > end) return `W${i + 1}: start is after end`;
      if (i && start <= rows[i - 1].end) return `W${i + 1} must start after W${i} ends`;
    }
    return rows.length ? null : "Add at least one week";
  }, [rows]);

  const save = async () => {
    if (problem) return toast.error(problem);
    setSaving(true);
    try {
      await apiRequest({ url: EP.SAVE_WEEKS, method: "POST", data: { month, projectCode: projectCode || "", weeks: rows } });
      toast.success(`Week ranges saved for ${monthLabel(month)}`);
      onSaved();
    } catch (e) { toast.error(e?.message || "Could not save week ranges"); } finally { setSaving(false); }
  };
  const reset = async () => {
    setSaving(true);
    try {
      await apiRequest({ url: EP.RESET_WEEKS, method: "POST", data: { month, projectCode: projectCode || "" } });
      toast.success(projectCode ? "Back to the company / default ranges" : "Back to the default ranges");
      onSaved();
    } catch (e) { toast.error(e?.message || "Could not reset"); } finally { setSaving(false); }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[95vw] max-w-[520px] sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Week ranges · {monthLabel(month)}</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-gray-500">
          {scopeLabel} — now using {SOURCE_TEXT[source] || "default ranges"}. Weeks may start up to 7 days before the month
          and end up to 7 days after it, and must not overlap.
        </p>
        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="w-8 text-sm font-semibold text-indigo-700">W{i + 1}</span>
              <input type="date" value={r.start} onChange={(e) => set(i, "start", e.target.value)}
                className="h-8 flex-1 rounded-md border px-2 text-sm" />
              <span className="text-gray-400">→</span>
              <input type="date" value={r.end} onChange={(e) => set(i, "end", e.target.value)}
                className="h-8 flex-1 rounded-md border px-2 text-sm" />
              <button type="button" onClick={() => remove(i)} disabled={rows.length <= 1}
                className="rounded p-1.5 text-gray-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30" title="Remove week">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button type="button" onClick={add} disabled={rows.length >= 5}
            className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs hover:bg-gray-50 disabled:opacity-40">
            <Plus className="h-3.5 w-3.5" /> Add week
          </button>
          <button type="button" onClick={() => setRows(defaultWeeks(month))}
            className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs hover:bg-gray-50">
            <CalendarRange className="h-3.5 w-3.5" /> Fill default split
          </button>
          {problem && <span className="text-xs text-rose-600">{problem}</span>}
        </div>
        <div className="flex items-center justify-between border-t pt-3">
          <button type="button" onClick={reset} disabled={saving || (projectCode ? source !== "project" : source === "default")}
            className="inline-flex items-center gap-1 text-xs text-gray-600 hover:text-rose-600 disabled:opacity-40"
            title="Remove the saved ranges for this month">
            <RotateCcw className="h-3.5 w-3.5" /> Reset to {projectCode ? "company / default" : "default"}
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="rounded-md border px-3 py-1.5 text-sm hover:bg-gray-50">Cancel</button>
            <button type="button" onClick={save} disabled={saving || !!problem}
              className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-3 py-1.5 text-sm text-white hover:bg-indigo-700 disabled:opacity-50">
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Save ranges
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

const { th: TH, td: TD } = LEGACY;
const SUM = "bg-[#ececec] font-bold";     // net row and month column
const PICKED = "bg-[#fff2cc]";            // the week whose bills are listed below

function Panel({ title, right, className = "", bodyClass = "", children }) {
  return (
    <section className={`${LEGACY.panel} min-w-0 ${className}`}>
      <h2 className={`${LEGACY.bar} flex items-center justify-between gap-2 px-2.5 py-1 text-[12px] font-bold`}>{title}{right}</h2>
      <div className={bodyClass}>{children}</div>
    </section>
  );
}

function BillTable({ title, rows, kind, onOpen }) {
  const sale = kind === "sale";
  const settledOf = (r) => Number((sale ? r.received : r.paid) || 0);
  const sum = (get) => rows.reduce((a, r) => a + get(r), 0);
  return (
    <Panel title={`${title} (${rows.length})`}>
      {!rows.length ? (
        <p className="px-3 py-6 text-center text-xs text-gray-600">No {sale ? "sale bills fall due" : "purchase bills"} in this week.</p>
      ) : (
        <div className="max-h-[360px] overflow-auto">
          <table className="w-full border-collapse text-[12px]">
            <thead className={`${LEGACY.thead} sticky top-0`}>
              <tr>
                <th className={`${TH} text-left`}>Bill</th>
                <th className={`${TH} text-left`}>Status</th>
                <th className={`${TH} text-left`}>{sale ? "Customer" : "Vendor"}</th>
                <th className={`${TH} text-left`}>{sale ? "Invoice date" : "Bill date"}</th>
                {sale && <th className={`${TH} text-left`}>Due date</th>}
                <th className={`${TH} text-right`}>Booked</th>
                <th className={`${TH} text-right`}>{sale ? "Received" : "Paid"}</th>
                <th className={`${TH} text-right`}>{sale ? "To get" : "To pay"}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.id} className={`cursor-pointer hover:bg-[#dbe5f1] ${LEGACY.zebra(i)}`} onClick={() => onOpen(kind, r)}>
                  <td className={TD}>
                    <span className="font-medium text-blue-700">{r.billNo || `#${r.id}`}</span>
                    <p className="text-[11px] text-gray-600">{r.projectCode}</p>
                  </td>
                  <td className={`${TD} whitespace-nowrap`}><StatusChip s={r.workflowStatus} /></td>
                  <td className={TD}>
                    {r.partyName || "-"}
                    {!sale && r.vendorBillNo && <p className="text-[11px] text-gray-600">Vendor bill {r.vendorBillNo}</p>}
                  </td>
                  <td className={`${TD} whitespace-nowrap`}>{getfmtDisplaydate(sale ? r.invoiceDate : r.billDate)}</td>
                  {sale && (
                    <td className={`${TD} whitespace-nowrap`}>
                      {getfmtDisplaydate(r.dueDate)}
                      <p className="text-[11px] text-gray-600">{r.termsDays ? `${r.termsDays} days` : "On invoice date"}</p>
                    </td>
                  )}
                  <td className={`${TD} whitespace-nowrap text-right tabular-nums`}>{rs(r.amount)}</td>
                  <td className={`${TD} whitespace-nowrap text-right tabular-nums`}>{rs(settledOf(r))}</td>
                  <td className={`${TD} whitespace-nowrap text-right tabular-nums`}>{rs(r.balance)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="sticky bottom-0">
              <tr className={SUM}>
                <td colSpan={sale ? 5 : 4} className={`${TD} text-right`}>Total</td>
                {[(r) => Number(r.amount || 0), settledOf, (r) => Number(r.balance || 0)].map((get, i) => (
                  <td key={i} className={`${TD} whitespace-nowrap text-right tabular-nums`}>{rs(sum(get))}</td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </Panel>
  );
}

export default function CashFlowPage({ isAdmin }) {
  const router = useRouter();
  const projectInfo = getLocalStorage("projectInfo") || {};
  const projectCode = projectInfo?.projectCode || "";

  const [month, setMonth] = useState(thisMonth);
  const [scope, setScope] = useState(projectCode ? "project" : "all");
  const [statuses, setStatuses] = useState("submitted");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);       // weekNo
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState("system");
  const [dirty, setDirty] = useState(false);            // typed figures not saved yet
  const [confirm, setConfirm] = useState(null);
  const [reload, setReload] = useState(0);

  const scopeCode = scope === "project" ? projectCode : "";

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const qs = new URLSearchParams({ month, statuses, projectCode: scopeCode }).toString();
      const res = await apiRequest({ url: `${EP.GET}?${qs}`, method: "GET" });
      const d = res.data;
      setData(d);
      const today = ymd(new Date());
      const hit = (d?.weeks || []).find((w) => w.start <= today && today <= w.end);
      setSelected((cur) => (d?.weeks || []).some((w) => w.weekNo === cur) ? cur : (hit?.weekNo || d?.weeks?.[0]?.weekNo || null));
    } catch (e) {
      setData(null);
      setError(e?.message || "Could not load the cash flow");
    } finally { setLoading(false); }
  }, [month, statuses, scopeCode]);

  useEffect(() => { load(); }, [load]);

  const refresh = () => { load(); setReload((n) => n + 1); };
  // anything that takes the typed figures off the screen asks first
  const leave = (go) => {
    if (!dirty) { go(); return; }
    setConfirm({
      title: "Discard typed figures?",
      description: "The figures you typed have not been saved.",
      confirmLabel: "Discard",
      variant: "destructive",
      onConfirm: go,
    });
  };

  const weeks = data?.weeks || [];
  const week = weeks.find((w) => w.weekNo === selected);
  const outside = data?.outsideWeeks;
  const outsideCount = (outside?.saleBills?.length || 0) + (outside?.purchaseBills?.length || 0);

  const openBill = (kind, r) => {
    const url = kind === "sale" ? `/finance-management/account/sale/${r.id}` : `/finance-management/account/purchases/bill/${r.id}`;
    router.push(url);
  };

  // booked = bill amount; actual = money received (receipts) / paid (bill payments + advance adjusted)
  const ROWS = [
    { key: "inflow",  actual: "received",  label: "Sale bills",     count: "saleBills" },
    { key: "outflow", actual: "paid",      label: "Purchase bills", count: "purchaseBills" },
    { key: "net",     actual: "actualNet", label: "Net", strong: true },
  ];
  const pctOf = (part, whole) => (Number(whole) > 0 ? Math.round((Number(part) / Number(whole)) * 100) : null);
  const allSales = useMemo(() => weeks.flatMap((w) => w.saleBills || []), [weeks]);
  const allPurchases = useMemo(() => weeks.flatMap((w) => w.purchaseBills || []), [weeks]);
  const customers = useMemo(() => byParty(allSales, "Customer not set"), [allSales]);
  const vendors = useMemo(() => byParty(allPurchases, "Vendor not set"), [allPurchases]);
  const coverage = data && Number(data.totals.outflow) > 0
    ? (Number(data.totals.inflow) / Number(data.totals.outflow)) * 100 : null;

  const ctrl = "h-7 rounded-lg border border-gray-200 bg-white text-xs text-gray-700 shadow-[0_1px_2px_rgba(16,24,40,0.04)]";

  return (
    <div className="min-h-full space-y-3 bg-slate-50/60 p-3 text-sm">
      {/* header + controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-base font-semibold leading-5 text-gray-900">Cash Flow</h1>
          <p className="max-w-[520px] truncate text-[11px] text-gray-500" title={data ? data.scopeLabel : undefined}>
            {data ? `${data.scopeLabel} · ${monthLabel(data.month)} · ${SOURCE_TEXT[data.weeksSource] || "default ranges"}` : "Weekly sale inflow vs purchase outflow"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className={`flex items-center ${ctrl}`}>
            <button type="button" onClick={() => leave(() => setMonth((m) => shiftMonth(m, -1)))} className="h-full rounded-l-lg px-2 hover:bg-gray-50" title="Previous month">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input type="month" value={month} onChange={(e) => { const m = e.target.value; if (m) leave(() => setMonth(m)); }}
              className="h-full border-x border-gray-200 px-2 text-xs outline-none" />
            <button type="button" onClick={() => leave(() => setMonth((m) => shiftMonth(m, 1)))} className="h-full rounded-r-lg px-2 hover:bg-gray-50" title="Next month">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          {month !== thisMonth() && (
            <button type="button" onClick={() => leave(() => setMonth(thisMonth()))} className="text-xs font-medium text-indigo-600 hover:underline">Today</button>
          )}
          <div className={`flex p-0.5 ${ctrl}`}>
            <button type="button" disabled={!projectCode} onClick={() => leave(() => setScope("project"))}
              className={`rounded-md px-2.5 ${scope === "project" ? "bg-indigo-600 text-white shadow-sm" : "text-gray-600 hover:bg-gray-50"} disabled:opacity-40`}>
              {projectCode ? `Project ${projectCode}` : "No project"}
            </button>
            {isAdmin && (
              <button type="button" onClick={() => leave(() => setScope("all"))}
                className={`rounded-md px-2.5 ${scope === "all" ? "bg-indigo-600 text-white shadow-sm" : "text-gray-600 hover:bg-gray-50"}`}>
                All projects
              </button>
            )}
          </div>
          <select value={statuses} onChange={(e) => setStatuses(e.target.value)} className={`px-2 ${ctrl}`}>
            {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          {data?.canEditWeeks && (
            <button type="button" onClick={() => setEditing(true)} className={`inline-flex items-center gap-1.5 px-2.5 hover:bg-gray-50 ${ctrl}`}>
              <CalendarRange className="h-3.5 w-3.5" /> Week ranges
            </button>
          )}
          <button type="button" onClick={refresh} disabled={loading} title="Refresh"
            className={`inline-flex w-8 items-center justify-center hover:bg-gray-50 disabled:opacity-50 ${ctrl}`}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      <StepTabs label="Cash flow views" value={tab} onChange={(t) => leave(() => setTab(t))} tabs={[
        { value: "system", label: "System Generated" },
        { value: "input", label: "Budgeted Cash Flow" },
      ]} />

      {tab === "input" && (
        <CashFlowInput key={`${scopeCode}|${month}`} months={[month, shiftMonth(month, 1)]} projectCode={scopeCode}
          statuses={statuses} reload={reload} onDirty={setDirty} />
      )}

      {tab === "system" && error && !loading && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-700">{error}</div>
      )}
      {tab === "system" && loading && !data && (
        <div className="flex items-center justify-center gap-2 py-16 text-gray-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading cash flow…</div>
      )}

      {tab === "system" && data && (
        <>
          {/* weekly table — every week split into Booked | Got / Paid */}
          <Panel title={`Weekly cash flow: ${monthLabel(data.month)}`}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse text-[12px]">
                <thead className={LEGACY.thead}>
                  <tr>
                    <th rowSpan={2} className={`${TH} w-[130px] text-left`}>Particulars</th>
                    {[...weeks, null].map((w) => (
                      <th key={w ? w.weekNo : "month"} colSpan={2} onClick={() => w && setSelected(w.weekNo)}
                        className={`${TH} whitespace-nowrap text-center ${w ? "cursor-pointer" : ""} ${w && selected === w.weekNo ? PICKED : ""}`}>
                        {w ? <>{w.label} <span className="font-normal">({shortDate(w.start)} – {shortDate(w.end)})</span></> : "Month total"}
                      </th>
                    ))}
                  </tr>
                  <tr>
                    {[...weeks, null].map((w) => ["Booked", "Got / Paid"].map((h) => (
                      <th key={`${w ? w.weekNo : "m"}-${h}`} className={`${TH} whitespace-nowrap text-right`}>{h}</th>
                    )))}
                  </tr>
                </thead>
                <tbody>
                  {ROWS.map((row, at) => (
                    <tr key={row.key} className={row.strong ? SUM : LEGACY.zebra(at)}>
                      <td className={`${TD} whitespace-nowrap font-semibold`}>{row.label}</td>
                      {[...weeks, null].map((w) => {
                        const src = w || data.totals;
                        const booked = Number(src[row.key] || 0);
                        const actual = Number(src[row.actual] || 0);
                        const pct = row.key === "net" ? null : pctOf(actual, booked);
                        const n = w && row.count ? (w[row.count]?.length || 0) : 0;
                        const cell = `${TD} whitespace-nowrap text-right align-top tabular-nums ${!w ? SUM : selected === w.weekNo ? PICKED : ""} ${w ? "cursor-pointer" : ""}`;
                        const click = w ? () => setSelected(w.weekNo) : undefined;
                        return [
                          <td key={`${w ? w.weekNo : "m"}-b`} onClick={click} className={`${cell} ${booked < 0 ? "text-red-700" : ""}`}>
                            {rs(booked)}
                            {n > 0 && <p className="text-[11px] font-normal text-gray-600">{n} bill{n > 1 ? "s" : ""}</p>}
                          </td>,
                          <td key={`${w ? w.weekNo : "m"}-a`} onClick={click} className={`${cell} ${actual < 0 ? "text-red-700" : ""}`}>
                            {rs(actual)}
                            {pct != null && (
                              <p className="text-[11px] font-normal text-gray-600">
                                {pct}%{booked - actual > 0 && <>, {rsShort(booked - actual)} {row.key === "inflow" ? "to get" : "to pay"}</>}
                              </p>
                            )}
                          </td>,
                        ];
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          {/* KPIs */}
          <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
            <FlowKpi label="Sale bills due" value={rs(data.totals.inflow)}
              sub={`Received ${rs(data.totals.received)}${pctOf(data.totals.received, data.totals.inflow) != null ? ` (${pctOf(data.totals.received, data.totals.inflow)}%)` : ""} · ${data.totals.saleBillCount} bill(s)`} />
            <FlowKpi label="Purchase bills" value={rs(data.totals.outflow)}
              sub={`Paid ${rs(data.totals.paid)}${pctOf(data.totals.paid, data.totals.outflow) != null ? ` (${pctOf(data.totals.paid, data.totals.outflow)}%)` : ""} · ${data.totals.purchaseBillCount} bill(s)`} />
            <FlowKpi label="Net for the month" value={rs(data.totals.net)}
              valueClass={Number(data.totals.net) < 0 ? "text-rose-700" : "text-gray-900"}
              sub={`Actual so far ${rs(data.totals.actualNet)} (received − paid)`} />
            <FlowKpi label="Inflow covers outflow"
              value={coverage == null ? "—" : `${Math.round(coverage)}%`}
              sub={coverage == null ? "No purchase bills this month" : coverage >= 100 ? "Sales cover all purchases" : `Short by ${rs(Number(data.totals.outflow) - Number(data.totals.inflow))}`} />
          </div>

          {/* chart + parties */}
          <div className="grid gap-3 xl:grid-cols-3">
            <Panel title="Weekly chart" className="xl:col-span-2" bodyClass="p-3">
              <header className="mb-2 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] text-gray-600">Sale bills by due date above the line, purchase bills by bill date below. Click a week for its bills.</p>
                </div>
                <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-gray-600">
                  <li className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: C_IN }} />Sale bills due</li>
                  <li className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: C_OUT }} />Purchase bills</li>
                  <li className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: C_NET }} />Net</li>
                </ul>
              </header>
              <WeeklyFlowChart weeks={weeks} selected={selected} onSelect={setSelected} />
            </Panel>

            <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
              <Panel title="Top customers to collect from" bodyClass="p-3">
                <PartyBars rows={customers} color={C_IN} limit={3} empty="No sale bills fall due this month" />
              </Panel>
              <Panel title="Top vendors billed" bodyClass="p-3">
                <PartyBars rows={vendors} color={C_OUT} limit={3} empty="No purchase bills this month" />
              </Panel>
            </section>
          </div>

          {outsideCount > 0 && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                {outsideCount} bill(s) of {monthLabel(data.month)} fall between the week ranges and are not counted
                (inflow {rs(outside.inflow)}, outflow {rs(outside.outflow)}):
                {" "}{[...(outside.saleBills || []).map((b) => `${b.billNo} (due ${shortDate(b.dueDate)})`),
                  ...(outside.purchaseBills || []).map((b) => `${b.billNo} (${shortDate(b.billDate)})`)].join(", ")}.
                {data.canEditWeeks && <> Adjust the <button type="button" className="underline" onClick={() => setEditing(true)}>week ranges</button> to cover them.</>}
              </div>
            </div>
          )}

          {/* drill-down of the selected week */}
          {week && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="step-tabs overflow-x-auto" role="tablist">
                  {weeks.map((w) => (
                    <button key={w.weekNo} type="button" onClick={() => setSelected(w.weekNo)}
                      role="tab" aria-selected={selected === w.weekNo} className="step-tab">
                      {w.label}
                    </button>
                  ))}
                </div>
                <p className="text-sm font-semibold text-gray-900">{getfmtDisplaydate(week.start)} – {getfmtDisplaydate(week.end)}</p>
                <div className="ml-auto flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full border border-gray-200 bg-white px-2.5 py-1 text-gray-600">
                    <span className="mr-1 inline-block h-2 w-2 rounded-sm" style={{ background: C_IN }} />In <b className="tabular-nums text-gray-900">{rs(week.inflow)}</b>
                  </span>
                  <span className="rounded-full border border-gray-200 bg-white px-2.5 py-1 text-gray-600">
                    <span className="mr-1 inline-block h-2 w-2 rounded-sm" style={{ background: C_OUT }} />Out <b className="tabular-nums text-gray-900">{rs(week.outflow)}</b>
                  </span>
                  <span className={`rounded-full px-2.5 py-1 font-semibold tabular-nums ${Number(week.net) < 0 ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-gray-900"}`}>
                    Net {rs(week.net)}
                  </span>
                </div>
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <BillTable title="Sale bills falling due" rows={week.saleBills || []} kind="sale" onOpen={openBill} />
                <BillTable title="Purchase bills billed" rows={week.purchaseBills || []} kind="purchase" onOpen={openBill} />
              </div>
            </section>
          )}
        </>
      )}

      {editing && data && (
        <WeeksDialog month={data.month} projectCode={data.projectCode} scopeLabel={data.scopeLabel}
          current={weeks} source={data.weeksSource}
          onClose={() => setEditing(false)} onSaved={() => { setEditing(false); refresh(); }} />
      )}
      <ConfirmDialog state={confirm} onClose={() => setConfirm(null)} />
    </div>
  );
}
