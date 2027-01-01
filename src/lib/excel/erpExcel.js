// The one look of every Excel file the ERP makes. A page describes its document, this draws it:
//
//   downloadDocument({                         // one record: indent, order, GRN …
//     file: "Indent_350187", title: "INDENT", number: "350187", sheet: "Indent",
//     info: [["Site Code", v, "Indent No", v], …],              // label, value, label, value
//     blocks: [
//       { columns: [{ head, key | get, type, width, span?, total?, formula?, link? }], rows, title?, empty? },    // a table
//       { title, info: [...] }, { title, text }, { sums: [[label, value, "money", strong?], …] },
//     ],
//     words: "Rupees …", people: [["Created By", name, date], …],
//     data: { name: "Items", lead: [["Indent No", v], …] },     // second sheet: the plain table, for filters and pivots; `extra` = more columns
//   })
//   downloadReport({ file, title, lines: [text], columns, rows, freezeCols?, data? })   // one long table
//     rows may have kind: "group" (with a label) or "total" (with `over` = how many rows it sums, for columns with sum: true)
//     data: true adds a second sheet with only the plain rows, for filters and pivots
//     sheets: [{ name, columns, rows }] adds more plain tables (the payments behind a list of invoices)
//
// type: "text" | "code" | "int" | "qty" (3 decimals) | "money" | "percent" (give 18 for 18%) | "date" | "datetime" | "drcr" | "plain" (as it is)
// Numbers and dates stay real numbers and dates. Totals are live formulas (SUM), so an edited sheet still adds up.
import { buildXlsx, cellName, colName } from "./xlsxFile";
import { saveBytes } from "./saveBytes";
import { serverWallClock } from "@/lib/serverTime";

const NAVY = "1F3864", LABEL = "EEF3F9", TOTAL = "DCE6F1", GROUP = "F3F6FA", GREY = "5F6B7A";
const LOGO = "/assets/pdf-images/erp_company_img_pdf.png"; // 435 × 236
const SITE = "www.dishaanhitech.com";

// ─── values
const FORMATS = { int: "0", percent: "0.00%", date: "dd-mmm-yyyy", datetime: "dd-mmm-yyyy hh:mm AM/PM" };
const RIGHT = new Set(["qty", "money", "percent", "drcr"]), MIDDLE = new Set(["int", "date", "datetime", "code", "plain"]);
// Lakh and crore commas. Picked by the size of the value: one format that covers all sizes is only understood by Excel,
// other apps (Numbers, phones) then show the plain number.
const grouped = (v, zeros = "00") => { const n = Math.abs(v); return `${n >= 1e9 ? "##\\,##\\,##\\,##\\,##0" : n >= 1e7 ? "##\\,##\\,##\\,##0" : n >= 1e5 ? "##\\,##\\,##0" : "#,##0"}.${zeros}`; };

function formatOf(type, v) {
  if (type === "drcr") return `${grouped(v)}" Dr";${grouped(v)}" Cr";0.00`;
  if (type === "money") return grouped(v);
  if (type === "qty") return grouped(v, "000");
  return FORMATS[type];
}
const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
/** Date | ISO text | "15/12/2026" | "15 Dec 2026" → Date, or null. A plain day never moves because of the time zone. */
export function toDate(v) {
  if (!v) return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  const s = String(v).trim();
  let m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s);
  if (m) return new Date(+m[1], m[2] - 1, +m[3]);
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
  if (m) return new Date(+m[3], m[2] - 1, +m[1]);
  m = /^(\d{1,2})[ -]([A-Za-z]{3})[A-Za-z]*[ -,]+(\d{4})$/.exec(s);
  if (m && m[2].toLowerCase() in MONTHS) return new Date(+m[3], MONTHS[m[2].toLowerCase()], +m[1]);
  if (!/^\d{4}-\d\d-\d\d[T ]/.test(s)) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}
const blank = (v) => v === null || v === undefined || v === "" || v === "-" || v === "—";
/** What goes in the cell for a value of this type; text that is no number or date stays the text it is. */
function valueOf(v, type) {
  if (blank(v)) return "";
  if (type === "datetime") return (v instanceof Date ? v : serverWallClock(v)) || String(v);
  if (type === "date") return toDate(v) || String(v);
  if (type && type !== "text" && type !== "code") { const n = typeof v === "number" ? v : Number(String(v).replace(/,/g, "")); return Number.isFinite(n) ? (type === "percent" ? Math.round(n * 1e4) / 1e6 : n) : String(v); }
  return typeof v === "number" && type !== "code" ? v : String(v);
}
/** In `info` a value can carry its type: date(x), money(x) … */
const typed = (type) => (v) => ({ v, type });
export const date = typed("date"), datetime = typed("datetime"), money = typed("money"), qty = typed("qty"), percent = typed("percent");

// ─── drawing on a sheet
const lines = (text, chars) => String(text).split("\n").reduce((n, part) => n + Math.max(1, Math.ceil((part.length * 0.98) / Math.max(chars, 4))), 0);
const heightFor = (n) => Math.min(400, n <= 1 ? 17 : n * 13 + 5);

class Sheet {
  constructor(name, widths) { this.name = name; this.widths = widths; this.rows = []; this.merges = []; }
  get at() { return this.rows.length; }
  /** Last column of the title and details: on a very wide sheet they stay where the file opens. */
  get reach() { let sum = 0; const c = this.widths.findIndex((w) => (sum += w) > 150); return c < 0 ? this.widths.length - 1 : Math.max(c, 3); }
  span(from, to) { return this.widths.slice(from, to + 1).reduce((a, b) => a + b, 0); }
  row(height) { this.rows.push({ height, cells: {} }); return this.rows.length - 1; }
  put(r, c, v, s, f) { this.rows[r].cells[c] = { v, s, f }; }
  /** One value over several columns; every cell gets the style, so the border goes all the way round. */
  wide(r, from, to, v, s) {
    for (let c = from; c <= to; c++) this.put(r, c, c === from ? v : "", s);
    if (to > from) this.merges.push(`${cellName(r, from)}:${cellName(r, to)}`);
  }
}

const cellStyle = (type, v, more = {}) => ({
  border: true, fmt: typeof v === "number" || v instanceof Date ? formatOf(type, v) : undefined,
  h: RIGHT.has(type) ? "right" : MIDDLE.has(type) ? "center" : "left", ...more,
});

// label | value | label | value over whatever columns the sheet has
function halves(widths) {
  const n = widths.length, all = widths.reduce((a, b) => a + b, 0);
  const until = (from, chars, max) => { let c = from, sum = widths[from]; while (sum < chars && c < max) sum += widths[++c]; return c; };
  let mid = 1, sum = widths[0] + widths[1];
  while (mid < n - 3 && sum + widths[mid + 1] / 2 < all / 2) sum += widths[++mid];
  const right = (from) => widths.slice(from).reduce((x, y) => x + y, 0);
  while (mid > 1 && right(mid + 1) < 38) mid--; // a label and a date with its time fit on the right
  const a = until(0, 16, mid - 1);
  let b = until(mid + 1, 16, n - 2);
  while (b > mid + 1 && right(b + 1) < 22) b--;
  return [[0, a], [a + 1, mid], [mid + 1, b], [b + 1, n - 1]];
}

function drawHead(sheet, { title, number, status, lines: more = [], company }) {
  const last = sheet.reach;
  const first = sheet.at;
  sheet.row(30); sheet.row(17); sheet.row(17);
  sheet.wide(first, 0, last, title, { bold: true, size: 15, color: NAVY, h: "center" });
  sheet.wide(first + 1, 0, last, [number, status].filter(Boolean).join("     Status: "), { bold: true, size: 9, color: GREY, h: "center" });
  sheet.wide(first + 2, 0, last, company || SITE, { size: 9, color: GREY, h: company ? "center" : "right" });
  for (const text of more) sheet.wide(sheet.row(16), 0, last, text, { size: 9, color: GREY, h: "center" });
  const rule = sheet.row(5);
  for (let c = 0; c < sheet.widths.length; c++) sheet.put(rule, c, "", { border: { bottom: "strong" } });
  sheet.row(6);
}

function drawTitle(sheet, text, last = sheet.widths.length - 1) {
  sheet.wide(sheet.row(18), 0, last, text, { bold: true, color: NAVY, fill: TOTAL, border: true, indent: 1, h: "left" });
}

function drawInfo(sheet, rows) {
  const at = halves(sheet.widths.slice(0, sheet.reach + 1));
  for (const line of rows) {
    if (!line) continue;
    const cells = [];
    for (let i = 0; i < 4; i += 2) {
      const raw = line[i + 1], given = raw && typeof raw === "object" && !(raw instanceof Date) ? raw : { v: raw };
      cells.push([line[i] || "", { bold: true, color: "33475B", fill: LABEL, border: true, wrap: true, indent: 1, h: "left" }]);
      const v = valueOf(given.v, given.type);
      cells.push([v === "" && line[i] ? "-" : v, { ...cellStyle(given.type, v), h: "left", wrap: true, indent: 1 }]);
    }
    const need = Math.max(...cells.map(([v], i) => (typeof v === "string" ? lines(v, sheet.span(...at[i]) - 2) : 1)));
    const r = sheet.row(heightFor(need));
    cells.forEach(([v, s], i) => sheet.wide(r, at[i][0], at[i][1], v, s));
  }
}

const LOOKS = { total: { bold: true, fill: TOTAL }, group: { bold: true, fill: GROUP } };

// columns take the sheet's columns one by one; `span` gives one more than one
function drawTable(sheet, { columns, rows, title, empty = "None", totalLabel = "TOTAL" }) {
  if (title) drawTitle(sheet, title);
  const spots = [];
  let c = 0;
  columns.forEach((col, i) => { const to = i === columns.length - 1 ? sheet.widths.length - 1 : c + (col.span || 1) - 1; spots.push([c, to]); c = to + 1; });
  const roomIn = (i) => sheet.span(...spots[i]) - 1;
  const head = sheet.row(heightFor(Math.max(...columns.map((col, i) => lines(col.head, roomIn(i) - 1)))) + 4);
  columns.forEach((col, i) => sheet.wide(head, ...spots[i], col.head, { bold: true, color: "FFFFFF", fill: NAVY, border: true, h: "center", wrap: true }));
  if (!rows.length) sheet.wide(sheet.row(17), 0, sheet.widths.length - 1, empty, { italic: true, color: GREY, border: true, h: "center" });
  const first = sheet.at;
  const numbers = []; // per row, for the subtotals
  rows.forEach((row, n) => {
    const kind = row.kind; // "group" and "total" rows of a report
    if (row.label !== undefined && kind === "group") { sheet.wide(sheet.row(18), 0, sheet.widths.length - 1, row.label, { ...LOOKS.group, border: true, h: "left", indent: 1 }); return; }
    const values = columns.map((col) => valueOf(col.get ? col.get(row, n) : row[col.key], col.type));
    const r = sheet.row(heightFor(Math.max(...values.map((v, i) => (typeof v === "string" && !columns[i].link ? lines(v, roomIn(i)) : 1)))));
    columns.forEach((col, i) => {
      const text = typeof values[i] === "string";
      const deep = col.indentOf ? col.indentOf(row) : col.indent && row.indent;
      sheet.wide(r, ...spots[i], values[i], cellStyle(col.type, values[i], { ...LOOKS[col.look?.(row) || kind], ...(text && { wrap: true }), ...(deep && { indent: deep }) }));
      const f = col.formula?.((key) => cellName(r, spots[columns.findIndex((x) => x.key === key)][0]), row);
      if (f && typeof values[i] === "number") sheet.rows[r].cells[spots[i][0]].f = f;
      // a subtotal over the `over` rows above it: a live formula when it really is their sum
      if (row.over && col.sum && typeof values[i] === "number" && Math.abs(numbers.slice(-row.over).reduce((s, x) => s + (x[i] || 0), 0) - values[i]) < 0.006) sheet.rows[r].cells[spots[i][0]].f = `SUM(${cellName(r - row.over, spots[i][0])}:${cellName(r - 1, spots[i][0])})`;
      if (col.link && /^https?:/.test(values[i]) && values[i].length < 250) { // Excel takes at most 255 characters here
        Object.assign(sheet.rows[r].cells[spots[i][0]], { v: col.link, f: `HYPERLINK("${values[i].replace(/"/g, "%22")}","${col.link}")`, s: { border: true, color: "1F5FBF", h: "left" } });
      }
    });
    numbers.push(values.map((v) => (typeof v === "number" ? v : 0)));
  });
  const last = sheet.at - 1;
  if (rows.length && columns.some((col) => col.total)) {
    const r = sheet.row(19);
    const before = columns.findIndex((col) => col.total);
    const look = { bold: true, fill: TOTAL, border: "strong" };
    if (before > 0) sheet.wide(r, 0, spots[before][0] - 1, totalLabel, { ...look, h: "right", indent: 1 });
    columns.forEach((col, i) => {
      if (i < before) return;
      if (!col.total) return sheet.wide(r, ...spots[i], "", look);
      const sum = rows.reduce((s, row, n) => s + (Number(valueOf(col.get ? col.get(row, n) : row[col.key], col.type)) || 0), 0);
      const given = typeof col.total === "number" ? valueOf(col.total, col.type) : sum;
      const letter = colName(spots[i][0]);
      sheet.wide(r, ...spots[i], given, cellStyle(col.type, given, look));
      // the stored total wins when it is not simply the sum (rounding, charges)
      if (Math.abs(given - sum) < 0.006) sheet.rows[r].cells[spots[i][0]].f = `SUM(${letter}${first + 1}:${letter}${last + 1})`;
    });
  }
  return { head, first, last };
}

// a money summary at the right: Basic, GST, Grand total
function drawSums(sheet, sums) {
  const n = sheet.widths.length;
  let from = n - 1, room = sheet.widths[n - 1];
  while (room < 15 && from > 2) room += sheet.widths[--from];
  let label = from - 1, space = sheet.widths[label];
  while (space < 24 && label > 0) space += sheet.widths[--label];
  for (const [name, value, type = "money", strong] of sums) {
    if (blank(value)) continue;
    const v = valueOf(value, type), look = strong ? { bold: true, fill: TOTAL, border: "strong", size: 10 } : {};
    const r = sheet.row(strong ? 20 : 17);
    sheet.wide(r, label, from - 1, name, { border: true, bold: true, fill: LABEL, h: "right", indent: 1, ...look });
    sheet.wide(r, from, n - 1, v, cellStyle(type, v, { bold: true, ...look }));
  }
}

function drawText(sheet, text, style = {}) {
  const last = sheet.widths.length - 1;
  sheet.wide(sheet.row(heightFor(lines(text, sheet.span(0, last) - 3))), 0, last, text, { border: true, wrap: true, indent: 1, h: "left", v: "top", ...style });
}

// the plain table alone on its own sheet: one header row, frozen, with filters
function dataSheet({ name, lead = [], extra = [] }, { columns, rows: given }) {
  const rows = given.filter((row) => !row.kind);
  const all = [...lead.map(([head, given]) => { const g = given && typeof given === "object" && !(given instanceof Date) ? given : { v: given }; return { head, type: g.type, width: g.type ? 13 : Math.min(30, Math.max(head.length + 3, String(g.v ?? "").length + 2)), get: () => g.v }; }), ...extra, ...columns];
  const sheet = new Sheet(name, all.map((col) => col.width || 12));
  const { last } = drawTable(sheet, { columns: all.map((col) => ({ ...col, span: 1, total: undefined, formula: undefined })), rows });
  sheet.freeze = { row: 1, col: 0 };
  if (rows.length) sheet.filter = `A1:${cellName(last, all.length - 1)}`;
  sheet.repeat = [0, 0];
  sheet.landscape = true;
  sheet.tab = "8EA9C8";
  return sheet;
}

let logo = null; // fetched once
const getLogo = () => (logo ??= fetch(LOGO).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => ({ data: new Uint8Array(b), width: 116, height: 63 })).catch(() => { logo = null; return null; }));

async function save(sheets, file, title) {
  const XLSX = await import("xlsx");
  const bytes = buildXlsx(sheets, { title, CFB: XLSX.CFB ?? XLSX.default.CFB });
  saveBytes(bytes, file);
}

const stamp = () => `Generated from Edox on ${new Date().toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}`;

export async function downloadDocument(doc) {
  const { file, title, number, status, sheet: name = title, info = [], blocks = [], words, people = [], data, landscape } = doc;
  const table = blocks.find((b) => b.columns && !b.side);
  const widths = doc.widths || table?.columns.flatMap((col) => (col.span > 1 ? Array(col.span).fill(col.width / col.span) : [col.width || 12])) || [22, 32, 22, 32];
  if (people.length) { // room for a date with its time in the last details column
    const [from, to] = halves(widths)[3], room = widths.slice(from, to + 1).reduce((x, y) => x + y, 0);
    if (room < 22) widths[to] += 22 - room;
  }
  const sheet = new Sheet(name, widths);
  drawHead(sheet, { title, number, status });
  if (info.length) drawInfo(sheet, info);
  for (const block of blocks) {
    if (!block) continue;
    sheet.row(8);
    if (block.columns) {
      const { head } = drawTable(sheet, block);
      if (block === table) sheet.repeat = [head, head];
      continue;
    }
    if (block.title) drawTitle(sheet, block.title, block.info ? sheet.reach : undefined);
    if (block.info) drawInfo(sheet, block.info);
    if (block.text) drawText(sheet, block.text);
    if (block.sums) drawSums(sheet, block.sums);
  }
  if (words) { sheet.row(8); drawText(sheet, `Amount in words: ${words}`, { bold: true, fill: LABEL }); }
  if (people.length) {
    sheet.row(8);
    drawTitle(sheet, "Approvals", sheet.reach);
    drawInfo(sheet, people.map(([role, who, when]) => [role, who, "Date and time", { v: when, type: "datetime" }]));
  }
  sheet.wide(sheet.row(16), 0, widths.length - 1, stamp(), { italic: true, size: 8, color: GREY, h: "right" });
  Object.assign(sheet, { image: await getLogo(), landscape: landscape ?? sheet.span(0, widths.length - 1) > 135, footer: [title, number].filter(Boolean).join(" "), tab: NAVY });
  const sheets = [sheet, ...(doc.sheets || []).map((s) => {
    const extra = new Sheet(s.name, s.widths || s.blocks.find((b) => b.columns).columns.map((col) => col.width || 12));
    s.blocks.forEach((b, i) => { if (i) extra.row(8); drawTable(extra, b); });
    return Object.assign(extra, { footer: s.name, tab: "8EA9C8" });
  })];
  if (data && table?.rows.length) sheets.push(dataSheet(data, table));
  await save(sheets, file, [title, number].filter(Boolean).join(" "));
}

export async function downloadReport({ file, title, company, lines: more = [], sheet: name = title, columns, rows, freezeCols = 0, landscape, filter = true, data, sheets = [] }) {
  const sheet = new Sheet(name, columns.map((col) => col.width || 14));
  drawHead(sheet, { title, lines: more, company });
  const { head, first } = drawTable(sheet, { columns, rows });
  // filters cover the plain rows; closing totals stay outside, and a report with groups in between gets none
  let plain = rows.length;
  while (plain && rows[plain - 1].kind === "total") plain--;
  Object.assign(sheet, {
    image: await getLogo(), freeze: { row: head + 1, col: freezeCols }, repeat: [head, head], tab: NAVY, footer: title,
    landscape: landscape ?? sheet.span(0, columns.length - 1) > 135,
    ...(filter && plain && !rows.slice(0, plain).some((r) => r.kind) && { filter: `A${head + 1}:${cellName(first + plain - 1, columns.length - 1)}` }),
  });
  sheet.wide(sheet.row(16), 0, columns.length - 1, stamp(), { italic: true, size: 8, color: GREY, h: "right" });
  await save([sheet, ...(data ? [dataSheet({ name: "Data" }, { columns, rows })] : []), ...sheets.filter((s) => s.rows.length).map((s) => dataSheet({ name: s.name }, s))], file, title);
}
