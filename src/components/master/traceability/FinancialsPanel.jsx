"use client";

import { Info } from "lucide-react";
import { fmtAmt, fmtDate, formatWorkflowStatus, statusClass } from "./wbUtils";

/**
 * Money ladder: each step of a chain as a bar on one scale, with the amount that
 * has not moved on to the next step written in the gap. Reads top to bottom in
 * the order the work happens, so the first big gap is where money is stuck.
 */
function Ladder({ title, steps, side }) {
  const shown = steps.filter((s) => s.value !== undefined && s.value !== null);
  const max = Math.max(1, ...shown.map((s) => Number(s.value) || 0));
  return (
    <section aria-label={title} className="rounded-md border border-[#c9d8e6] bg-white">
      <header className="flex items-baseline justify-between gap-3 border-b border-[#dde7f0] px-3 py-1.5">
        <h3 className="text-[12.5px] font-semibold text-[#1c3a5e]">{title}</h3>
        {side && <span className="text-[11px] text-gray-500">{side}</span>}
      </header>
      <ol className="space-y-1 px-3 py-2">
        {shown.map((s, i) => {
          const v = Number(s.value) || 0;
          // the gap is measured against the previous main step, not a sub-line
          const before = shown.slice(0, i).filter((p) => !p.sub).pop();
          const gap = before && !s.sub ? (Number(before.value) || 0) - v : 0;
          const tone = { good: "bg-[#2f7d4f]", minus: "bg-[#9b3b3b]", muted: "bg-[#9fb3c8]" }[s.tone] || "bg-[#3b6ea5]";
          return (
            <li key={s.label} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-0.5 text-[12px] sm:grid-cols-[minmax(7.5rem,10rem)_1fr_auto]">
              <span className={`truncate ${s.sub ? "pl-3 text-gray-500" : "text-gray-700"}`} title={s.help || s.label}>{s.label}</span>
              <span className="relative order-last col-span-2 h-2 rounded-sm bg-[#eef3f8] sm:order-none sm:col-span-1 sm:h-3">
                <span className={`absolute inset-y-0 left-0 rounded-sm ${tone}`} style={{ width: `${Math.min(100, (v / max) * 100)}%` }} />
              </span>
              <span className="whitespace-nowrap text-right tabular-nums sm:min-w-[8.5rem]">
                <span className={s.sub ? "text-gray-600" : "font-semibold text-gray-900"}>₹ {fmtAmt(v)}</span>
                {gap > 0.01 && (
                  <span className="ml-1.5 text-[10.5px] text-[#a1620e]" title={`Not yet ${s.label.toLowerCase()}`}>−{fmtAmt(gap)}</span>
                )}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

const Doc = ({ no, status, onClick }) => (
  <span className="inline-flex items-center gap-1.5">
    <button type="button" onClick={onClick} className="font-semibold text-[#144664] hover:underline">
      {no}
    </button>
    <span className={`rounded border px-1 text-[9.5px] font-semibold ${statusClass(status)}`}>{formatWorkflowStatus(status)}</span>
  </span>
);

export default function FinancialsPanel({ fin, salesFin, onDoc }) {
  const { brrs = [], purchaseBills = [], totals = {} } = fin || {};
  const { ogSaleOrders = [], totals: sTotals = {} } = salesFin || {};
  const th = "whitespace-nowrap px-2 py-1.5 font-semibold";
  const td = "whitespace-nowrap px-2 py-1";

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded-md border border-blue-100 bg-blue-50 px-3 py-2 text-[11.5px] text-blue-900">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Exact document amounts from this flow. Rejected and cancelled documents are left out. Bills and payments are
          recorded per cost centre, so they are not split by item; use <b>Track item</b> on an indent line for an
          estimated item share. The small figure after an amount is what has not reached that step yet.
        </span>
      </div>

      {/* ── Sales lifecycle financials (OG Sale Order → Sales Invoice → Sale Receipt) ── */}
      {ogSaleOrders.length > 0 && (
        <div className="space-y-1">
          <Ladder
            title="Sales: order to cash"
            side={sTotals.outstanding > 0 ? `Receivable ₹ ${fmtAmt(sTotals.outstanding)}` : "Nothing receivable"}
            steps={[
              { label: "Order value", value: sTotals.orderAmount, tone: "muted", help: "OG Sale Orders, amendments included" },
              { label: "Claimed", value: sTotals.claimed, help: "Claim bills raised to the client" },
              { label: "Certified", value: sTotals.certified, help: "Certified by the client" },
              { label: "Held (uncertified)", value: sTotals.uncertifiedHeld, sub: true, tone: "minus", help: "Claim less certified, on the uncertified statement" },
              { label: "Invoiced", value: sTotals.invoiced, help: "Sales invoices (accounting)" },
              { label: "Credit notes", value: sTotals.creditNotes, sub: true, tone: "minus", help: "Reduce what the client owes" },
              { label: "Received", value: sTotals.received, tone: "good", help: "Receipt billing against the invoices" },
            ].filter((s, i) => i < 3 || Number(s.value) > 0 || ["Invoiced", "Received"].includes(s.label))}
          />
          <div className="text-[12.5px] font-semibold text-gray-800">By sale order</div>
          <div className="overflow-x-auto rounded-md border border-[#9e9e9e]">
            <table className="w-full min-w-[1100px] border-collapse text-[12px]">
              <thead className="bg-[#b45309] text-white">
                <tr>
                  <th className={`${th} text-left`}>OG Sale Order</th>
                  <th className={`${th} text-left`}>Date</th>
                  <th className={`${th} text-right`}>Order Amount</th>
                  <th className={`${th} text-right`}>Claimed</th>
                  <th className={`${th} text-right`}>Certified</th>
                  <th className={`${th} text-right`}>Held</th>
                  <th className={`${th} text-right`}>Invoiced</th>
                  <th className={`${th} text-right`}>Credit Notes</th>
                  <th className={`${th} text-right`}>Received</th>
                  <th className={`${th} text-right`}>In Process</th>
                  <th className={`${th} text-right`}>Outstanding</th>
                </tr>
              </thead>
              <tbody>
                {ogSaleOrders.map((o, i) => (
                  <tr key={o.ogSaleOrderId} className={i % 2 ? "bg-white" : "bg-[#f7f7f7]"}>
                    <td className={td}><Doc no={o.erpDocNo} status={o.status} onClick={() => onDoc(`OG_SALE_ORDER:${o.ogSaleOrderId}`)} /></td>
                    <td className={td}>{fmtDate(o.date)}</td>
                    <td className={`${td} text-right tabular-nums`}>{fmtAmt(o.orderAmount)}</td>
                    <td className={`${td} text-right tabular-nums ${o.claimed > o.orderAmount + 0.01 && o.orderAmount > 0 ? "bg-red-50 font-semibold text-red-700" : ""}`}>{fmtAmt(o.claimed)}</td>
                    <td className={`${td} text-right tabular-nums`}>{fmtAmt(o.certified)}</td>
                    <td className={`${td} text-right tabular-nums ${o.uncertifiedHeld > 0 ? "text-[#9b3b3b]" : ""}`}>{fmtAmt(o.uncertifiedHeld)}</td>
                    <td className={`${td} text-right tabular-nums`}>{fmtAmt(o.invoiced)}</td>
                    <td className={`${td} text-right tabular-nums`}>{fmtAmt(o.creditNotes)}</td>
                    <td className={`${td} text-right tabular-nums text-green-700`}>{fmtAmt(o.received)}</td>
                    <td className={`${td} text-right tabular-nums`}>{fmtAmt(o.inProcess)}</td>
                    <td className={`${td} text-right tabular-nums ${o.outstanding > 0 ? "bg-amber-50 font-semibold text-amber-800" : ""}`}>
                      {o.outstanding === null ? "no approved invoice" : fmtAmt(o.outstanding)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!brrs.length && !purchaseBills.length && !ogSaleOrders.length ? (
        <div className="py-8 text-center text-[12px] text-gray-500">No billing, accounts or sales documents in this flow (or none you can access).</div>
      ) : (!brrs.length && !purchaseBills.length) ? null : (
        <>
          <Ladder
            title="Procurement: bill to payment"
            side={totals.netPayable > 0 ? `Payable ₹ ${fmtAmt(totals.netPayable)}` : "Nothing payable"}
            steps={[
              { label: "Bills received", value: totals.billReceived, tone: "muted", help: "Bill receive registers (BRR)" },
              { label: "Reconciled", value: totals.reconciled, help: "BRB billing, not rejected" },
              { label: "Booked", value: totals.booked, help: "Purchase bills (accounts)" },
              { label: "Debit notes", value: totals.debitNotes, sub: true, tone: "minus", help: "Reduce what is owed to the vendor" },
              { label: "Paid", value: totals.paid, tone: "good", help: "Approved bill payments" },
              { label: "In process", value: totals.inProcess, sub: true, tone: "muted", help: "Payments awaiting approval" },
              { label: "Advance unadjusted", value: totals.advanceUnadjusted, sub: true, tone: "minus", help: "Paid through a payment request, not yet set off against a bill" },
            ].filter((s) => !s.sub || Number(s.value) > 0)}
          />

          {brrs.length > 0 && (
            <div className="space-y-1">
              <div className="text-[12.5px] font-semibold text-gray-800">Bill receive registers</div>
              <div className="overflow-x-auto rounded-md border border-[#9e9e9e]">
                <table className="w-full min-w-[1120px] border-collapse text-[12px]">
                  <thead className="bg-[#144664] text-white">
                    <tr>
                      <th className={`${th} text-left`}>BRR</th>
                      <th className={`${th} text-left`}>Date</th>
                      <th className={`${th} text-left`}>Type</th>
                      <th className={`${th} text-left`}>Party Bill</th>
                      <th className={`${th} text-right`}>Bill Received</th>
                      <th className={`${th} text-right`}>Reconciled (BRB)</th>
                      <th className={`${th} text-right`}>Not Reconciled</th>
                      <th className={`${th} text-right`}>Booked (PB)</th>
                      <th className={`${th} text-right`}>PBs</th>
                      <th className={`${th} text-right`}>Debit Notes</th>
                      <th className={`${th} text-right`}>Advance Paid</th>
                      <th className={`${th} text-right`}>Unadjusted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {brrs.map((b, i) => (
                      <tr key={b.brrId} className={i % 2 ? "bg-white" : "bg-[#f7f7f7]"}>
                        <td className={td}><Doc no={b.brrNo} status={b.status} onClick={() => onDoc(`BRR:${b.brrId}`)} /></td>
                        <td className={td}>{fmtDate(b.brrDate)}</td>
                        <td className={td}>{b.billingType || "—"}</td>
                        <td className={td}>{b.partyBillNo || "—"}</td>
                        <td className={`${td} text-right tabular-nums`}>{fmtAmt(b.billReceived)}</td>
                        <td className={`${td} text-right tabular-nums`}>{fmtAmt(b.reconciled)}</td>
                        <td className={`${td} text-right tabular-nums ${Math.abs(b.unreconciled) > 0.01 ? "bg-amber-50 font-semibold text-amber-800" : ""}`}>{fmtAmt(b.unreconciled)}</td>
                        <td className={`${td} text-right tabular-nums`}>{fmtAmt(b.booked)}</td>
                        <td className={`${td} text-right ${b.purchaseBillCount > 1 ? "bg-amber-50 font-semibold text-amber-800" : ""}`}>{b.purchaseBillCount}</td>
                        <td className={`${td} text-right tabular-nums`}>{fmtAmt(b.debitNotes ?? 0)}</td>
                        <td className={`${td} text-right tabular-nums`}>{fmtAmt(b.advancePaid ?? 0)}</td>
                        <td className={`${td} text-right tabular-nums ${b.advanceUnadjusted > 0.01 ? "bg-amber-50 font-semibold text-amber-800" : ""}`}>{fmtAmt(b.advanceUnadjusted ?? 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {purchaseBills.length > 0 && (
            <div className="space-y-1">
              <div className="text-[12.5px] font-semibold text-gray-800">Purchase Bills & payments</div>
              <div className="overflow-x-auto rounded-md border border-[#9e9e9e]">
                <table className="w-full min-w-[960px] border-collapse text-[12px]">
                  <thead className="bg-[#144664] text-white">
                    <tr>
                      <th className={`${th} text-left`}>Purchase Bill</th>
                      <th className={`${th} text-left`}>Date</th>
                      <th className={`${th} text-left`}>Vendor Bill</th>
                      <th className={`${th} text-right`}>Taxable</th>
                      <th className={`${th} text-right`}>GST</th>
                      <th className={`${th} text-right`}>Disc. / R.Off</th>
                      <th className={`${th} text-right`}>Total</th>
                      <th className={`${th} text-right`}>Paid</th>
                      <th className={`${th} text-right`}>In Process</th>
                      <th className={`${th} text-right`}>Outstanding</th>
                    </tr>
                  </thead>
                  <tbody>
                    {purchaseBills.map((p, i) => (
                      <tr key={p.purchaseBillId} className={i % 2 ? "bg-white" : "bg-[#f7f7f7]"}>
                        <td className={td}><Doc no={p.purchaseBillNo} status={p.status} onClick={() => onDoc(`PURCHASE_BILL:${p.purchaseBillId}`)} /></td>
                        <td className={td}>{fmtDate(p.date)}</td>
                        <td className={td}>{p.vendorBillNo || "—"}</td>
                        <td className={`${td} text-right tabular-nums`}>{fmtAmt(p.basic)}</td>
                        <td className={`${td} text-right tabular-nums`}>{fmtAmt(p.gst)}</td>
                        <td className={`${td} text-right tabular-nums`}>-{fmtAmt(p.discount)} / {fmtAmt(p.roundOff)}</td>
                        <td className={`${td} text-right font-semibold tabular-nums`}>{fmtAmt(p.total)}</td>
                        <td className={`${td} text-right tabular-nums text-green-700`}>{fmtAmt(p.paid)}</td>
                        <td className={`${td} text-right tabular-nums`}>{fmtAmt(p.inProcess)}</td>
                        <td className={`${td} text-right tabular-nums ${p.outstanding > 0 ? "bg-amber-50 font-semibold text-amber-800" : ""}`}>
                          {p.outstanding === null ? "not approved" : fmtAmt(p.outstanding)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
