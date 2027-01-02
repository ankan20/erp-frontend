"use client";

import { useState } from "react";
import { API_ENDPOINTS } from "@/config/api.config";
import { formatAmount } from "@/helper/numberFormatter";
import { getfmtDisplaydate } from "@/helper/getfmtDisplayDate";
import PickerModal from "./PickerModal";
import useList from "./useList";

const INV = API_ENDPOINTS.FINANCE.INVOICES;
const day = (v) => (v ? getfmtDisplaydate(v) : "");
const query = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v)).toString();

/** "purchase" | "sale" → the words used on the screens */
export const KIND = {
  purchase: { invoice: "Purchase Invoice", party: "Creditor", order: "Order", refType: "purchase_bill" },
  sale: { invoice: "Sale Invoice", party: "Debtors", order: "Sale Order", refType: "sale_bill" },
};
export const kindOf = (refType) => (refType === "sale_bill" ? "sale" : "purchase");

export const invoiceUrl = (kind, projectCode, id, extra = {}) =>
  `${INV.DETAIL}?${query({ type: kind, projectCode, id, ...extra })}`;
export const invoicesUrl = (kind, projectCode, partyId, orderKey, extra = {}) =>
  `${INV.LIST}?${query({ type: kind, projectCode, partyId, orderKey, ...extra })}`;

// The server leaves out what approved documents have used up. What is used up here is on documents
// that are not approved yet: it shows as locked.
const lockReason = (r) => (r.remainingAmount > 0 ? "" : `Locked: ${formatAmount(r.lockedAmount || 0)} is on documents that are not approved yet`);
const remaining = (r) => (
  <>
    <b>{formatAmount(r.remainingAmount)}</b>
    {r.lockedAmount > 0 && <div className="text-[10.5px] leading-tight text-amber-700">Locked {formatAmount(r.lockedAmount)}</div>}
  </>
);

/** Orders (material, service or sale) that have an approved invoice. exclude: { excludeNoteId } of the note being edited */
export function OrderPicker({ kind, projectCode, partyId, selectedKey, exclude, onSelect, onClose }) {
  const { rows, loading } = useList(`${INV.ORDERS}?${query({ type: kind, projectCode, partyId, ...exclude })}`, "Failed to load orders");
  return (
    <PickerModal
      title={`Select ${KIND[kind].order}`} rows={rows} loading={loading} rowKey={(r) => r.key} selectedKey={selectedKey}
      searchOf={(r) => [r.orderNo, r.erpNo, r.title, r.orderType, r.partyName].join(" ")}
      searchHint="Search order no, type, party…"
      emptyText="No order has an approved invoice with an amount left"
      offReason={lockReason}
      columns={[
        { key: "orderNo", label: kind === "sale" ? "Order No" : "Order Number", render: (r) => <b>{r.orderNo}</b> },
        ...(kind === "sale" ? [{ key: "erpNo", label: "ERP No", width: 90 }] : [{ key: "orderType", label: "Type", width: 90 }]),
        { key: "orderDate", label: "Order Date", width: 100, render: (r) => day(r.orderDate) },
        { key: "title", label: kind === "sale" ? "Title" : "Category", render: (r) => (r.title || "").replace(/_/g, " ") },
        { key: "partyName", label: KIND[kind].party },
        { key: "invoiceCount", label: "Invoices", width: 70, right: true },
        { key: "remainingAmount", label: "Remaining", width: 120, right: true, render: remaining },
      ]}
      onSelect={onSelect} onClose={onClose}
    />
  );
}

/**
 * Approved tax invoices with what remains on each.
 *   kinds     both kinds are offered as tabs when more than one is given (journal)
 *   giveBack  also allow an invoice with nothing left, when approved journals hold an amount on it
 *   exclude   { excludeNoteId | excludeJournalId } of the document being edited: it does not lock its own invoice
 */
export function InvoicePicker({ kinds, projectCode, partyId, orderKey, selectedId, startWith, giveBack = false, exclude, onSelect, onClose }) {
  const [kind, setKind] = useState(startWith || kinds[0]);
  const { rows, loading } = useList(invoicesUrl(kind, projectCode, partyId, orderKey, { giveBack: giveBack ? 1 : "", ...exclude }), "Failed to load invoices");
  const purchase = kind === "purchase";
  return (
    <PickerModal
      key={kind} title={`Select ${KIND[kind].invoice}`} rows={rows} loading={loading}
      rowKey={(r) => r.invoiceId} selectedKey={kind === (startWith || kinds[0]) ? selectedId : null}
      searchOf={(r) => [r.invoiceNo, r.partyInvoiceNo, r.partyName, ...r.orders.flatMap((o) => [o.orderNo, o.erpNo, o.title])].join(" ")}
      searchHint="Search invoice no, party bill no, order no, party…"
      emptyText={`No approved ${KIND[kind].invoice.toLowerCase()} with an amount left`}
      offReason={(r) => (giveBack && r.heldAmount > 0 ? "" : lockReason(r))}
      top={kinds.length > 1 && (
        <div className="flex rounded border border-gray-300 overflow-hidden text-[12px]" role="tablist">
          {kinds.map((k) => (
            <button key={k} type="button" role="tab" aria-selected={k === kind} onClick={() => setKind(k)}
              className={`px-3 py-1 ${k === kind ? "bg-[#25507a] text-white" : "bg-white text-gray-700 hover:bg-gray-100"}`}>{KIND[k].invoice}</button>
          ))}
        </div>
      )}
      columns={[
        { key: "invoiceNo", label: purchase ? "System Bill No" : "Invoice No", width: 120, render: (r) => <b>{r.invoiceNo}</b> },
        ...(purchase ? [{ key: "partyInvoiceNo", label: "Party Bill No", width: 120 }] : []),
        { key: "invoiceDate", label: "Invoice Date", width: 95, render: (r) => day(r.invoiceDate) },
        { key: "orders", label: "Order No", render: (r) => r.orders.map((o) => o.orderNo).join(", ") },
        { key: "partyName", label: KIND[kind].party },
        { key: "totalAmount", label: "Invoice Amount", width: 110, right: true, render: (r) => formatAmount(r.totalAmount) },
        { key: "used", label: purchase ? "Paid / Used" : "Received / Used", width: 110, right: true, render: (r) => formatAmount(r.totalAmount - r.remainingAmount) },
        { key: "remainingAmount", label: "Remaining", width: 110, right: true, render: remaining },
      ]}
      onSelect={(r) => onSelect(r, kind)} onClose={onClose}
    />
  );
}
