// Excel files of the stock pages (layout: lib/excel/erpExcel.js)
import { downloadReport } from "@/lib/excel/erpExcel";

// one line per batch in stock: "SB-000003 (Lot W50) × 40"
export const batchLines = (item) =>
  (item.batches || [])
    .map((b) => `${b.batchNo}${b.supplierBatchNo ? ` (Lot ${b.supplierBatchNo})` : ""}${item.batches.length > 1 ? ` × ${b.qty}` : ""}`)
    .join("\n");

// the items of every cost centre, its subtotal, and the grand total at the end
const grouped = (groups, total, valueKey) => [
  ...groups.flatMap((g) => [...(g.items || []).map((item) => ({ ...item, ccCode: g.ccCode, ccName: g.ccName })), { kind: "total", over: (g.items || []).length, itemName: `Sub-total, ${g.ccName || g.ccCode || "group"}`, [valueKey]: Number(total(g) || 0) }]),
  { kind: "total", itemName: "GRAND TOTAL", [valueKey]: groups.reduce((s, g) => s + Number(total(g) || 0), 0) },
];

/** Closing stock: the stock ledger summary and a saved year-end closing look the same. */
export const downloadClosingExcel = ({ groups, title, file, lines }) => downloadReport({
  file, title, sheet: "Closing Stock", lines, landscape: true, data: true,
  columns: [
    { head: "CC Code", key: "ccCode", type: "code", width: 11 },
    { head: "CC Name", key: "ccName", width: 28 },
    { head: "Item Code", key: "itemCode", type: "code", width: 12 },
    { head: "Item Name", key: "itemName", width: 38 },
    { head: "Unit", key: "unit", type: "code", width: 8 },
    { head: "Location", key: "locationId", width: 18 },
    ...(groups.some((g) => (g.items || []).some((it) => it.batches?.length))
      ? [{ head: "Batch No / Lot", get: (it) => batchLines(it).replace(/\n/g, ", "), width: 30 }] : []),
    { head: "Closing Qty", key: "closingQty", type: "qty", width: 14 },
    { head: "Average Rate (INR)", key: "wacRate", type: "money", width: 15 },
    { head: "Closing Value (INR)", key: "closingValue", type: "money", width: 19, sum: true },
  ],
  rows: grouped(groups, (g) => g.totalValue, "closingValue"),
});

export const downloadReceiptIssueExcel = (groups, lines) => downloadReport({
  file: "Material_Receipt_vs_Issue", title: "MATERIAL RECEIPT VS ISSUE", sheet: "Receipt vs Issue", lines, landscape: true, data: true,
  columns: [
    { head: "CC Code", key: "ccCode", type: "code", width: 11 },
    { head: "CC Name", key: "ccName", width: 26 },
    { head: "Item Code", key: "itemCode", type: "code", width: 12 },
    { head: "Item Name", key: "itemName", width: 36 },
    { head: "Unit", key: "unit", type: "code", width: 8 },
    { head: "Rate (INR)", key: "rate", type: "money", width: 13 },
    { head: "Received Qty", key: "receivedQty", type: "qty", width: 13 },
    { head: "Received Amount (INR)", key: "receivedAmount", type: "money", width: 17 },
    { head: "Issued Qty", key: "issuedQty", type: "qty", width: 13 },
    { head: "Issued Amount (INR)", key: "issuedAmount", type: "money", width: 17 },
    { head: "Stock Qty", key: "stockQty", type: "qty", width: 13 },
    { head: "Stock Amount (INR)", key: "stockAmount", type: "money", width: 18, sum: true },
  ],
  rows: grouped(groups, (g) => g.totalStockAmount, "stockAmount"),
});

export const downloadMovementsExcel = (movements, itemCode, lines) => downloadReport({
  file: `Stock_Movements_${itemCode}`, title: `STOCK MOVEMENTS, ITEM ${itemCode}`, sheet: "Stock Movements", lines, landscape: true,
  columns: [
    { head: "Sl", get: (_, i) => i + 1, type: "int", width: 7 },
    { head: "Date", key: "date", type: "date", width: 13 },
    { head: "Type", key: "type", type: "code", width: 12 },
    { head: "Source", get: (m) => `${m.sourceType} #${m.sourceId}`, width: 20 },
    { head: "Batch", get: (m) => (m.batches || []).map((b) => `${b.batchNo}${b.supplierBatchNo ? ` (${b.supplierBatchNo})` : ""}${m.batches.length > 1 ? ` x ${b.qty}` : ""}`).join(", "), width: 28 },
    { head: "Qty", key: "qty", type: "qty", width: 13 },
    { head: "Rate (INR)", key: "rate", type: "money", width: 14 },
    { head: "Amount (INR)", key: "amount", type: "money", width: 16 },
    { head: "Running Qty", key: "runningQty", type: "qty", width: 14 },
    { head: "Running Value (INR)", key: "runningValue", type: "money", width: 17 },
    { head: "Average Rate (INR)", key: "wacRate", type: "money", width: 14 },
    { head: "Location", key: "locationId", width: 20 },
  ],
  rows: movements,
});

export const downloadItemLedgerExcel = (rows, item) => downloadReport({
  file: `Stock_Ledger_${item?.itemCode || "export"}`, title: "STOCK LEDGER", sheet: "Stock Ledger", lines: [[item?.itemCode, item?.itemName].filter(Boolean).join(" - ")].filter(Boolean), landscape: true,
  columns: [
    { head: "Sl", get: (_, i) => i + 1, type: "int", width: 7 },
    { head: "Date", key: "date", type: "date", width: 13 },
    { head: "Type", key: "type", type: "code", width: 10 },
    { head: "Reference No", key: "no", type: "code", width: 15 },
    { head: "Rate (INR)", key: "rate", type: "money", width: 14 },
    { head: "GRN Qty", get: (r) => (r.qtyIn > 0 ? r.qtyIn : ""), type: "qty", width: 13 },
    { head: "GIN Qty", get: (r) => (r.qtyOut > 0 ? r.qtyOut : ""), type: "qty", width: 13 },
    { head: "Balance Qty", key: "balQty", type: "qty", width: 13 },
    { head: "Amount (INR)", get: (r) => (r.type === "GRN" ? r.amount : -r.amount), type: "money", width: 16 },
    { head: "Balance Amount (INR)", key: "balAmt", type: "money", width: 17 },
    { head: "Store Location", key: "storeLocation", width: 18 },
    { head: "Used To", key: "useLocation", width: 20 },
  ],
  rows,
});
