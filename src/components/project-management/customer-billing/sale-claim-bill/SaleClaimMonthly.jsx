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
import { ChartSection, EmptyState, SegmentBars } from "@/components/common/dashboard";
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
// same look as the ERP list tables (components/common/DataTable)
const TH = "border border-[#2e5a72] px-2 py-1 font-semibold whitespace-nowrap";
const TD = "border border-[#e6e4e4] px-2 py-1";
// heading colours, so the two sets of figures are easy to tell apart
const GROUPS = [
  { key: "month", title: "This month (₹)", bg: "bg-[#2f6f9f]" },
  { key: "running", title: "Cumulative till month end (₹)", bg: "bg-[#0f766e]" },
];
const RUNNING = ["cumSaleClaim", "cumCertified", "cumUncertified"];

const money = (v) =>
  Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace("-", "−");
const monthName = (m) =>
  new Date(`${m}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
const share = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

function Amount({ value, strong }) {
  const n = Number(value || 0);
  return (
    <td className={`${TD} text-right tabular-nums whitespace-nowrap ${n < 0 ? "text-red-600" : ""} ${strong ? "font-semibold" : ""}`}>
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
                    <span className="ml-auto shrink-0 tabular-nums">
                      {b.again > 0 && <span className="mr-2 text-gray-500">held work claimed again: {money(b.again)}, not counted twice</span>}
                      {money(b.amount)}
                    </span>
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
      <dl className="flex flex-wrap gap-x-10 gap-y-2 border-b border-gray-300 pb-2">
        {[["Work Done", totals.saleClaim], ["Certified", totals.certified], ["Uncertified", totals.uncertified]].map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-gray-500">{label} till date</dt>
            <dd className="text-lg font-semibold tabular-nums text-gray-900">₹{money(value)}</dd>
          </div>
        ))}
      </dl>

      <div className="text-xs text-gray-500">
        <p>
          Uncertified = Work Done − Certified. Approved bills only, by bill date, before GST.
          A minus means older claims were certified in that month.
        </p>
        {waitingText && <p className="text-amber-700">Not counted yet (draft, pending or reback): {waitingText}.</p>}
      </div>

      {!months.length ? <EmptyState text="No approved claim or certified bills in this project yet" /> : (
        <>
          <div className="overflow-x-auto border border-[#9e9e9e]">
            <table className="w-full min-w-[860px] border-collapse text-sm">
              <thead className="bg-[#144664] text-white">
                <tr>
                  <th rowSpan={2} className={`${TH} text-left`}>Month</th>
                  {GROUPS.map((g) => <th key={g.key} colSpan={3} className={`${TH} ${g.bg} text-center`}>{g.title}</th>)}
                </tr>
                <tr>
                  {GROUPS.map((g) => ["Work Done (Sale Claim)", "Certified", "Uncertified"].map((h) => (
                    <th key={g.key + h} className={`${TH} ${g.bg} text-right`}>{h}</th>
                  )))}
                </tr>
              </thead>
              <tbody>
                {months.map((m, i) => {
                  const on = open === m.month;
                  return (
                    <Fragment key={m.month}>
                      <tr onClick={() => setOpen(on ? "" : m.month)} className={`cursor-pointer ${on ? "bg-[#dbeafe]" : i % 2 ? "bg-white hover:bg-[#e6e6e6]" : "bg-[#f2f2f2] hover:bg-[#e6e6e6]"}`}>
                        <td className={`${TD} whitespace-nowrap`}>
                          <button type="button" aria-expanded={on} title="Show the bills of this month"
                            className="inline-flex cursor-pointer items-center gap-1 text-blue-600">
                            {on ? <ChevronDown size={14} /> : <ChevronRight size={14} />}{monthName(m.month)}
                          </button>
                        </td>
                        {FIGURES.map((k) => <Amount key={k} value={m[k]} />)}
                        {RUNNING.map((k) => <Amount key={k} value={m[k]} strong />)}
                      </tr>
                      {on && (
                        <tr className="bg-white">
                          <td colSpan={7} className={`${TD} text-xs`}><MonthBills bills={m.bills} canOpenCertified={canOpenCertified} /></td>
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
