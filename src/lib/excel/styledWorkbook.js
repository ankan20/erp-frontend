// For files people fill in and upload again: templates, corrections, reference lists.
// Takes the workbook a page made with `xlsx` and writes it with the ERP look. Every value stays in its cell and
// keeps its type, so the upload code reads the file exactly as before. No title rows are added for that reason.
// A sheet to fill in may also carry (see noteBulkFile.js):
//   ws["!input"]  = rows ready for input, with borders and the column formats
//   ws["!fmt"]    = { column: "@" }   formats of whole columns ("@" keeps 001 and dates as typed)
//   ws["!checks"] = drop-down lists and limits (see `checks` in xlsxFile.js)
import { buildXlsx, cellName } from "./xlsxFile";
import { saveBytes } from "./saveBytes";

const NAVY = "1F3864", LABEL = "EEF3F9", TOTAL = "DCE6F1", GREY = "7A8694", RED = "9C2F2B", PINK = "FDF1F0";
const HEAD = { bold: true, color: "FFFFFF", fill: NAVY, border: true, h: "center", wrap: true };
const isErrors = (text) => /^errors?$/i.test(String(text).trim());
const linesIn = (text, width) => Math.max(1, Math.ceil(String(text).length / Math.max(width, 5)));
const height = (n) => (n <= 1 ? 17 : Math.min(300, n * 12.5 + 5));

function readSheet(XLSX, ws) {
  const range = XLSX.utils.decode_range(ws["!ref"] || "A1");
  const rows = [];
  for (let r = 0; r <= range.e.r; r++) {
    const row = [];
    for (let c = 0; c <= range.e.c; c++) { const cell = ws[XLSX.utils.encode_cell({ r, c })]; row.push(cell && cell.v !== "" && cell.v !== undefined ? { v: cell.v, fmt: cell.z === "@" ? "@" : undefined } : null); }
    rows.push(row);
  }
  const widths = Array.from({ length: range.e.c + 1 }, (_, c) => ws["!cols"]?.[c]?.wch || Math.min(40, Math.max(12, ...rows.slice(0, 200).map((row) => String(row[c]?.v ?? "").length + 3))));
  return { rows, widths };
}

// one table from the first row down
function tableSheet(name, { rows, widths }, { input = 0, fmt = {}, checks } = {}) {
  const errors = rows[0].findIndex((cell) => cell && isErrors(cell.v));
  const out = rows.map((row, r) => {
    if (r === 0) return { height: height(Math.max(...row.map((cell, c) => (cell ? linesIn(cell.v, widths[c] - 1) : 1)))) + 5, cells: Object.fromEntries(row.map((cell, c) => [c, { v: cell?.v, s: c === errors ? { ...HEAD, fill: RED } : HEAD }])) };
    const example = /^example/i.test(String(row[0]?.v ?? ""));
    const cells = {};
    row.forEach((cell, c) => {
      const s = { border: true, h: typeof cell?.v === "number" ? "right" : "left", ...((cell?.fmt || fmt[c]) && { fmt: cell?.fmt || fmt[c] }), ...(example && { italic: true, color: GREY }), ...(c === errors && { wrap: true, color: RED, fill: cell ? PINK : undefined }) };
      cells[c] = { v: cell?.v, s };
    });
    return { height: errors >= 0 && row[errors] ? height(linesIn(row[errors].v, widths[errors])) : undefined, cells };
  });
  while (out.length <= input) out.push({ cells: Object.fromEntries(widths.map((_, c) => [c, { s: { border: true, h: "left", ...(fmt[c] && { fmt: fmt[c] }) } }])) });
  return { name, widths, rows: out, checks, merges: [], freeze: { row: 1, col: 0 }, filter: out.length > 1 && widths.length > 1 ? `A1:${cellName(out.length - 1, widths.length - 1)}` : undefined, repeat: [0, 0], landscape: widths.reduce((a, b) => a + b, 0) > 110 };
}

// headings, sentences and small tables under each other: Instructions, Reference
function guideSheet(name, { rows, widths }) {
  const last = widths.length - 1, all = widths.reduce((a, b) => a + b, 0);
  const merges = [];
  let before = null; // what the row above was
  const out = rows.map((row, r) => {
    const filled = row.filter(Boolean).length;
    const text = String(row[0]?.v ?? "");
    const alone = filled === 1 && row[0];
    const kind = !filled ? "blank"
      : alone && (before === null || before === "blank") && text.length < 90 && !/^[•\d]/.test(text) ? "title"
        : !alone && (before === "title" || row.every((cell) => !cell || String(cell.v) === String(cell.v).toUpperCase())) ? "head" : alone && before !== "cells" && before !== "head" ? "line" : "cells";
    const list = alone && (before === "head" || before === "cells"); // one column of values
    before = kind;
    if (kind === "blank") return { height: 8, cells: {} };
    if (kind === "title" || (kind === "line" && !list)) {
      const s = kind === "title" ? { bold: true, size: r ? 10 : 12, color: NAVY, fill: TOTAL, indent: 1 } : { wrap: true, indent: 1, h: "left" };
      if (last > 0) merges.push(`${cellName(r, 0)}:${cellName(r, last)}`);
      return { height: kind === "title" ? 22 : height(linesIn(text, all - 3)), cells: Object.fromEntries(widths.map((_, c) => [c, { v: c ? "" : row[0].v, s }])) };
    }
    const need = Math.max(...row.map((cell, c) => (cell ? linesIn(cell.v, widths[c] - 1) : 1)));
    return { height: height(need), cells: Object.fromEntries(row.map((cell, c) => [c, { v: cell?.v, s: kind === "head" ? HEAD : { border: true, wrap: true, h: "left", ...(c === 0 && { bold: true, fill: LABEL }) } }])) };
  });
  return { name, widths, rows: out, merges, landscape: true, tab: "8EA9C8" };
}

/** Like XLSX.writeFile(workbook, file), but styled. */
export async function writeStyledFile(XLSX, workbook, file) {
  const sheets = workbook.SheetNames.map((name) => {
    const content = readSheet(XLSX, workbook.Sheets[name]);
    const first = content.rows[0] || [];
    const guide = /instruction|help|readme/i.test(name) || (content.widths.length > 1 && first.filter(Boolean).length === 1);
    return guide && content.widths.length > 1 ? guideSheet(name, content) : { ...tableSheet(name, content, { input: workbook.Sheets[name]["!input"], fmt: workbook.Sheets[name]["!fmt"], checks: workbook.Sheets[name]["!checks"] }), tab: name === workbook.SheetNames[0] ? NAVY : "8EA9C8" };
  });
  saveBytes(buildXlsx(sheets, { title: file.replace(/\.xlsx$/i, "").replace(/_/g, " "), CFB: XLSX.CFB ?? XLSX.default.CFB }), file);
}
