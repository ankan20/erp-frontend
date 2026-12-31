// Sale Order amendment — fill the Amend form from Excel.
// The downloaded file lists the order's items as they are now. A row that keeps
// its Order SL No can change that item's Qty / Rate; a row without one is a new
// item. Rows are only read into the form here: the form shows what is wrong and
// the backend checks everything again on save.
import { writeStyledFile } from "@/lib/excel/styledWorkbook";
import { norm, parseItemRowsFile } from "../../../customer-billing/bulk/billingBulkFile";

export const MAX_LINES = 1000;

const COLUMNS = [
  { key: "slNo",            header: "Order SL No",       width: 9,  aliases: ["slno", "sl", "ordersl", "orderslno", "orderlineno", "srno", "serialno"] },
  { key: "itemType",        header: "Item Type",         width: 11, aliases: ["type", "boqnonboq", "boq"] },
  { key: "ccCode",          header: "CC Code",           width: 10, aliases: ["cc", "costcentre", "costcenter", "revenuecode", "revenuecc"] },
  { key: "itemCode",        header: "Item Code",         width: 13, aliases: ["code", "boqcode", "itemno"] },
  { key: "itemName",        header: "Item Name",         width: 40, aliases: ["name", "item", "particulars"] },
  { key: "itemDescription", header: "Item Description",  width: 40, aliases: ["description", "desc", "details", "specification"] },
  { key: "unit",            header: "Unit",              width: 10, aliases: ["uom", "units"] },
  { key: "qty",             header: "Qty",               width: 12, aliases: ["quantity", "orderqty", "orderquantity", "newqty"] },
  { key: "rate",            header: "Rate",              width: 12, aliases: ["unitrate", "price", "unitprice", "newrate"] },
  { key: "gstPercent",      header: "GST %",             width: 8,  aliases: ["gstpercent", "gstrate", "tax", "taxpercent", "gstpct"] },
  { key: "billedQty",       header: "Already Billed Qty", width: 13, aliases: ["billedqty"] },
];

export const typeLabel = (t) => (t === "boq" ? "BOQ" : t === "non-boq" ? "Non-BOQ" : "");
const typeOf = (v) => {
  const k = norm(v);
  if (["boq", "boqitem", "b"].includes(k)) return "boq";
  if (["nonboq", "non", "nboq", "normal", "item", "items", "regular", "nb"].includes(k)) return "non-boq";
  return "";
};

/** "1,250.50" → 1250.5 · blank or not a number → NaN */
export const strictNum = (v) => {
  const s = String(v ?? "").replace(/[,₹%\s]/g, "");
  return /^-?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s) ? Number(s) : NaN;
};
export const same = (a, b) => Math.abs(a - b) < 0.00005;   // figures are kept to 4 decimals

const cell = (v) => { const n = strictNum(v); return Number.isNaN(n) ? (v ?? "") : n; };

const HELP = (orderNo) => [
  [`AMEND SALE ORDER ${orderNo || ""} — HOW TO FILL`],
  [""],
  ["1. The 'Items' sheet lists the items the order has now."],
  ["2. TO CHANGE AN ITEM: keep its Order SL No and Item Type, and type the new Qty and / or Rate over the old one. Type the full new qty, not the extra."],
  ["3. TO ADD A NEW ITEM: use an empty row at the bottom and leave Order SL No blank."],
  ["4. Items you do not change can stay in the file or be deleted from it. They are skipped, and nothing is removed from the order."],
  [""],
  ["COLUMN", "REQUIRED", "WHAT TO ENTER"],
  ["Order SL No",        "Changes only", "Already filled for the order's items. Blank = new item."],
  ["Item Type",          "Yes", "BOQ  |  Non-BOQ"],
  ["CC Code",            "No",  "Revenue CC of a new item. Blank = the CC this order mostly uses."],
  ["Item Code",          "No",  "Your item / BOQ code (max 50 characters)."],
  ["Item Name",          "Yes", "Name of a new item. The name of an existing item cannot be changed here."],
  ["Item Description",   "No",  "Longer description."],
  ["Unit",               "No",  "Nos, Cum, Sqm, LS … (max 30 characters)"],
  ["Qty",                "Yes", "More than 0. For an item already billed: not less than its Already Billed Qty."],
  ["Rate",               "Yes", "0 or more. A new rate on a billed item is used in the next bills; old bills stay as they are."],
  ["GST %",              "No",  "0 to 100, for new items. Blank = 0. The GST % of an existing item cannot be changed here."],
  ["Already Billed Qty", "No",  "For information only."],
  [""],
  ["AFTER UPLOAD"],
  ["• The rows are filled into the Amend form. Rows with a problem are marked with the reason and can be corrected there."],
  ["• Nothing is saved until you press Save as Draft or Save & Submit."],
  [`• Max ${MAX_LINES} changed and new items in one amendment.`],
];

/**
 * The order's items, with the form's changes and new lines already in it — so a
 * half-filled form can be finished in Excel. `errors` (one list per form line) adds an Errors column.
 */
export async function downloadAmendmentExcel({ orderNo, orderLines, lines = [], errors = [], ccOptions = [] }) {
  const XLSX = await import("xlsx");
  const hasErrors = errors.some((e) => e.length);
  const changes = new Map();
  lines.forEach((l, i) => { if (l.changeSlNo) changes.set(`${l.type}|${l.changeSlNo}`, i); });

  const rows = orderLines.map((o) => {
    const i = changes.get(`${o.type}|${o.slNo}`);
    const l = i === undefined ? null : lines[i];
    return [o.slNo, typeLabel(o.type), o.ccCode || "", o.itemCode || "", o.itemName || "", o.itemDescription || "", o.unit || "",
      cell(l ? l.orderQty : o.orderQty), cell(l ? l.rate : o.rate), o.gstPercent, o.billedQty || "",
      ...(hasErrors ? [i === undefined ? "" : errors[i].join(" | ")] : [])];
  });
  lines.forEach((l, i) => {
    if (l.changeSlNo) return;
    rows.push([l.fileSl || "", typeLabel(l.type), l.ccCode || "", l.itemCode, l.itemName, l.itemDescription, l.unit,
      cell(l.orderQty), cell(l.rate), cell(l.gstPercent), "", ...(hasErrors ? [errors[i].join(" | ")] : [])]);
  });

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([[...COLUMNS.map((c) => c.header), ...(hasErrors ? ["Errors"] : [])], ...rows]);
  ws["!cols"] = [...COLUMNS.map((c) => ({ wch: c.width })), ...(hasErrors ? [{ wch: 60 }] : [])];
  XLSX.utils.book_append_sheet(wb, ws, "Items");
  const wsH = XLSX.utils.aoa_to_sheet(HELP(orderNo));
  wsH["!cols"] = [{ wch: 20 }, { wch: 14 }, { wch: 110 }];
  XLSX.utils.book_append_sheet(wb, wsH, "Instructions");
  if (ccOptions.length) {
    const wsC = XLSX.utils.aoa_to_sheet([["CC Code", "CC Name"], ...ccOptions.map((c) => [c.ccCode, c.ccName || ""])]);
    wsC["!cols"] = [{ wch: 14 }, { wch: 50 }];
    XLSX.utils.book_append_sheet(wb, wsC, "Reference");
  }
  await writeStyledFile(XLSX, wb, `${orderNo || "Sale_Order"}_Amendment.xlsx`);
}

/** A form line that changes an order line. */
export const changeLine = (o, qty = o.orderQty, rate = o.rate) => ({
  changeSlNo: o.slNo, type: o.type, ccCode: o.ccCode || "", itemCode: o.itemCode || "", itemName: o.itemName || "",
  itemDescription: o.itemDescription || "", unit: o.unit || "", orderQty: String(qty ?? ""), rate: String(rate ?? ""),
  gstPercent: String(o.gstPercent ?? ""),
});

/** One Excel row → { line } | { unchanged: true }, plus notes about what was not taken from it. */
function readRow(r, orderLines) {
  const type = typeOf(r.itemType);
  const text = (k) => String(r[k] ?? "").trim();
  const asNew = (problem) => ({
    line: {
      changeSlNo: null, type, ccCode: text("ccCode").toUpperCase(), itemCode: text("itemCode"), itemName: text("itemName"),
      itemDescription: text("itemDescription"), unit: text("unit"), orderQty: text("qty"), rate: text("rate"),
      gstPercent: text("gstPercent"), fromFile: true, ...(problem && { problem, fileSl: text("slNo") }),
    },
  });

  const sl = text("slNo").replace(/\.0+$/, "");
  if (!sl) return asNew();
  if (!/^\d+$/.test(sl)) return asNew(`Order SL No '${sl}' is not a whole number`);
  if (text("itemType") && !type) return asNew(`Item Type '${text("itemType")}' must be BOQ or Non-BOQ`);
  let found = orderLines.filter((o) => o.slNo === Number(sl) && (!type || o.type === type));
  if (!found.length) return asNew(`${type ? `${typeLabel(type)} ` : ""}SL ${sl} is not on this order`);
  const isSame = (o) => (!norm(r.itemName) || norm(r.itemName) === norm(o.itemName))
    && (!norm(r.itemCode) || !norm(o.itemCode) || norm(r.itemCode) === norm(o.itemCode));
  // the name / code must agree: a list numbered 1, 2, 3… of new items must never change the order's items
  const matching = found.filter(isSame);
  if (!matching.length) {
    const o = found[0];
    return asNew(`${typeLabel(o.type)} SL ${sl} of the order is '${[o.itemCode, o.itemName].filter(Boolean).join(" · ")}', a different item`);
  }
  if (matching.length > 1) return asNew(`SL ${sl} is on the order as BOQ and as Non-BOQ. Fill Item Type`);
  found = matching[0];

  const notes = [];
  const who = `${typeLabel(found.type)} SL ${sl}`;
  const gst = strictNum(r.gstPercent);
  if (!Number.isNaN(gst) && !same(gst, Number(found.gstPercent || 0))) notes.push(`${who}: GST % stays ${found.gstPercent}, only qty and rate can change`);
  if (r.qty !== undefined && text("qty") === "") notes.push(`${who}: Qty was blank, kept ${found.orderQty}`);
  if (r.rate !== undefined && text("rate") === "") notes.push(`${who}: Rate was blank, kept ${found.rate}`);
  const qty = text("qty") === "" ? String(found.orderQty) : text("qty");
  const rate = text("rate") === "" ? String(found.rate) : text("rate");
  if (same(strictNum(qty), Number(found.orderQty)) && same(strictNum(rate), Number(found.rate))) return { unchanged: true, notes };
  return { line: { ...changeLine(found, qty, rate), fromFile: true }, notes };
}

/** → { fileName, lines, unchanged, notes } or throws an Error with a friendly message. */
export async function readAmendmentExcel(file, orderLines) {
  const { rows, found, unknownHeaders } = await parseItemRowsFile(file, COLUMNS);
  if (!found.includes("qty") && !found.includes("rate")) {
    throw new Error("The file has no Qty or Rate column. Please use the Excel from the Download button.");
  }
  if (!found.includes("slNo") && !found.includes("itemName")) {
    throw new Error("The file needs an Order SL No column (to change items) or an Item Name column (to add items). Please use the Excel from the Download button.");
  }
  const out = { fileName: file.name, lines: [], unchanged: 0, notes: [] };
  const extra = unknownHeaders.filter((h) => !/^errors?$/i.test(h));
  if (extra.length) out.notes.push(`Columns not used: ${extra.join(", ")}`);
  rows.forEach((r) => {
    const x = readRow(r, orderLines);
    if (x.unchanged) out.unchanged += 1;
    else out.lines.push(x.line);
    (x.notes || []).forEach((n) => out.notes.push(`Row ${r.rowNo} · ${n}`));
  });
  if (out.lines.length > MAX_LINES) {
    throw new Error(`The file has ${out.lines.length} changed and new items. Max ${MAX_LINES} in one amendment, please split it.`);
  }
  return out;
}
