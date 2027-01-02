// Words, links and dates of the invoice report: purchase invoices are paid, sale invoices are received.
import { getfmtDisplaydate } from "@/helper/getfmtDisplayDate";

const ACCOUNT = "/finance-management/account";

export const KINDS = {
  purchase: {
    title: "Purchase Invoice Report", file: "Purchase_Invoice_Report", list: `${ACCOUNT}/purchases`, listTab: "Purchases",
    invoice: "Bill", party: "Vendor", paid: "Paid", money: "Paid from", note: "Debit Note",
    status: { unpaid: "Unpaid", part: "Part paid", waiting: "Waiting approval", paid: "Paid" },
  },
  sale: {
    title: "Sale Invoice Report", file: "Sale_Invoice_Report", list: `${ACCOUNT}/sale`, listTab: "Sale Invoices",
    invoice: "Invoice", party: "Client", paid: "Received", money: "Received in", note: "Credit Note",
    status: { unpaid: "Not received", part: "Part received", waiting: "Waiting approval", paid: "Received" },
  },
};

export const day = (v) => (v ? getfmtDisplaydate(v) : "");

/** "June 2026" or "29 Jun 2026 to 05 Jul 2026" */
export const periodName = (p, by) => (by === "week" ? `${day(p.from)} to ${day(p.to)}`
  : new Date(p.from).toLocaleDateString("en-IN", { month: "long", year: "numeric" }));

export const invoiceLink = (kind, id) => `${KINDS[kind].list}/${kind === "purchase" ? "bill/" : ""}${id}`;

const PAGES = {
  purchase_bill: (id) => invoiceLink("purchase", id), sale_bill: (id) => invoiceLink("sale", id),
  bill_payment: (id) => `${ACCOUNT}/payment/${id}`, sale_receipt_billing: (id) => `${ACCOUNT}/receipt-billing/${id}`,
  debit_note: (id) => `${ACCOUNT}/debit-note/${id}`, credit_note: (id) => `${ACCOUNT}/credit-note/${id}`,
  journal_entry: (id) => `${ACCOUNT}/journal/${id}`, advance_adjustment: () => `${ACCOUNT}/payment/advance-register`,
  contra_entry: (id) => `${ACCOUNT}/contra/${id}`,
};
const SOURCES = {
  purchase_bill: "Purchase bill", sale_bill: "Sale invoice", bill_payment: "Payment", sale_receipt_billing: "Receipt billing",
  debit_note: "Debit note", credit_note: "Credit note", journal_entry: "Journal", advance_adjustment: "Advance adjustment",
};
export const sourceLink = (source, id) => PAGES[source]?.(id) || null;
export const sourceName = (source) => SOURCES[source] || source.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/** One document that settled an invoice: what it is, where it opens, and the words beside it. */
export function describe(e, kind) {
  const source = { payment: "bill_payment", receipt: "sale_receipt_billing", advance: "advance_adjustment", journal: "journal_entry" }[e.kind]
    || (kind === "purchase" ? "debit_note" : "credit_note");
  const made = (e.advance || []).map((a) => a.docNo).join(", ");
  const more = [
    e.reason, e.onProforma && `on proforma ${e.onProforma}`, e.receiptNo && `receipt ${e.receiptNo}`,
    e.requestNo && `request ${e.requestNo}`, made && `paid by ${made}`,
  ].filter(Boolean).join(", ");
  return {
    name: { payment: "Payment", receipt: "Receipt billing", advance: "Advance adjusted", journal: "Journal" }[e.kind] || KINDS[kind].note,
    href: sourceLink(source, e.docId), more,
    from: e.mode === "Cash" ? ["Cash", e.account].filter(Boolean).join(", ") : e.account || e.mode || "",
    bank: e.inBank ? day(e.bankDate) : e.inBank === false && e.approved ? "Not in statement" : "",
  };
}

export const orderNos = (r) => r.orders.map((o) => o.orderNo).filter(Boolean).join(", ");
