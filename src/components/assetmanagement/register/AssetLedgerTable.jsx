"use client";

// Movement history (asset ledger rows). Reversal rows and reversed rows are
// shown struck-through-ish so the audit trail stays complete but readable.

import Link from "next/link";
import { AM_PATHS, Pill, ledgerDocHref, qty, slotText, tdCls, thCls } from "@/lib/assetMgmt";

export default function AssetLedgerTable({ rows = [], showBatch = true, showUnit = true, empty = "No movements" }) {
  return (
    <div className="max-h-[55vh] overflow-auto rounded border border-gray-200 bg-white">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={thCls}>Date</th>
            <th className={thCls}>Movement</th>
            <th className={thCls}>Document</th>
            {showBatch && <th className={thCls}>Batch</th>}
            {showUnit && <th className={thCls}>Unit</th>}
            <th className={`${thCls} text-right`}>Qty</th>
            <th className={thCls}>From</th>
            <th className={thCls}>To</th>
            <th className={thCls}>By</th>
            <th className={thCls}>Remarks</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={r.isReversed || r.isReversal ? "text-gray-400" : ""}>
              <td className={`${tdCls} whitespace-nowrap`}>{r.txnDate}</td>
              <td className={`${tdCls} whitespace-nowrap`}>
                {r.txnLabel}
                {r.isReversal && <span className="ml-1"><Pill text="Reversal" cls="bg-red-50 text-red-600" /></span>}
                {r.isReversed && <span className="ml-1"><Pill text="Reversed" /></span>}
              </td>
              <td className={`${tdCls} whitespace-nowrap`}>
                {ledgerDocHref(r)
                  ? <Link className="text-blue-700 hover:underline" href={ledgerDocHref(r)}>{r.refNo || r.refType}</Link>
                  : r.refNo || "—"}
              </td>
              {showBatch && (
                <td className={`${tdCls} whitespace-nowrap`}>
                  {r.batchId ? <Link className="text-blue-700 hover:underline" href={`${AM_PATHS.BATCH}/${r.batchId}`}>{r.batchNo}</Link> : "—"}
                </td>
              )}
              {showUnit && (
                <td className={`${tdCls} whitespace-nowrap`}>
                  {r.unitId ? <Link className="text-blue-700 hover:underline" href={`${AM_PATHS.UNIT}/${r.unitId}`}>{r.unitTag || `#${r.unitId}`}</Link> : ""}
                </td>
              )}
              <td className={`${tdCls} text-right tabular-nums`}>{qty(r.qty)}</td>
              <td className={`${tdCls} text-[12px]`}>{slotText(r.fromOwner, r.fromHolder, r.fromBucket)}</td>
              <td className={`${tdCls} text-[12px]`}>{slotText(r.toOwner, r.toHolder, r.toBucket)}</td>
              <td className={`${tdCls} whitespace-nowrap text-[12px]`}>{r.createdBy || ""}</td>
              <td className={`${tdCls} text-[12px]`}>{r.remarks || ""}</td>
            </tr>
          ))}
          {!rows.length && (
            <tr><td colSpan={10} className="p-6 text-center text-[13px] text-gray-500">{empty}</td></tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
