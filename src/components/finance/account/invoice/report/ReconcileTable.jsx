"use client";

import { Fragment, useState } from "react";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { formatAmount } from "@/helper/numberFormatter";
import { KINDS, day, sourceLink, sourceName } from "./words";
import { why } from "./exportInvoiceReport";
import { DocLink, NUM, TD, TH, THEAD } from "./ui";

/** The invoices of each party against its ledger account, and the documents that make a difference. */
export default function ReconcileTable({ rows, total, kind }) {
  const K = KINDS[kind];
  const [open, setOpen] = useState(null);
  return (
    <div className="overflow-x-auto border border-gray-300">
      <table className="w-full min-w-[860px] table-fixed border-collapse text-[12.5px]">
        <thead className={THEAD}>
          <tr>
            <th className={`${TH} text-left`}>{K.party}</th>
            <th className={`${TH} w-[76px] text-right`}>{K.invoice}s</th>
            <th className={`${TH} w-[120px] text-right`}>Remaining</th>
            <th className={`${TH} w-[126px] text-right`}>Waiting approval</th>
            <th className={`${TH} w-[130px] text-right`} title="Remaining and waiting: a document is booked only when it is approved">Should be</th>
            <th className={`${TH} w-[126px] text-right`}>Ledger balance</th>
            <th className={`${TH} w-[126px] text-right`}>Difference</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const has = r.differences.length > 0, on = has && open === r.partyId;
            return (
              <Fragment key={r.partyId}>
                <tr onClick={() => has && setOpen(on ? null : r.partyId)} className={`${has ? "cursor-pointer hover:bg-[#f2f2f2]" : ""} ${on ? "bg-[#e8f2ff]" : "bg-white"}`}>
                  <td className={TD}>
                    <div className="flex items-center gap-1">
                      {has ? <button type="button" aria-expanded={on} aria-label={`Differences of ${r.partyName}`} className="shrink-0 cursor-pointer text-gray-500">{on ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</button> : <span className="w-[14px] shrink-0" />}
                      <span className="truncate" title={r.partyName}>{r.partyName}</span>
                    </div>
                  </td>
                  <td className={NUM}>{r.invoices}</td>
                  <td className={NUM}>{formatAmount(r.remaining)}</td>
                  <td className={NUM}>{formatAmount(r.waiting)}</td>
                  <td className={NUM}>{formatAmount(r.expected)}</td>
                  <td className={NUM}>{formatAmount(r.ledger)}</td>
                  <td className={`${NUM} font-semibold ${has ? "text-red-700" : "text-green-700"}`}>{has ? formatAmount(r.difference) : <span className="inline-flex items-center gap-1"><Check size={13} />Matches</span>}</td>
                </tr>
                {on && (
                  <tr className="bg-[#f4f8fc]">
                    <td colSpan={7} className={`${TD} border-l-2 border-l-[#144664] px-4 py-1.5`}>
                      <table className="w-full border-collapse text-[12px]">
                        <tbody>
                          {r.differences.map((x) => (
                            <tr key={`${x.source}${x.docId}`} className="border-t border-[#dfe6ee] first:border-t-0">
                              <td className="w-[110px] whitespace-nowrap py-1 pr-4">{day(x.date)}</td>
                              <td className="whitespace-nowrap py-1 pr-4">{sourceName(x.source)} <DocLink href={sourceLink(x.source, x.docId)}>{x.docNo}</DocLink></td>
                              <td className="py-1 pr-4 text-gray-600">{why(x)}</td>
                              <td className="whitespace-nowrap py-1 text-right tabular-nums">{formatAmount(x.amount)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
          <tr className="bg-[#DCE8D2] font-semibold">
            <td colSpan={2} className={`${TD} text-right`}>Total</td>
            {["remaining", "waiting", "expected", "ledger", "difference"].map((k) => <td key={k} className={NUM}>{formatAmount(total[k])}</td>)}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
