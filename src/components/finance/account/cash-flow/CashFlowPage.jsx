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
  AlertTriangle, ArrowDownLeft, ArrowUpRight, CalendarRange, ChevronLeft, ChevronRight, Gauge, Loader2, Plus, RefreshCw,
  RotateCcw, Scale, Trash2,
} from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import StepTabs from "@/components/common/StepTabs";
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

function BillTable({ title, color, rows, kind, onOpen }) {
  const total = rows.reduce((a, r) => a + Number(r.amount || 0), 0);
  const settled = rows.reduce((a, r) => a + Number((kind === "sale" ? r.received : r.paid) || 0), 0);
  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <div className="flex items-center justify-between border-b border-gray-100 px-3 py-2">
        <p className="inline-flex items-center gap-2 text-sm font-semibold text-gray-800">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: color }} />{title}
          <span className="rounded-full bg-gray-100 px-1.5 text-[10px] font-medium text-gray-600">{rows.length}</span>
        </p>
        <p className="text-right text-sm font-semibold tabular-nums text-gray-900">
          {rs(total)}
          <span className="block text-[10px] font-normal text-gray-500">{kind === "sale" ? "received" : "paid"} {rs(settled)}</span>
        </p>
      </div>
      {!rows.length ? (
        <p className="px-3 py-6 text-center text-xs text-gray-500">No {kind === "sale" ? "sale bills fall due" : "purchase bills"} in this week.</p>
      ) : (
        <div className="max-h-[360px] overflow-auto">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-gray-50 text-left text-[10px] font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-4 py-2">Bill</th>
                <th className="px-4 py-2">{kind === "sale" ? "Customer" : "Vendor"}</th>
                <th className="px-4 py-2">{kind === "sale" ? "Invoice → Due" : "Bill date"}</th>
                <th className="px-4 py-2 text-right">Booked</th>
                <th className="px-4 py-2 text-right">{kind === "sale" ? "Received" : "Paid"}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="cursor-pointer border-t border-gray-100 hover:bg-indigo-50/40" onClick={() => onOpen(kind, r)}>
                  <td className="px-4 py-2">
                    <p className="font-medium text-indigo-700">{r.billNo || `#${r.id}`}</p>
                    <div className="mt-0.5 flex items-center gap-1">
                      <StatusChip s={r.workflowStatus} />
                      <span className="text-[10px] text-gray-400">{r.projectCode}</span>
                    </div>
                  </td>
                  <td className="px-4 py-2 text-gray-700">
                    {r.partyName || "—"}
                    {kind === "purchase" && r.vendorBillNo && <p className="text-[10px] text-gray-400">Vendor bill {r.vendorBillNo}</p>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-2 text-gray-700">
                    {kind === "sale" ? (
                      <>
                        {getfmtDisplaydate(r.invoiceDate)} → <span className="font-medium">{getfmtDisplaydate(r.dueDate)}</span>
                        <p className="text-[10px] text-gray-400">{r.termsDays ? `${r.termsDays} days` : "Due on invoice date"}{r.paymentTerms ? ` · ${r.paymentTerms}` : ""}</p>
                      </>
                    ) : getfmtDisplaydate(r.billDate)}
                  </td>
                  <td className="px-4 py-2 text-right font-medium tabular-nums">{rs(r.amount)}</td>
                  <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums">
                    <p className="font-medium text-gray-900">{rs(kind === "sale" ? r.received : r.paid)}</p>
                    {Number(r.balance) > 0
                      ? <p className="text-[10px] text-gray-400">{rs(r.balance)} {kind === "sale" ? "to get" : "to pay"}</p>
                      : <p className="text-[10px] font-medium text-emerald-700">{kind === "sale" ? "Fully received" : "Fully paid"}</p>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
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
    { key: "inflow",  actual: "received",  actualLabel: "Received", label: "Sale bills",       sub: "booked · received", color: C_IN,  count: "saleBills" },
    { key: "outflow", actual: "paid",      actualLabel: "Paid",     label: "Purchase bills",   sub: "booked · paid", color: C_OUT, count: "purchaseBills" },
    { key: "net",     actual: "actualNet", actualLabel: "Actual",   label: "Net for the week", sub: "booked · received − paid", color: C_NET, strong: true },
  ];
  const pctOf = (part, whole) => (Number(whole) > 0 ? Math.round((Number(part) / Number(whole)) * 100) : null);
  // table colours: Booked = white, Got / Paid = pale blue; selected week = soft indigo wash; Month = grey
  const TINTS = {
    normal:   { head: "#f9fafb", booked: "#ffffff", actual: "#f2f8fd" },
    selected: { head: "#eef0fb", booked: "#f4f5fc", actual: "#e9eef9" },
    month:    { head: "#f1f3f5", booked: "#f6f7f8", actual: "#ebf2f9" },
  };
  const tint = (part, w, strong = false) => {
    const set = !w ? TINTS.month : selected === w.weekNo ? TINTS.selected : TINTS.normal;
    if (strong && part === "booked" && set === TINTS.normal) return "#fafafa";
    return set[part];
  };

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
          <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse text-sm">
                <thead>
                  <tr>
                    <th rowSpan={2} className="w-[150px] border-b border-gray-200 bg-gray-50 px-2 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-gray-500">Week</th>
                    {[...weeks, null].map((w) => {
                      const sel = w && selected === w.weekNo;
                      return (
                        <th key={w ? w.weekNo : "month"} colSpan={2} onClick={() => w && setSelected(w.weekNo)}
                          style={{ background: tint("head", w), boxShadow: sel ? "inset 0 2px 0 #6366f1" : undefined }}
                          className={`border-l-2 border-slate-200 px-2 pt-2 pb-1 text-center transition-colors ${w ? "cursor-pointer hover:brightness-[0.98]" : ""}`}>
                          <p className={`text-sm font-semibold ${sel ? "text-indigo-700" : "text-gray-800"}`}>{w ? w.label : "Month"}</p>
                          <p className="text-[10px] font-normal text-gray-500">{w ? `${shortDate(w.start)} – ${shortDate(w.end)} · ${w.days}d` : monthLabel(data.month)}</p>
                        </th>
                      );
                    })}
                  </tr>
                  <tr className="border-b border-gray-200 text-[10px] font-semibold uppercase tracking-wide">
                    {[...weeks, null].map((w) => [
                      <th key={`${w ? w.weekNo : "m"}-b`} style={{ background: tint("booked", w) }}
                        className="border-l-2 border-slate-200 px-2 pb-1.5 pt-1 text-right text-gray-500">Booked</th>,
                      <th key={`${w ? w.weekNo : "m"}-a`} style={{ background: tint("actual", w) }}
                        className="px-2 pb-1.5 pt-1 text-right text-sky-800">Got / Paid</th>,
                    ])}
                  </tr>
                </thead>
                <tbody>
                  {ROWS.map((row) => (
                    <tr key={row.key} className={`border-b border-gray-100 last:border-0 ${row.strong ? "font-semibold" : ""}`}>
                      <td className={`px-2 py-2 ${row.strong ? "bg-gray-50" : "bg-white"}`}>
                        <p className={`inline-flex items-center gap-2 whitespace-nowrap text-sm ${row.strong ? "font-semibold text-gray-900" : "text-gray-700"}`}>
                          <span className={`h-2.5 w-2.5 ${row.key === "net" ? "rounded-full" : "rounded-sm"}`} style={{ background: row.color }} />
                          {row.label}
                        </p>
                        <p className="whitespace-nowrap pl-[18px] text-[10px] font-normal text-gray-400">{row.sub}</p>
                      </td>
                      {[...weeks, null].map((w) => {
                        const src = w || data.totals;
                        const booked = Number(src[row.key] || 0);
                        const actual = Number(src[row.actual] || 0);
                        const click = w ? () => setSelected(w.weekNo) : undefined;
                        const pct = row.key === "net" ? null : pctOf(actual, booked);
                        const n = w && row.count ? (w[row.count]?.length || 0) : null;
                        const emptyCell = booked === 0 && actual === 0 && row.key !== "net";
                        return [
                          <td key={`${w ? w.weekNo : "m"}-b`} onClick={click} style={{ background: tint("booked", w, row.strong) }}
                            className={`whitespace-nowrap border-l-2 border-slate-200 px-2 py-2 text-right tabular-nums ${w ? "cursor-pointer" : ""} ${!w ? "font-semibold" : ""} ${booked < 0 ? "text-rose-700" : "text-gray-900"}`}>
                            {emptyCell ? <span className="text-gray-300">—</span> : rs(booked)}
                            {n > 0 && <p className="text-[10px] font-normal text-gray-400">{n} bill{n > 1 ? "s" : ""}</p>}
                          </td>,
                          <td key={`${w ? w.weekNo : "m"}-a`} onClick={click} style={{ background: tint("actual", w, row.strong) }}
                            className={`whitespace-nowrap px-2 py-2 text-right tabular-nums ${w ? "cursor-pointer" : ""} ${!w ? "font-semibold" : ""} ${actual < 0 ? "text-rose-700" : "text-gray-900"}`}>
                            {emptyCell ? <span className="text-gray-300">—</span> : rs(actual)}
                            {pct != null && (
                              <div className="mt-1 flex items-center justify-end gap-1.5">
                                <div className="h-1 w-10 overflow-hidden rounded-full bg-white/80 ring-1 ring-sky-100">
                                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: row.color }} />
                                </div>
                                <span className="text-[10px] font-normal text-gray-500">{pct}%</span>
                              </div>
                            )}
                            {pct != null && booked - actual > 0 && (
                              <p className="text-[10px] font-normal text-gray-500">{rsShort(booked - actual)} {row.key === "inflow" ? "to get" : "to pay"}</p>
                            )}
                          </td>,
                        ];
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* KPIs */}
          <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
            <FlowKpi compact icon={ArrowDownLeft} accent={C_IN} label="Sale bills due" value={rs(data.totals.inflow)}
              sub={`Received ${rs(data.totals.received)}${pctOf(data.totals.received, data.totals.inflow) != null ? ` (${pctOf(data.totals.received, data.totals.inflow)}%)` : ""} · ${data.totals.saleBillCount} bill(s)`} />
            <FlowKpi compact icon={ArrowUpRight} accent={C_OUT} label="Purchase bills" value={rs(data.totals.outflow)}
              sub={`Paid ${rs(data.totals.paid)}${pctOf(data.totals.paid, data.totals.outflow) != null ? ` (${pctOf(data.totals.paid, data.totals.outflow)}%)` : ""} · ${data.totals.purchaseBillCount} bill(s)`} />
            <FlowKpi compact icon={Scale} accent={C_NET} label="Net for the month" value={rs(data.totals.net)}
              valueClass={Number(data.totals.net) < 0 ? "text-rose-700" : "text-gray-900"}
              sub={`Actual so far ${rs(data.totals.actualNet)} (received − paid)`} />
            <FlowKpi compact icon={Gauge} accent="#6366f1" label="Inflow covers outflow"
              value={coverage == null ? "—" : `${Math.round(coverage)}%`}
              meter={coverage == null ? null : coverage}
              sub={coverage == null ? "No purchase bills this month" : coverage >= 100 ? "Sales cover all purchases" : `Short by ${rs(Number(data.totals.outflow) - Number(data.totals.inflow))}`} />
          </div>

          {/* chart + parties */}
          <div className="grid gap-3 xl:grid-cols-3">
            <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] xl:col-span-2">
              <header className="mb-2 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-gray-800">Weekly cash flow</h2>
                  <p className="text-[11px] text-gray-500">Sale bills by due date above the line, purchase bills by bill date below. Click a week for its bills.</p>
                </div>
                <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-gray-600">
                  <li className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: C_IN }} />Sale bills due</li>
                  <li className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: C_OUT }} />Purchase bills</li>
                  <li className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: C_NET }} />Net</li>
                </ul>
              </header>
              <WeeklyFlowChart weeks={weeks} selected={selected} onSelect={setSelected} />
            </section>

            <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
              <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                <h2 className="mb-3 text-sm font-semibold text-gray-800">Top customers to collect from</h2>
                <PartyBars rows={customers} color={C_IN} limit={3} empty="No sale bills fall due this month" />
              </div>
              <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
                <h2 className="mb-3 text-sm font-semibold text-gray-800">Top vendors billed</h2>
                <PartyBars rows={vendors} color={C_OUT} limit={3} empty="No purchase bills this month" />
              </div>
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
                <BillTable title="Sale bills falling due" color={C_IN} rows={week.saleBills || []} kind="sale" onOpen={openBill} />
                <BillTable title="Purchase bills billed" color={C_OUT} rows={week.purchaseBills || []} kind="purchase" onOpen={openBill} />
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
