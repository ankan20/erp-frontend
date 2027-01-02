// Pieces that many documents share (see erpExcel.js)
import { date } from "./erpExcel";

export const slNo = { head: "Sl No", get: (row, i) => row.slNo || i + 1, type: "int", width: 7 };
export const ccCode = { head: "CC Code", key: "ccCode", type: "code", width: 12 };
export const amount = (head, key, more = {}) => ({ head, key, type: "money", width: 17, ...more });

export const approvals = (d, [first, second, third] = ["Created By", "Submitted By", "Approved By"]) => [
  [first, d.createdBy, d.createdAt], [second, d.submittedBy, d.submittedAt], [third, d.approvedBy, d.finalApprovedAt],
];
/** "PARTLY_DONE" → "PARTLY DONE" */
export const words = (text) => (text || "").replace(/_/g, " ");

/** Lines under an invoice: basic, the GST lines in use, discount, round off, total. */
export const invoiceSums = (d) => [
  ["Total Basic Amount", d.basicAmount],
  ...(d.gstLines || []).filter((l) => l.isSelected).map((l) => [`GST @ ${l.percent}% (${l.gstType})`, l.gstAmount]),
  ...(Number(d.discount) > 0 ? [["Discount", -Number(d.discount)]] : []),
  ["Round Off", Number(d.roundOff || 0)],
  ["Total Invoice Amount (INR)", d.totalInvoiceAmount, "money", true],
];

/** "PO-9 | SO1": the order's own number, then ours when it is another one. */
export const orderNoOf = (d) => [d.orderNumber, d.orderErpNo !== d.orderNumber && d.orderErpNo].filter(Boolean).join(" | ");

/** Credit and debit notes: same paper, different numbers on top. */
export function noteDocument(d, { title, no, date: day, short, party, against }) {
  const items = (d.items || []).filter(Boolean);
  const gst = (d.gstLines || []).filter((l) => l.isSelected && Number(l.gstAmount || 0) > 0);
  const basic = items.reduce((s, it) => s + Number(it.basicAmount || 0), 0);
  const tax = gst.reduce((s, l) => s + Number(l.gstAmount || 0), 0);
  return {
    title, number: no, status: d.workflowStatus,
    info: [
      [`${short} No`, no, "Entry Date", date(day)],
      [`${party} Name`, d.vendorName, `${party} GSTIN`, d.vendorGstn],
      ["Invoice No", d.invoiceNo, "Invoice Date", date(d.invoiceDate)],
      d.partyInvoiceNo && ["Party Bill No", d.partyInvoiceNo, "Party Bill Date", date(d.partyInvoiceDate)],
      ["Order Number", orderNoOf(d), "Order Date", date(d.orderDate)],
      ["Project Code", d.projectCode, "", ""],
      against,
    ],
    blocks: [
      {
        columns: [
          slNo, ccCode, { head: "CC Name", key: "ccName", width: 36 }, { head: "Reason", key: "reason", width: 28 }, { head: "Description", key: "description", width: 32 },
          { head: "GST %", key: "gstPercent", type: "percent", width: 10 }, amount("Basic (INR)", "basicAmount", { total: true }),
        ],
        rows: items, empty: "No lines",
      },
      { sums: [["Basic Total", basic], ...gst.map((l) => [`${l.ccName || "GST"} @ ${l.percent}%`, l.gstAmount]), ["GST Total", tax], ["Total Amount (INR)", basic + tax, "money", true]] },
      d.remarks && { title: "Remarks", text: d.remarks },
    ],
    total: basic + tax,
    people: approvals(d),
    data: { name: "Lines", lead: [[`${short} No`, no], ["Entry Date", date(day)], [party, d.vendorName], ["Invoice No", d.invoiceNo], ["Project", d.projectCode]] },
  };
}
