// Customer billing bulk uploads — Excel template, parsing and error report.
// One sheet: one row = one item line, header columns repeated per document.
// Same approach as the Sale Order / GRN bulk uploads: parse in the browser,
// the backend validates and imports.

import { allColumns } from "./billingBulkConfig";
import { writeStyledFile } from "@/lib/excel/styledWorkbook";

const EXAMPLE_PREFIX = "EXAMPLE";

export const norm = (s) =>
  String(s ?? "").toLowerCase().replace(/\*/g, "").replace(/\(.*?\)/g, "").replace(/[^a-z0-9]/g, "");

const pad2 = (n) => String(n).padStart(2, "0");

// Excel serial date → DD-MM-YYYY (timezone-safe)
const serialToDate = (XLSX, v) => {
  const p = XLSX.SSF.parse_date_code(v);
  if (!p || !p.y) return String(v);
  return `${pad2(p.d)}-${pad2(p.m)}-${p.y}`;
};

/** header text → column key (own header or any alias), or null. First column wins. */
export const headerMapper = (columns) => (h) => {
  const n = norm(h);
  if (!n) return null;
  for (const c of columns) if (norm(c.header) === n) return c.key;
  for (const c of columns) if ((c.aliases || []).includes(n)) return c.key;
  return null;
};

async function readWorkbook(file) {
  const XLSX = await import("xlsx");
  const name = (file?.name || "").toLowerCase();
  if (!/\.(xlsx|xls|xlsm|csv)$/.test(name)) throw new Error("Please upload an Excel file (.xlsx / .xls) or a CSV");
  if (file.size > 10 * 1024 * 1024) throw new Error("File is larger than 10 MB");
  const wb = name.endsWith(".csv")
    ? XLSX.read(await file.text(), { type: "string", raw: true })
    : XLSX.read(await file.arrayBuffer(), { type: "array" });
  // the data sheet: first one that is not Instructions / Reference
  const sheet = wb.SheetNames.find((n) => !["instructions", "reference", "help", "readme"].includes(norm(n))) || wb.SheetNames[0];
  return { XLSX, ws: wb.Sheets[sheet] };
}

/**
 * Reads the data sheet. Header row = first of the top 10 rows with at least
 * `minHeaders` known columns. Returns { rows, unknownHeaders, found, skipped }.
 */
function readRows(XLSX, ws, columns, { minHeaders, skipExamples, groupKey }) {
  const mapHeader = headerMapper(columns);
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "", blankrows: false });

  let headerIdx = -1, colMap = {}, unknown = [];
  for (let i = 0; i < Math.min(10, aoa.length); i++) {
    const map = {}, unk = [];
    (aoa[i] || []).forEach((h, ci) => {
      const k = mapHeader(h);
      if (k && map[k] === undefined) map[k] = ci;
      else if (String(h ?? "").trim()) unk.push(String(h).trim());
    });
    if (Object.keys(map).length >= minHeaders) { headerIdx = i; colMap = map; unknown = unk; break; }
  }
  if (headerIdx < 0) return null;

  const dateKeys = new Set(columns.filter((c) => c.date).map((c) => c.key));
  const rows = [];
  let skipped = 0;
  for (let i = headerIdx + 1; i < aoa.length; i++) {
    const line = aoa[i] || [];
    const r = { rowNo: i + 1 };
    let any = false;
    Object.entries(colMap).forEach(([key, ci]) => {
      let v = line[ci];
      if (dateKeys.has(key) && typeof v === "number") v = serialToDate(XLSX, v);
      v = v === null || v === undefined ? "" : typeof v === "number" ? String(v) : String(v).trim();
      r[key] = v;
      if (v !== "") any = true;
    });
    if (!any) continue;
    if (skipExamples && String(r[groupKey] ?? "").toUpperCase().startsWith(EXAMPLE_PREFIX)) { skipped++; continue; }
    rows.push(r);
  }
  return { rows, unknownHeaders: unknown, found: Object.keys(colMap), skipped };
}

// ── FULL BULK UPLOAD ──────────────────────────────────────────────────────────

/** → { rows, skippedExamples, unknownHeaders } or throws a friendly Error. */
export async function parseBulkFile(file, cfg) {
  const { XLSX, ws } = await readWorkbook(file);
  const columns = allColumns(cfg);
  const out = readRows(XLSX, ws, columns, { minHeaders: 3, skipExamples: true, groupKey: cfg.groupKey });
  if (!out) {
    throw new Error("Could not find the header row. Please use the template — first row must be: " +
      columns.map((c) => c.header).join(", "));
  }
  const missing = columns.filter((c) => c.required && !out.found.includes(c.key));
  // a row only needs ONE of SL No / Item Code / Item Name
  const hasLine = ["slNo", "itemCode", "itemName"].some((k) => out.found.includes(k));
  if (missing.length || !hasLine) {
    const labels = missing.map((c) => c.header);
    if (!hasLine) labels.push("SL No or Item Code or Item Name");
    throw new Error(`The sheet is missing column(s): ${labels.join(", ")}. Please use the template.`);
  }
  if (!out.rows.length) {
    throw new Error(out.skipped
      ? "Only the EXAMPLE rows were found. Add your own rows and upload again."
      : "No rows found in the file.");
  }
  return { rows: out.rows, skippedExamples: out.skipped, unknownHeaders: out.unknownHeaders };
}

const INSTR_HEAD = (cfg) => [
  [`${cfg.title.toUpperCase()} — BULK UPLOAD, HOW TO FILL`],
  [""],
  ["1. ONE ROW = ONE ITEM LINE. Repeat the bill columns on each row of the same document (or leave them blank after the first row)."],
  [`2. Rows are grouped into documents by '${cfg.headerColumns[0].header}'. Each document is saved as DRAFT.`],
  [`3. Lines come from the ${cfg.parentWord}: each row only says WHICH line (SL No / Item Code / Item Name) and the values you would type in the form.`],
  [`4. Lines of the ${cfg.parentWord} that are not in the file are saved with 0, exactly like leaving them blank in the form.`],
  ["5. Rows whose first column starts with 'EXAMPLE' are ignored — delete or overwrite them."],
  ["6. Column names are matched loosely (case and spaces don't matter). Extra columns are ignored."],
  [""],
  ["COLUMN", "REQUIRED", "WHAT TO ENTER"],
];

export async function downloadBulkTemplate(cfg, { reference = {}, projectCode = "" } = {}) {
  const XLSX = await import("xlsx");
  const cols = allColumns(cfg);
  const nH = cfg.headerColumns.length;
  const ex = cfg.example.items.map((it, i) => {
    const h = [...(cfg.example.header[i] || [])];
    while (h.length < nH) h.push("");
    h[0] = `${EXAMPLE_PREFIX}-${h[0]}`;
    return [...h, ...it];
  });

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([cols.map((c) => c.header), ...ex]);
  ws["!cols"] = cols.map((c) => ({ wch: c.width }));
  // keep example dates as text so Excel doesn't reformat DD-MM-YYYY
  cols.forEach((c, ci) => {
    if (!c.date) return;
    for (let r = 1; r <= ex.length; r++) {
      const addr = XLSX.utils.encode_cell({ r, c: ci });
      if (ws[addr]) { ws[addr].t = "s"; ws[addr].z = "@"; }
    }
  });
  XLSX.utils.book_append_sheet(wb, ws, "Upload");

  const wsH = XLSX.utils.aoa_to_sheet([...INSTR_HEAD(cfg), ...cfg.help,
    [""], ["AFTER UPLOAD"],
    ["• You will see every document with its rows: ready ones, and the ones that need correction with the exact reason. Fix them on screen."],
    ["• Ready documents are created as DRAFT; open them to add attachments and submit for approval."],
    ["• Max 5000 rows per file."],
  ]);
  wsH["!cols"] = [{ wch: 30 }, { wch: 12 }, { wch: 120 }];
  XLSX.utils.book_append_sheet(wb, wsH, "Instructions");

  const ref = [];
  if (reference.saleOrders) {
    ref.push(["APPROVED SALE ORDERS"], ["ERP No", "Customer Order No", "Title", "Date"]);
    reference.saleOrders.forEach((o) => ref.push([o.erpNo, o.orderNo || "", o.title || "", o.date || ""]));
    ref.push([""]);
  }
  if (reference.claimBills) {
    ref.push(["APPROVED CLAIM BILLS"], ["ERP No", "Bill No", "Sale Order", "Date", "Job Location"]);
    reference.claimBills.forEach((b) => ref.push([b.erpNo, b.billNo || "", b.saleOrderNo || "", b.date || "", b.jobLocation || ""]));
    ref.push([""]);
  }
  if (reference.certifiedBills) {
    ref.push(["APPROVED CERTIFIED BILLS"], ["ERP No", "Bill No", "Sale Order", "Date"]);
    reference.certifiedBills.forEach((b) => ref.push([b.erpNo, b.billNo || "", b.saleOrderNo || "", b.date || ""]));
    ref.push([""]);
  }
  if (reference.jobLocations) {
    ref.push(["JOB LOCATIONS (Use)"]);
    reference.jobLocations.forEach((l) => ref.push([l]));
  }
  if (ref.length) {
    const wsR = XLSX.utils.aoa_to_sheet(ref);
    wsR["!cols"] = [{ wch: 16 }, { wch: 18 }, { wch: 40 }, { wch: 12 }, { wch: 18 }];
    XLSX.utils.book_append_sheet(wb, wsR, "Reference");
  }
  await writeStyledFile(XLSX, wb, `${cfg.fileBase}_Upload_Template${projectCode ? "_" + projectCode : ""}.xlsx`);
}

/** documents (+ rows without a ref) that need correction → one sheet with an Errors column */
export async function downloadBulkErrors(cfg, docs, orphans = []) {
  const XLSX = await import("xlsx");
  const cols = allColumns(cfg);
  const aoa = [[...cols.map((c) => c.header), "Errors"]];
  docs.forEach((d) => {
    (d.items || []).forEach((i, n) => {
      const hdr = { ...d, [cfg.groupKey]: d.ref };
      aoa.push([
        ...cols.map((c) => (cfg.headerColumns.includes(c) ? hdr[c.key] : i[c.key]) ?? ""),
        [...(n === 0 ? d.errors || [] : []), ...(i.errors || [])].filter((e) => !/rows? needs? correction/.test(e)).join(" | "),
      ]);
    });
  });
  orphans.forEach((i) => aoa.push([...cols.map((c) => i[c.key] ?? ""), (i.errors || []).join(" | ")]));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!cols"] = [...cols.map((c) => ({ wch: c.width })), { wch: 70 }];
  XLSX.utils.book_append_sheet(wb, ws, "Upload");
  await writeStyledFile(XLSX, wb, `${cfg.fileBase}_Upload_Corrections.xlsx`);
}

// ── ITEM-ROW UPLOAD INSIDE THE CREATE FORM ───────────────────────────────────

/**
 * Any subset of the item columns is fine (even one). Returns
 * { rows, found: [keys], unknownHeaders } or throws.
 */
export async function parseItemRowsFile(file, columns) {
  const { XLSX, ws } = await readWorkbook(file);
  const out = readRows(XLSX, ws, columns, { minHeaders: 1, skipExamples: false });
  if (!out) {
    throw new Error("No known column found in the first rows. Use headers like: " +
      columns.map((c) => c.header).join(", "));
  }
  if (!out.rows.length) throw new Error("No rows found under the header.");
  return out;
}

export async function downloadItemRowsTemplate(columns, lines, fileBase) {
  const XLSX = await import("xlsx");
  const aoa = [columns.map((c) => c.header),
    ...lines.map((l) => columns.map((c) => (l[c.key] ?? "")))];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!cols"] = columns.map((c) => ({ wch: c.width }));
  XLSX.utils.book_append_sheet(wb, ws, "Items");
  await writeStyledFile(XLSX, wb, `${fileBase}_Items.xlsx`);
}
