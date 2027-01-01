"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import RowsAsNeeded from "@/components/common/RowsAsNeeded";
import { useColumnResize } from "@/hooks/useColumnResize";
import { formatAmount } from "@/helper/numberFormatter";
import { KINDS, day, describe, invoiceLink, orderNos, periodName } from "./words";
import { DocLink, NUM, TD, TH, THEAD } from "./ui";

const TONE = { unpaid: "bg-red-100 text-red-700", part: "bg-amber-100 text-amber-800", waiting: "bg-blue-100 text-blue-700", paid: "bg-green-100 text-green-700" };
const Waiting = ({ v }) => (v > 0 ? <div className="text-[11px] font-normal text-blue-700">{formatAmount(v)} waiting</div> : null);
const Small = ({ children }) => (children ? <div className="truncate text-[11px] text-gray-500">{children}</div> : null);

const faint = (v) => (v ? NUM : `${NUM} text-gray-400`);

/** Every document behind one invoice: when, what, from which account, and if the bank statement has it. */
function Settled({ r, kind }) {
  const K = KINDS[kind];
  if (!r.entries.length) return <p className="py-1 text-gray-500">Nothing {K.paid.toLowerCase()} yet.</p>;
  return (
    <table className="w-full border-collapse text-[12px]">
      <thead>
        <tr className="text-left text-[11px] text-gray-500">
          {["Date", "Document", "", K.money, "UTR / Voucher No", "Bank statement"].map((h, i) => <th key={i} className="py-1 pr-4 font-medium">{h}</th>)}
          <th className="py-1 text-right font-medium">Amount</th>
        </tr>
      </thead>
      <tbody>
        {r.entries.map((e, i) => {
          const d = describe(e, kind);
          return (
            <tr key={i} className={`border-t border-[#dfe6ee] ${e.approved ? "" : "text-gray-500"}`}>
              <td className="whitespace-nowrap py-1 pr-4">{day(e.date)}</td>
              <td className="whitespace-nowrap py-1 pr-4">{d.name} <DocLink href={d.href}>{e.docNo}</DocLink>{!e.approved && <span className="ml-1.5 text-blue-700">{(e.status || "").replace(/_/g, " ")}</span>}</td>
              <td className="py-1 pr-4 text-gray-600">{d.more}</td>
              <td className="py-1 pr-4">{d.from || "—"}</td>
              <td className="break-all py-1 pr-4">{e.utr || "—"}</td>
              <td className={`whitespace-nowrap py-1 pr-4 ${d.bank && !e.inBank ? "text-red-700" : ""}`}>{d.bank || "—"}</td>
              <td className="whitespace-nowrap py-1 text-right tabular-nums">{formatAmount(e.amount)}</td>
            </tr>
          );
        })}
        <tr className="border-t border-[#b9c7d6] font-semibold">
          <td colSpan={6} className="py-1 pr-4 text-right">Remaining</td>
          <td className="whitespace-nowrap py-1 text-right tabular-nums">{formatAmount(r.remaining)}</td>
        </tr>
      </tbody>
    </table>
  );
}

export default function InvoiceTable({ data, kind, by }) {
  const K = KINDS[kind], buy = kind === "purchase";
  const { tableRef } = useColumnResize();
  const [open, setOpen] = useState(() => new Set());        // invoices showing their documents
  const [shut, setShut] = useState(() => new Set());        // closed months / weeks
  const flip = (set) => (key) => set((old) => { const next = new Set(old); if (!next.delete(key)) next.add(key); return next; });
  const flipRow = flip(setOpen), flipPeriod = flip(setShut);

  const lines = (rows) => rows.flatMap((r) => (open.has(r.id) ? [{ r }, { r, more: true }] : [{ r }]));
  const shown = by
    ? data.periods.flatMap((p) => [{ p }, ...(shut.has(p.from) ? [] : lines(data.rows.filter((r) => r.period === p.from)))])
    : lines(data.rows);

  return (
    <div className="overflow-x-auto border border-gray-300">
      <table ref={tableRef} className="w-full min-w-[930px] table-fixed border-collapse text-[12.5px]">
        <thead className={THEAD}>
          <tr>
            <th className={`${TH} w-[128px] text-left`}>{K.invoice} No</th>
            <th className={`${TH} w-[100px] text-left`}>Order No</th>
            <th className={`${TH} w-[86px] text-left`}>ERP No</th>
            <th className={`${TH} text-left`}>{K.party}</th>
            <th className={`${TH} w-[100px] text-right`}>Amount</th>
            <th className={`${TH} w-[98px] text-right`}>{K.paid}</th>
            <th className={`${TH} w-[90px] text-right`} title="Notes, TDS, retention and advances">Adjusted</th>
            <th className={`${TH} w-[114px] text-right`}>Remaining</th>
            <th className={`${TH} w-[100px] text-left`}>Status</th>
          </tr>
        </thead>
        <RowsAsNeeded rows={shown} rowHeight={44}>
          {({ p, r, more }) => {
            if (p) {
              const closed = shut.has(p.from);
              return (
                <tr key={p.from} onClick={() => flipPeriod(p.from)} className="cursor-pointer bg-[#DCE8D2] font-semibold hover:brightness-95">
                  <td colSpan={4} className={TD}>
                    <button type="button" aria-expanded={!closed} className="inline-flex cursor-pointer items-center gap-1">
                      {closed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}{periodName(p, by)}
                      <span className="font-normal text-gray-600">{p.count} {K.invoice.toLowerCase()}{p.count === 1 ? "" : "s"}</span>
                    </button>
                  </td>
                  <td className={NUM}>{formatAmount(p.total)}</td>
                  <td className={faint(p.paid)}>{formatAmount(p.paid)}</td>
                  <td className={faint(p.adjusted)}>{formatAmount(p.adjusted)}</td>
                  <td className={NUM}>{formatAmount(p.remaining)}<Waiting v={p.waiting} /></td>
                  <td className={TD} />
                </tr>
              );
            }
            if (more) {
              return <tr key={`${r.id}-more`} className="bg-[#f4f8fc]"><td colSpan={9} className={`${TD} border-l-2 border-l-[#144664] px-4 py-1.5`}><Settled r={r} kind={kind} /></td></tr>;
            }
            const on = open.has(r.id);
            return (
              <tr key={r.id} onClick={() => flipRow(r.id)} className={`cursor-pointer ${on ? "bg-[#e8f2ff]" : "bg-white hover:bg-[#f2f2f2]"}`}>
                <td className={TD}>
                  <div className="flex items-start gap-1">
                    <button type="button" aria-expanded={on} aria-label={`What was ${K.paid.toLowerCase()} on ${r.invoiceNo}`} className="mt-[2px] shrink-0 cursor-pointer text-gray-500">
                      {on ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </button>
                    <div className="min-w-0"><div className="font-semibold [overflow-wrap:anywhere]">{buy ? r.invoiceNo : <DocLink href={invoiceLink(kind, r.id)}>{r.invoiceNo}</DocLink>}</div><Small>{day(r.invoiceDate)}</Small></div>
                  </div>
                </td>
                <td className={TD}><div className="[overflow-wrap:anywhere]">{orderNos(r) || "—"}</div><Small>{day(r.orders[0]?.orderDate)}</Small></td>
                <td className={TD}><div className="truncate">{buy ? <DocLink href={invoiceLink(kind, r.id)}>{r.erpNo}</DocLink> : r.erpOrderNo || "—"}</div><Small>{r.sourceNo}</Small></td>
                <td className={TD}><div className="line-clamp-2" title={r.partyName}>{r.partyName || "—"}</div></td>
                <td className={NUM}>{formatAmount(r.total)}</td>
                <td className={faint(r.paid)}>{formatAmount(r.paid)}</td>
                <td className={faint(r.adjusted)}>{formatAmount(r.adjusted)}</td>
                <td className={`${NUM} font-semibold`}>{formatAmount(r.remaining)}<Waiting v={r.waiting} /></td>
                <td className={TD}>
                  <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${TONE[r.status]}`}>{K.status[r.status]}</span>
                  {r.days > 0 && <Small>{r.days} days</Small>}
                </td>
              </tr>
            );
          }}
        </RowsAsNeeded>
      </table>
    </div>
  );
}
