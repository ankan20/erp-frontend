"use client";

/**
 * Month-wise view of the Sale Claim Bill page.
 *   Work Done    = approved Sale Bill-Claim dated in the month (just another name for the sale claim)
 *   Certified    = approved Sale Bill-Certified dated in the month
 *   Uncertified  = Work Done − Certified
 * Each figure is shown for the month alone and as a running total. All sums come from the backend.
 */
import { Fragment, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import { toast } from "sonner";

import { EdoxMark } from "@/components/common/EdoxLoader";
import { ChartSection, EmptyState, KpiCard, SegmentBars } from "@/components/common/dashboard";
import { API_ENDPOINTS } from "@/config/api.config";
import { getfmtDisplaydate } from "@/helper/getfmtDisplayDate";
import { getPageAccess } from "@/helper/getPageAccess";
import { apiRequest } from "@/lib/apiClient";

const BASE = "/project-management/customer-billing";
const LEGEND = [
  { key: "certified", label: "Certified", color: "#0d9488" },
  { key: "uncertified", label: "Uncertified", color: "#e8590c" },
];
const FIGURES = ["saleClaim", "certified", "uncertified"];
const RUNNING = ["cumSaleClaim", "cumCertified", "cumUncertified"];

const money = (v) =>
  Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace("-", "−");
const monthName = (m) =>
  new Date(`${m}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
const share = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

function Amount({ value, strong, first }) {
  const n = Number(value || 0);
  return (
    <td className={`px-3 py-2 text-right tabular-nums whitespace-nowrap ${first ? "border-l border-gray-200" : ""} ${
      n < 0 ? "text-red-600" : n === 0 ? "text-gray-400" : "text-gray-800"} ${strong ? "font-semibold" : ""}`}>
      {money(n)}
    </td>
  );
}

function MonthBills({ bills, canOpenCertified }) {
  if (!bills.length) return <p className="text-gray-500">No approved bills in this month. The running total stays the same.</p>;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {[["saleClaim", "Work Done — sale claim bills", "sale-bill-claim", true],
        ["certified", "Certified bills", "sale-bill-certified", canOpenCertified]].map(([type, title, path, canOpen]) => {
        const rows = bills.filter((b) => b.type === type);
        return (
          <div key={type} className="min-w-0">
            <p className="mb-1 font-semibold text-gray-700">{title} ({rows.length})</p>
            {!rows.length && <p className="text-gray-500">None</p>}
            <ul className="divide-y divide-gray-200">
              {rows.map((b) => {
                const name = [b.billNo, b.erpNo].filter(Boolean).join(" - ");
                return (
                  <li key={b.id} className="flex items-baseline gap-3 py-1">
                    {canOpen
                      ? <Link href={`${BASE}/${path}/${b.id}`} className="min-w-0 truncate text-blue-700 hover:underline" title={name}>{name}</Link>
                      : <span className="min-w-0 truncate" title={name}>{name}</span>}
                    <span className="shrink-0 text-gray-500">{getfmtDisplaydate(b.date)}</span>
                    <span className="ml-auto shrink-0 tabular-nums">{money(b.amount)}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

export default function SaleClaimMonthly({ projectCode }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState("");
  const canOpenCertified = getPageAccess({ pageCode: "sale_certified_bill", pageType: "LIST" }).allowed;

  useEffect(() => {
    if (!projectCode) return undefined;
    let live = true;
    apiRequest({
      url: `${API_ENDPOINTS.PROJECT.SALE_CLAIM_BILL.MONTHLY_SUMMARY}?projectCode=${encodeURIComponent(projectCode)}`,
      method: "GET",
    })
      .then((r) => { if (live) { setData(r.data); setError(""); } })
      .catch((err) => {
        if (!live) return;
        const msg = err?.message || "Failed to load the month-wise summary";
        setError(msg);
        toast.error(msg);
      });
    return () => { live = false; };
  }, [projectCode]);

  if (error) return <EmptyState text={error} />;
  if (!projectCode) return <EmptyState text="Select a project first" />;
  if (!data) return <div className="flex h-[300px] items-center justify-center"><EdoxMark size={32} /></div>;

  const { months, totals, waiting } = data;
  const waitingText = [
    waiting.saleClaim.count && `${waiting.saleClaim.count} claim (₹${money(waiting.saleClaim.amount)})`,
    waiting.certified.count && `${waiting.certified.count} certified (₹${money(waiting.certified.amount)})`,
  ].filter(Boolean).join(" and ");

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiCard label="Work Done till date" value={`₹${money(totals.saleClaim)}`} tone="blue" sub="Approved sale claim bills" />
        <KpiCard label="Certified till date" value={`₹${money(totals.certified)}`} tone="emerald" sub="Approved certified bills" />
        <KpiCard label="Uncertified till date" value={`₹${money(totals.uncertified)}`} tone="amber"
          sub={`Work Done − Certified · ${share(totals.uncertified, totals.saleClaim)}% of work done`} />
      </div>

      <div className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-600">
        <p>
          <b>Work Done</b> = sale claim bills, <b>Certified</b> = certified bills, <b>Uncertified</b> = Work Done − Certified.
          Month is taken from the bill date. Amounts are before GST. Only approved bills are counted.
        </p>
        <p>A minus in “This month” means older claims were certified in that month.</p>
        {waitingText && <p className="mt-1 text-amber-700">Not counted yet (draft, pending or reback): {waitingText}.</p>}
      </div>

      {!months.length ? <EmptyState text="No approved claim or certified bills in this project yet" /> : (
        <>
          <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
            <table className="w-full min-w-[860px] text-xs">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th rowSpan={2} className="px-3 py-2 text-left font-semibold">Month</th>
                  <th colSpan={3} className="border-l border-gray-200 px-3 pt-2 text-center font-semibold">This month (₹)</th>
                  <th colSpan={3} className="border-l border-gray-200 px-3 pt-2 text-center font-semibold">Cumulative till month end (₹)</th>
                </tr>
                <tr>
                  {["This month", "Cumulative"].map((g) => ["Work Done (Sale Claim)", "Certified", "Uncertified"].map((h, i) => (
                    <th key={g + h} className={`px-3 pb-2 pt-1 text-right font-medium ${i ? "" : "border-l border-gray-200"}`}>{h}</th>
                  )))}
                </tr>
              </thead>
              <tbody>
                {months.map((m) => {
                  const on = open === m.month;
                  return (
                    <Fragment key={m.month}>
                      <tr onClick={() => setOpen(on ? "" : m.month)} className={`cursor-pointer border-t border-gray-100 ${on ? "bg-blue-50" : "hover:bg-gray-50"}`}>
                        <td className="whitespace-nowrap px-3 py-2">
                          <button type="button" aria-expanded={on} title="Show the bills of this month"
                            className="inline-flex cursor-pointer items-center gap-1 font-medium text-gray-800">
                            {on ? <ChevronDown size={14} /> : <ChevronRight size={14} />}{monthName(m.month)}
                          </button>
                        </td>
                        {FIGURES.map((k, i) => <Amount key={k} value={m[k]} first={!i} />)}
                        {RUNNING.map((k, i) => <Amount key={k} value={m[k]} first={!i} strong />)}
                      </tr>
                      {on && (
                        <tr className="bg-gray-50">
                          <td colSpan={7} className="px-4 py-3"><MonthBills bills={m.bills} canOpenCertified={canOpenCertified} /></td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          <ChartSection title="Cumulative work done, month by month" hint="Full bar = total work done (sale claim) till that month. Click a month to see its bills in the table.">
            <SegmentBars columns={months.length > 6 ? 2 : 1} legend={LEGEND} selected={open} onSelect={setOpen}
              rows={months.map((m) => ({
                key: m.month,
                label: monthName(m.month),
                total: m.cumSaleClaim,
                right: `₹${money(m.cumSaleClaim)} work done · ${share(m.cumCertified, m.cumSaleClaim)}% certified`,
                segments: [
                  { key: "certified", value: Math.min(m.cumCertified, m.cumSaleClaim) },
                  { key: "uncertified", value: Math.max(m.cumUncertified, 0) },
                ],
              }))} />
          </ChartSection>
        </>
      )}
    </div>
  );
}
