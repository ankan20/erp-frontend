// Sale Order amendment — fill the Amend form from Excel.
// The downloaded file lists the order's items as they are now, in the order's
// sequence. A row that keeps its Order SL No (the serial shown on the order) can
// change that item, which stays in its place, or delete it; a row without one is a new item. Rows are only read into the form here: the form shows what is wrong and
// the backend checks everything again on save.
import { writeStyledFile } from "@/lib/excel/styledWorkbook";
import { norm, parseItemRowsFile } from "../../../customer-billing/bulk/billingBulkFile";

export const MAX_LINES = 1000;
export const TOP = "^";          // `under` of a new row above the first item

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
  { key: "remove",          header: "Delete (YES)",      width: 9,  aliases: ["delete", "deleted", "remove"] },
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
  ["2. TO CHANGE AN ITEM: keep its Order SL No and type over its Qty, Rate, GST %, Item Code, Item Name, Description or Unit. Type the full new qty, not the extra. The item keeps its serial number."],
  ["3. TO DELETE AN ITEM: type YES in its Delete column. Its number stays on the order, crossed out. A billed item cannot be deleted."],
  ["4. TO ADD A NEW ITEM: use a new row and leave Order SL No blank. At the bottom = after the last item. Between two items = at that place, and the items below move down by one. Existing items are moved by dragging them in the form, not by changing the order of rows here."],
  ["5. TO PUT ANOTHER ITEM IN PLACE OF A DELETED ONE: type YES on the old item and insert the new item in the row right under it. The new item gets the old number."],
  ["6. Items you do not change can stay in the file or be deleted from it. They are skipped, and nothing is removed from the order."],
  [""],
  ["COLUMN", "REQUIRED", "WHAT TO ENTER"],
  ["Order SL No",        "Changes only", "Serial number of the item in the order, already filled. Blank = new item."],
  ["Item Type",          "Yes", "BOQ  |  Non-BOQ. Cannot change for an existing item."],
  ["CC Code",            "No",  "Revenue CC of a new item. Blank = the CC this order mostly uses. Cannot change for an existing item."],
  ["Item Code",          "No",  "Your item / BOQ code (max 50 characters). Fixed once the item is billed."],
  ["Item Name",          "Yes", "Name of the item."],
  ["Item Description",   "No",  "Longer description."],
  ["Unit",               "No",  "Nos, Cum, Sqm, LS … (max 30 characters). Fixed once the item is billed."],
  ["Qty",                "Yes", "More than 0. For an item already billed: not less than its Already Billed Qty."],
  ["Rate",               "Yes", "0 or more. A new rate on a billed item is used in the next bills; old bills stay as they are."],
  ["GST %",              "No",  "0 to 100. Blank on a new item = 0."],
  ["Delete",             "No",  "YES = delete this item from the order. Blank = keep it."],
  ["Already Billed Qty", "No",  "For information only."],
  [""],
  ["AFTER UPLOAD"],
  ["• The rows are filled into the Amend form. Rows with a problem are marked with the reason and can be corrected there."],
  ["• Nothing is saved until you press Save as Draft or Save & Submit."],
  [`• Max ${MAX_LINES} changed and new items in one amendment.`],
];

/**
 * The order's items in the arranged sequence, with the form's changes and new lines in it — so a
 * half-filled form can be finished in Excel. `errors` (one list per form line) adds an Errors column.
 * `sequence`: keys of all rows, `keyOf(line)` the key of a form line.
 */
export async function downloadAmendmentExcel({ orderNo, orderLines, sequence, keyOf, lines = [], errors = [], ccOptions = [] }) {
  const XLSX = await import("xlsx");
  const hasErrors = errors.some((e) => e.length);
  const lineAt = new Map(lines.map((l, i) => [keyOf(l), i]));
  const order = new Map(orderLines.map((o) => [lineKey(o), o]));
  const errorsOf = (i) => (hasErrors ? [i === undefined ? "" : errors[i].join(" | ")] : []);

  const rows = [];
  sequence.forEach((key) => {
    const i = lineAt.get(key), l = lines[i], o = order.get(key);
    if (o) {
      const v = l || o;
      rows.push([o.serial, typeLabel(o.type), o.ccCode || "", v.itemCode || "", v.itemName || "", v.itemDescription || "", v.unit || "",
        cell(v.orderQty), cell(v.rate), cell(v.gstPercent), l?.remove ? "YES" : "", o.billedQty || "", ...errorsOf(i)]);
    } else if (l) {
      rows.push([l.fileSl || "", typeLabel(l.type), l.ccCode || "", l.itemCode, l.itemName, l.itemDescription, l.unit,
        cell(l.orderQty), cell(l.rate), cell(l.gstPercent), "", "", ...errorsOf(i)]);
    }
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

export const lineKey = (l) => `${l.type}|${l.changeSlNo ?? l.slNo}`;

const DETAILS = ["itemCode", "itemName", "itemDescription", "unit"];
export const squash = (v) => String(v ?? "").trim().split(/\s+/).join(" ");   // Excel may change line breaks: not an edit

/** Does a form line that changes order line `o` really change something? */
export const isChanged = (l, o) => !same(strictNum(l.orderQty), Number(o.orderQty)) || !same(strictNum(l.rate), Number(o.rate))
  || !same(strictNum(l.gstPercent), Number(o.gstPercent || 0)) || DETAILS.some((k) => squash(l[k]) !== squash(o[k]));

/** One Excel row → { line } | { unchanged: true }, plus notes about what was not taken from it. */
function readRow(r, orderLines, ours) {
  const type = typeOf(r.itemType);
  const text = (k) => String(r[k] ?? "").trim();
  const asNew = (problem, canChange) => ({
    line: {
      changeSlNo: null, type, ccCode: text("ccCode").toUpperCase(), itemCode: text("itemCode"), itemName: text("itemName"),
      itemDescription: text("itemDescription"), unit: text("unit"), orderQty: text("qty"), rate: text("rate"),
      gstPercent: text("gstPercent"), fromFile: true, ...(problem && { problem, fileSl: text("slNo"), canChange }),
    },
  });

  const sl = text("slNo").replace(/\.0+$/, "");
  if (!sl) return asNew();
  if (!/^\d+$/.test(sl)) return asNew(`Order SL No '${sl}' is not a whole number`);
  if (text("itemType") && !type) return asNew(`Item Type '${text("itemType")}' must be BOQ or Non-BOQ`);
  const o = orderLines.find((x) => x.serial === Number(sl));
  if (!o) return asNew(`SL ${sl} is not on this order`);
  if (type && type !== o.type) return asNew(`SL ${sl} of the order is ${typeLabel(o.type)}, not ${typeLabel(type)}`);

  if (/^(y|yes|x|1|true|delete|deleted|remove)$/i.test(text("remove"))) {
    return { line: { ...changeLine(o), remove: true, fromFile: true }, at: o };
  }

  const notes = [];
  const line = { ...changeLine(o), fromFile: true };
  const take = (key, col, label) => {
    if (r[col] === undefined) return;                       // the file has no such column
    if (text(col) !== "") line[key] = text(col);
    else if (String(o[key] ?? "").trim()) notes.push(`SL ${sl}: ${label} was blank, kept ${label === "Item Description" ? "the old one" : o[key]}`);
  };
  take("orderQty", "qty", "Qty");
  take("rate", "rate", "Rate");
  take("gstPercent", "gstPercent", "GST %");
  take("itemCode", "itemCode", "Item Code");
  take("itemName", "itemName", "Item Name");
  take("itemDescription", "itemDescription", "Item Description");
  take("unit", "unit", "Unit");
  if (text("ccCode") && text("ccCode").toUpperCase() !== String(o.ccCode || "").toUpperCase()) notes.push(`SL ${sl}: CC Code stays ${o.ccCode || "blank"}`);

  // A list of new items numbered 1, 2, 3… must never change the order's items by itself. In our own
  // file a new name OR code is an edit; in any other file, or when both differ, ask.
  const nameDiffers = norm(line.itemName) !== norm(o.itemName);
  const codeDiffers = norm(line.itemCode) !== norm(o.itemCode);
  if (nameDiffers && (codeDiffers || !ours || !norm(o.itemCode))) {
    return asNew(`SL ${sl} of the order is '${[o.itemCode, o.itemName].filter(Boolean).join(" · ")}'. Is this row a change to it, or a new item?`, lineKey(o));
  }
  if (!isChanged(line, o)) return { unchanged: true, notes, at: o };
  return { line, notes, at: o };
}

/**
 * → { fileName, lines, unchanged, notes } or throws an Error with a friendly message.
 * `sequence`: keys of the order's items as arranged now. A new line gets `under` = the item it goes below.
 */
export async function readAmendmentExcel(file, orderLines, sequence) {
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
  const ours = found.includes("slNo") && found.includes("billedQty");   // made by the Download button
  const read = rows.map((r) => readRow(r, orderLines, ours));
  // A new row under a deleted item takes its place. One between two items of the order stays between
  // them; after the last item in the file it goes to the end of the order.
  const at = new Map(sequence.map((k, n) => [k, n]));
  let above = null, deleted = false;
  read.forEach((x, n) => {
    if (x.at) { above = x.at; deleted = !!x.line?.remove; return; }
    if (x.line?.problem) return;
    const below = read.slice(n + 1).find((y) => y.at)?.at;
    if (!above) {
      if (below && lineKey(below) === sequence[0]) x.line.under = TOP;
      return;
    }
    if (deleted || (below && at.get(lineKey(below)) === at.get(lineKey(above)) + 1)) x.line.under = lineKey(above);
  });
  rows.forEach((r, n) => {
    const x = read[n];
    if (x.unchanged) out.unchanged += 1;
    else out.lines.push(x.line);
    (x.notes || []).forEach((n) => out.notes.push(`Row ${r.rowNo} · ${n}`));
  });
  if (out.lines.length > MAX_LINES) {
    throw new Error(`The file has ${out.lines.length} changed and new items. Max ${MAX_LINES} in one amendment, please split it.`);
  }
  return out;
}
