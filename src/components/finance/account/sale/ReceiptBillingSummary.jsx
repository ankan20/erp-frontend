"use client";

import { ArrowRightLeft } from "lucide-react";
import { formatAmount } from "@/helper/numberFormatter";

// a rejected / cancelled billing holds no money (same rule as the server: open_amounts.py)
const DEAD = ["Rejected", "Cancelled"];

const sum = (rows) => rows.reduce((t, b) => t + Math.round(Number(b.totalInvoiceAmount || 0) * 100), 0) / 100;

/**
 * How much of a receipt is matched to invoices, with the button to match more.
 * billings: rows of the receipt details API. onAdd(left): missing for people who may only look.
 */
export default function ReceiptBillingSummary({ total, billings, onAdd }) {
  const live     = billings.filter((b) => !DEAD.includes(b.workflowStatus));
  const approved = sum(live.filter((b) => b.workflowStatus === "Approved"));
  const mapped   = sum(live);
  const waiting  = Math.round((mapped - approved) * 100) / 100;
  const left     = Math.max(Math.round((total - mapped) * 100) / 100, 0);
  const full     = total > 0 && left <= 0;
  const share    = (v) => (total > 0 ? Math.min((v / total) * 100, 100) : 0);
  const percent  = full ? 100 : Math.min(Math.floor(share(mapped)), 99);

  const cards = [
    { label: "Receipt Amount", value: total,  cls: "border-[#9ec5e0] bg-[#f0f6fc] text-[#1c3a5e]" },
    { label: "Mapped",         value: mapped, cls: "border-green-300 bg-green-50 text-green-800" },
    { label: "Left to Map",    value: left,   cls: full ? "border-gray-200 bg-gray-50 text-gray-500" : "border-amber-300 bg-amber-50 text-amber-800" },
  ];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {cards.map((c) => (
          <div key={c.label} className={`rounded-md border px-3 py-2 ${c.cls}`}>
            <div className="text-[11.5px]">{c.label}</div>
            <div className="text-[16px] font-semibold tabular-nums">₹{formatAmount(c.value)}</div>
          </div>
        ))}
      </div>

      <div>
        <div className="flex h-2.5 overflow-hidden rounded-full bg-gray-200" role="img" aria-label={`${percent}% of the receipt is mapped`}>
          <div className="bg-green-600" style={{ width: `${share(approved)}%` }} />
          <div className="bg-blue-400" style={{ width: `${share(waiting)}%` }} />
        </div>
        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-gray-600 tabular-nums">
          <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-green-600" />Approved ₹{formatAmount(approved)}</span>
          <span><i className="mr-1 inline-block h-2 w-2 rounded-full bg-blue-400" />Not approved yet ₹{formatAmount(waiting)}</span>
          <span className="ml-auto font-medium">{percent}% mapped</span>
        </div>
      </div>

      {onAdd && (
        <button
          type="button"
          onClick={() => onAdd(left)}
          disabled={full}
          title={full ? "The whole receipt is already mapped to invoices" : "Tick the invoices this receipt is for"}
          className="inline-flex items-center gap-1.5 rounded-sm border border-[#3b6ea5] px-3 py-1.5 text-[13px] text-[#3b6ea5] transition hover:bg-[#3b6ea5] hover:text-white disabled:pointer-events-none disabled:opacity-50"
        >
          <ArrowRightLeft size={14} />
          {full ? "Fully Mapped" : "Map Billing"}
        </button>
      )}
    </div>
  );
}
