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

/** Credit and debit notes: same paper, different numbers on top. */
export function noteDocument(d, { title, no, date: day, short, against }) {
  const items = (d.items || []).filter(Boolean);
  const gst = (d.gstLines || []).filter((l) => l.isSelected);
  const basic = items.reduce((s, it) => s + Number(it.basicAmount || 0), 0);
  const tax = gst.reduce((s, l) => s + Number(l.gstAmount || 0), 0);
  return {
    title, number: no, status: d.workflowStatus,
    info: [
      [`${short} No`, no, "Entry Date", date(day)],
      ["Vendor Name", d.vendorName, "Vendor GSTIN", d.vendorGstn],
      ["Bill Number", d.billNumber, "Bill Date", date(d.billDate)],
      ["Order Number", d.orderNumber, "Order Date", date(d.orderDate)],
      ["Project Code", d.projectCode, "", ""],
      against,
    ],
    blocks: [
      {
        columns: [
          slNo, ccCode, { head: "CC Name", key: "ccName", width: 36 }, { head: "Description", key: "description", width: 32 },
          amount("Basic (INR)", "basicAmount", { total: true }), { head: "GST %", key: "gstPercent", type: "percent", width: 10 },
          { head: "Total (INR)", get: (it) => Number(it.basicAmount || 0) * (1 + Number(it.gstPercent || 0) / 100), type: "money", width: 17, total: true, formula: (at) => `${at("basicAmount")}*(1+${at("gstPercent")})` },
        ],
        rows: items, empty: "No lines",
      },
      { sums: [["Basic Total", basic], ...gst.map((l) => [`${l.ccName || "GST"} @ ${l.percent}%`, l.gstAmount]), ["GST Total", tax], ["Total Amount (INR)", basic + tax, "money", true]] },
      d.remarks && { title: "Remarks", text: d.remarks },
    ],
    total: basic + tax,
    people: approvals(d),
    data: { name: "Lines", lead: [[`${short} No`, no], ["Entry Date", date(day)], ["Vendor", d.vendorName], ["Bill Number", d.billNumber], ["Project", d.projectCode]] },
  };
}
