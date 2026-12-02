"use client";

/**
 * Cash Flow — Finance › Accounts › Cash Flow
 *
 * One month split into W1…W5 (editable date ranges). For each week:
 *   opening     available money brought forward (bank + cash balance before W1, then rolled)
 *   + inflow    sale bills falling due in the week (invoice date + payment-terms days)
 *   − outflow   purchase bills billed in the week (bill / processing date)
 *   = closing   available money at the end of the week
 *
 * Scope: the selected project, or All projects (admins only).
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertTriangle, CalendarRange, ChevronDown, ChevronLeft, ChevronRight, Loader2, Plus, RefreshCw, RotateCcw, Trash2,
} from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { getLocalStorage } from "@/lib/localStorage";
import { formatAmount } from "@/helper/numberFormatter";
import { getfmtDisplaydate } from "@/helper/getfmtDisplayDate";

const EP = API_ENDPOINTS.FINANCE.CASH_FLOW;
const rs = (n) => `${Number(n) < 0 ? "−" : ""}₹${formatAmount(Math.abs(Number(n || 0)))}`;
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

function SummaryCard({ label, value, hint, tone }) {
  const toneCls = {
    in:  "text-emerald-700",
    out: "text-rose-700",
    neg: "text-rose-700",
  }[tone] || "text-gray-900";
  return (
    <div className="rounded-lg border bg-white px-4 py-3">
      <p className="text-[11px] font-medium uppercase tracking-wide text-gray-500">{label}</p>
      <p className={`mt-1 text-lg font-semibold tabular-nums ${toneCls}`}>{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-gray-500">{hint}</p>}
    </div>
  );
}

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

function BillTable({ title, tone, rows, kind, onOpen }) {
  const total = rows.reduce((a, r) => a + Number(r.amount || 0), 0);
  return (
    <div className="rounded-lg border bg-white">
      <div className="flex items-center justify-between border-b px-3 py-2">
        <p className="text-sm font-semibold text-gray-800">{title}</p>
        <p className={`text-sm font-semibold tabular-nums ${tone === "in" ? "text-emerald-700" : "text-rose-700"}`}>
          {rows.length} · {rs(total)}
        </p>
      </div>
      {!rows.length ? (
        <p className="px-3 py-6 text-center text-xs text-gray-500">No {kind === "sale" ? "sale bills fall due" : "purchase bills"} in this week.</p>
      ) : (
        <div className="max-h-[360px] overflow-auto">
          <table className="w-full text-xs">
            <thead className="sticky top-0 bg-gray-50 text-left text-[11px] uppercase text-gray-500">
              <tr>
                <th className="px-3 py-1.5">Bill</th>
                <th className="px-3 py-1.5">{kind === "sale" ? "Customer" : "Vendor"}</th>
                <th className="px-3 py-1.5">{kind === "sale" ? "Invoice → Due" : "Bill date"}</th>
                <th className="px-3 py-1.5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="cursor-pointer border-t hover:bg-indigo-50/40" onClick={() => onOpen(kind, r)}>
                  <td className="px-3 py-1.5">
                    <p className="font-medium text-indigo-700">{r.billNo || `#${r.id}`}</p>
                    <div className="mt-0.5 flex items-center gap-1">
                      <StatusChip s={r.workflowStatus} />
                      <span className="text-[10px] text-gray-400">{r.projectCode}</span>
                    </div>
                  </td>
                  <td className="px-3 py-1.5 text-gray-700">
                    {r.partyName || "—"}
                    {kind === "purchase" && r.vendorBillNo && <p className="text-[10px] text-gray-400">Vendor bill {r.vendorBillNo}</p>}
                  </td>
                  <td className="whitespace-nowrap px-3 py-1.5 text-gray-700">
                    {kind === "sale" ? (
                      <>
                        {getfmtDisplaydate(r.invoiceDate)} → <span className="font-medium">{getfmtDisplaydate(r.dueDate)}</span>
                        <p className="text-[10px] text-gray-400">{r.termsDays ? `${r.termsDays} days` : "Due on invoice date"}{r.paymentTerms ? ` · ${r.paymentTerms}` : ""}</p>
                      </>
                    ) : getfmtDisplaydate(r.billDate)}
                  </td>
                  <td className="px-3 py-1.5 text-right font-medium tabular-nums">{rs(r.amount)}</td>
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
  const [showAccounts, setShowAccounts] = useState(false);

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

  const weeks = data?.weeks || [];
  const week = weeks.find((w) => w.weekNo === selected);
  const firstNegative = weeks.find((w) => Number(w.closingBalance) < 0);
  const outside = data?.outsideWeeks;
  const outsideCount = (outside?.saleBills?.length || 0) + (outside?.purchaseBills?.length || 0);

  const openBill = (kind, r) => {
    const url = kind === "sale" ? `/finance-management/account/sale/${r.id}` : `/finance-management/account/purchases/bill/${r.id}`;
    router.push(url);
  };

  const ROWS = [
    { key: "openingBalance", label: "Opening (available)", sub: "brought forward", cls: "text-gray-700" },
    { key: "inflow",  label: "+ Sale bills due",   sub: "money to receive", cls: "text-emerald-700", count: "saleBills" },
    { key: "outflow", label: "− Purchase bills",   sub: "billed in the week", cls: "text-rose-700", count: "purchaseBills" },
    { key: "net",     label: "Net for the week",   sub: "inflow − outflow", cls: "" },
    { key: "closingBalance", label: "Available money", sub: "closing balance", cls: "font-semibold", strong: true },
  ];
  const totalFor = (key) => {
    if (!data) return null;
    if (key === "openingBalance") return data.openingBalance;
    if (key === "inflow") return data.totals.inflow;
    if (key === "outflow") return data.totals.outflow;
    if (key === "net") return data.totals.net;
    return data.totals.closingBalance;
  };

  return (
    <div className="space-y-4 p-4 text-sm">
      {/* toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-md border bg-white">
          <button type="button" onClick={() => setMonth((m) => shiftMonth(m, -1))} className="p-1.5 hover:bg-gray-50" title="Previous month">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)}
            className="h-8 border-x px-2 text-sm outline-none" />
          <button type="button" onClick={() => setMonth((m) => shiftMonth(m, 1))} className="p-1.5 hover:bg-gray-50" title="Next month">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        {month !== thisMonth() && (
          <button type="button" onClick={() => setMonth(thisMonth())} className="text-xs text-indigo-600 hover:underline">This month</button>
        )}

        <div className="flex rounded-md border bg-white p-0.5">
          <button type="button" disabled={!projectCode} onClick={() => setScope("project")}
            className={`rounded px-2.5 py-1 text-xs ${scope === "project" ? "bg-indigo-600 text-white" : "text-gray-600 hover:bg-gray-50"} disabled:opacity-40`}>
            {projectCode ? `Project ${projectCode}` : "No project selected"}
          </button>
          {isAdmin && (
            <button type="button" onClick={() => setScope("all")}
              className={`rounded px-2.5 py-1 text-xs ${scope === "all" ? "bg-indigo-600 text-white" : "text-gray-600 hover:bg-gray-50"}`}>
              All projects
            </button>
          )}
        </div>

        <select value={statuses} onChange={(e) => setStatuses(e.target.value)} className="h-8 rounded-md border bg-white px-2 text-xs">
          {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>

        <div className="ml-auto flex items-center gap-2">
          {data?.canEditWeeks && (
            <button type="button" onClick={() => setEditing(true)}
              className="inline-flex items-center gap-1 rounded-md border bg-white px-2.5 py-1.5 text-xs hover:bg-gray-50">
              <CalendarRange className="h-3.5 w-3.5" /> Edit week ranges
            </button>
          )}
          <button type="button" onClick={load} disabled={loading}
            className="inline-flex items-center gap-1 rounded-md border bg-white px-2.5 py-1.5 text-xs hover:bg-gray-50 disabled:opacity-50">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </button>
        </div>
      </div>

      {error && !loading && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-rose-700">{error}</div>
      )}
      {loading && !data && (
        <div className="flex items-center justify-center gap-2 py-16 text-gray-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading cash flow…</div>
      )}

      {data && (
        <>
          {/* summary */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <SummaryCard label={`Opening · ${getfmtDisplaydate(data.openingDate)}`} value={rs(data.openingBalance)}
              hint="Bank + cash balance" tone={Number(data.openingBalance) < 0 ? "neg" : ""} />
            <SummaryCard label="Expected inflow" value={rs(data.totals.inflow)} hint={`${data.totals.saleBillCount} sale bill(s) due`} tone="in" />
            <SummaryCard label="Outflow" value={rs(data.totals.outflow)} hint={`${data.totals.purchaseBillCount} purchase bill(s)`} tone="out" />
            <SummaryCard label={`Available at end of W${weeks.length || ""}`} value={rs(data.totals.closingBalance)}
              hint={`Net ${rs(data.totals.net)}`} tone={Number(data.totals.closingBalance) < 0 ? "neg" : ""} />
          </div>

          {firstNegative && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              Available money goes negative in {firstNegative.label} ({shortDate(firstNegative.start)} – {shortDate(firstNegative.end)}):
              {" "}{rs(firstNegative.closingBalance)}. Plan funds or move payments before then.
            </div>
          )}

          {/* weekly grid */}
          <div className="overflow-x-auto rounded-lg border bg-white">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b bg-gray-50">
                  <th className="w-[200px] px-3 py-2 text-left text-xs font-medium text-gray-500">
                    {data.scopeLabel} · {monthLabel(data.month)}
                    <p className="font-normal text-[10px] text-gray-400">Using {SOURCE_TEXT[data.weeksSource] || "default ranges"}</p>
                  </th>
                  {weeks.map((w) => (
                    <th key={w.weekNo} onClick={() => setSelected(w.weekNo)}
                      className={`cursor-pointer px-3 py-2 text-right ${selected === w.weekNo ? "bg-indigo-50" : "hover:bg-gray-100"}`}>
                      <p className={`text-sm font-semibold ${selected === w.weekNo ? "text-indigo-700" : "text-gray-800"}`}>{w.label}</p>
                      <p className="text-[10px] font-normal text-gray-500">{shortDate(w.start)} – {shortDate(w.end)} · {w.days}d</p>
                    </th>
                  ))}
                  <th className="bg-gray-100 px-3 py-2 text-right text-sm font-semibold text-gray-800">Month</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map((row) => (
                  <tr key={row.key} className={`border-b last:border-0 ${row.strong ? "bg-gray-50/60" : ""}`}>
                    <td className="px-3 py-2">
                      <p className={`text-sm ${row.strong ? "font-semibold text-gray-900" : "text-gray-700"}`}>{row.label}</p>
                      <p className="text-[10px] text-gray-400">{row.sub}</p>
                    </td>
                    {weeks.map((w) => {
                      const v = Number(w[row.key] || 0);
                      const tone = row.key === "net" || row.key === "closingBalance" || row.key === "openingBalance"
                        ? (v < 0 ? "text-rose-700" : row.key === "net" && v > 0 ? "text-emerald-700" : "text-gray-900")
                        : row.cls;
                      return (
                        <td key={w.weekNo} onClick={() => setSelected(w.weekNo)}
                          className={`cursor-pointer px-3 py-2 text-right tabular-nums ${selected === w.weekNo ? "bg-indigo-50/60" : ""} ${row.strong ? "font-semibold" : ""} ${tone}`}>
                          {v === 0 && (row.key === "inflow" || row.key === "outflow") ? <span className="text-gray-300">—</span> : rs(v)}
                          {row.count && w[row.count]?.length > 0 && (
                            <p className="text-[10px] font-normal text-gray-400">{w[row.count].length} bill{w[row.count].length > 1 ? "s" : ""}</p>
                          )}
                        </td>
                      );
                    })}
                    <td className={`bg-gray-50 px-3 py-2 text-right tabular-nums ${row.strong ? "font-semibold" : ""} ${Number(totalFor(row.key)) < 0 ? "text-rose-700" : row.key === "inflow" ? "text-emerald-700" : row.key === "outflow" ? "text-rose-700" : "text-gray-900"}`}>
                      {rs(totalFor(row.key))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* opening accounts */}
          <div className="rounded-lg border bg-white">
            <button type="button" onClick={() => setShowAccounts((s) => !s)}
              className="flex w-full items-center justify-between px-3 py-2 text-left">
              <span className="text-xs font-medium text-gray-700">
                Opening balance by account · {data.openingAccounts?.length || 0} account(s) as of {getfmtDisplaydate(data.openingDate)}
              </span>
              <ChevronDown className={`h-4 w-4 text-gray-400 transition ${showAccounts ? "rotate-180" : ""}`} />
            </button>
            {showAccounts && (
              <div className="border-t px-3 py-2">
                {!data.openingAccounts?.length ? (
                  <p className="text-xs text-gray-500">No bank / cash postings up to this date.</p>
                ) : (
                  <table className="w-full text-xs">
                    <tbody>
                      {data.openingAccounts.map((a) => (
                        <tr key={a.bankCashId} className="border-b last:border-0">
                          <td className="py-1">
                            <span className={`mr-1.5 rounded px-1 text-[10px] ${a.type === "CASH" ? "bg-amber-100 text-amber-800" : "bg-sky-100 text-sky-800"}`}>
                              {a.type === "CASH" ? "Cash" : "Bank"}
                            </span>
                            {a.name} {a.code && <span className="text-gray-400">({a.code})</span>}
                          </td>
                          <td className={`py-1 text-right tabular-nums ${Number(a.balance) < 0 ? "text-rose-700" : ""}`}>{rs(a.balance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </div>

          {outsideCount > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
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
            <div className="space-y-2">
              <div className="flex flex-wrap items-baseline gap-x-3">
                <p className="text-sm font-semibold text-gray-900">
                  {week.label} · {getfmtDisplaydate(week.start)} – {getfmtDisplaydate(week.end)}
                </p>
                <p className="text-xs text-gray-500">
                  Opening {rs(week.openingBalance)} + {rs(week.inflow)} − {rs(week.outflow)} =
                  <span className={`ml-1 font-semibold ${Number(week.closingBalance) < 0 ? "text-rose-700" : "text-gray-900"}`}>{rs(week.closingBalance)}</span>
                </p>
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <BillTable title="Sale bills falling due (inflow)" tone="in" rows={week.saleBills || []} kind="sale" onOpen={openBill} />
                <BillTable title="Purchase bills billed (outflow)" tone="out" rows={week.purchaseBills || []} kind="purchase" onOpen={openBill} />
              </div>
            </div>
          )}
        </>
      )}

      {editing && data && (
        <WeeksDialog month={data.month} projectCode={data.projectCode} scopeLabel={data.scopeLabel}
          current={weeks} source={data.weeksSource}
          onClose={() => setEditing(false)} onSaved={() => { setEditing(false); load(); }} />
      )}
    </div>
  );
}
