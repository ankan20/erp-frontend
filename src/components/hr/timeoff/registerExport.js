// The attendance register as a file, drawn as it looks on the page: same columns, colours and legend.
// `sheet` = { data (the register answer), rows (those shown), codeStyle, legend, note, totals: [[heading, key]],
//   marks: [[mark, meaning]] and marksOf(cell): "Lt Er" under the code of a late / early day }
import { buildXlsx, cellName } from "@/lib/excel/xlsxFile";
import { saveBytes } from "@/lib/excel/saveBytes";
import { getLocalStorage } from "@/lib/localStorage";
import { savePdf } from "@/lib/printPreview";

const LINE = "B5B5B5", HEAD = "D9D9D9", OFF = "C9C9C9", GREY = "4B5563", WARN = "B45F06";
const WARNING = "Marked outside every site, HR to settle";

const monthName = (m) => new Date(`${m}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
const weekday = (iso) => "SMTWTFS"[new Date(`${iso}T00:00:00`).getDay()];
const company = () => { const c = getLocalStorage("companyInfo") || {}; return c.companyName || c.company_name || "Dishaan Hi-tech (India) Pvt. Ltd."; };
const fileName = (month) => `Attendance_Register_${month}`;
const under = (r) => `${r.emp_code || "-"} · ${r.department || "-"}`;
const stamp = () => `Generated from Edox on ${new Date().toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}`;

/** The page's own classes for a code, as colours: one place decides how a code looks. */
function look(codeStyle, code) {
  const cls = codeStyle(code) || "";
  const hex = (kind) => cls.match(new RegExp(`${kind}-\\[#([0-9a-fA-F]{6})\\]`))?.[1].toUpperCase();
  return { fill: hex("bg"), color: hex("text") || (cls ? GREY : "1A1A1A"), bold: cls.includes("font-semibold") };
}
const legendCode = (c) => (c.startsWith("CL") ? "CL" : c);

export async function downloadRegisterExcel({ data, rows, codeStyle, legend, note, totals, marks, marksOf }) {
  const { dates, month } = data;
  const last = dates.length + totals.length;
  const box = { border: true, line: LINE };
  const out = [], merges = [];
  const add = (height, cells = {}) => out.push({ height, cells }) - 1;
  const across = (height, v, s) => { const r = add(height, { 0: { v, s } }); merges.push(`${cellName(r, 0)}:${cellName(r, last)}`); };

  across(20, company(), { bold: true, size: 13, h: "left" });
  across(18, `Attendance Register: ${monthName(month)}`, { bold: true, size: 11, h: "left" });
  across(16, note, { size: 9, color: GREY, h: "left" });

  const head = { ...box, bold: true, fill: HEAD, h: "center", wrap: true };
  const top = add(28, { 0: { v: "Employee", s: { ...head, h: "left", indent: 1 } } });
  dates.forEach((d, i) => {
    out[top].cells[i + 1] = { v: [{ text: String(Number(d.date.slice(8))), bold: true }, { text: `\n${weekday(d.date)}`, size: 8 }], s: { ...head, fill: d.day_type === "Working" ? HEAD : OFF } };
  });
  totals.forEach(([k], i) => { out[top].cells[dates.length + 1 + i] = { v: k, s: head }; });

  for (const r of rows) {
    const cells = { 0: { v: [{ text: r.full_name || "-" }, { text: `\n${under(r)}`, size: 8, color: GREY }], s: { ...box, h: "left", indent: 1, wrap: true } } };
    dates.forEach((d, i) => {
      const c = r.cells[d.date] || {}, s = look(codeStyle, c.code);
      const warned = c.warning === "Open", mark = marksOf(c);
      const v = warned || mark ? [{ text: c.code || "", bold: s.bold, color: s.color }, { text: warned ? "⚠" : "", color: WARN }, { text: mark && `\n${mark}`, size: 7, bold: true, color: WARN }] : c.code || "";
      cells[i + 1] = { v, s: { ...box, ...s, h: "center", wrap: !!mark } };
    });
    totals.forEach(([, k], i) => { cells[dates.length + 1 + i] = { v: r.totals[k] || "", s: { ...box, bold: true, h: "center" } }; });
    add(28, cells);
  }
  if (!rows.length) across(18, "No employees", { color: GREY, h: "left" });

  add(8);
  // one line per code: the code in its colour under Employee, its meaning beside it
  for (const [code, label] of [...legend, ...marks, ["⚠", WARNING]]) {
    const s = code === "⚠" || marks.some(([m]) => m === code) ? { color: WARN } : look(codeStyle, legendCode(code));
    const r = add(16, { 0: { v: code, s: { ...box, ...s, h: "center" } }, 1: { v: label, s: { h: "left", indent: 1 } } });
    merges.push(`${cellName(r, 1)}:${cellName(r, last)}`);
  }
  across(16, stamp(), { italic: true, size: 8, color: GREY, h: "left" });

  const XLSX = await import("xlsx");
  saveBytes(buildXlsx([{
    name: monthName(month), widths: [30, ...dates.map(() => 4.7), ...totals.map(([k]) => (k.length > 2 ? 6 : 5))], rows: out, merges,
    freeze: { row: top + 1, col: 1 }, repeat: [top, top], landscape: true, footer: `Attendance Register ${monthName(month)}`,
  }], { title: `Attendance Register ${monthName(month)}`, CFB: XLSX.CFB ?? XLSX.default.CFB }), fileName(month));
}

export async function downloadRegisterPdf({ data, rows, codeStyle, legend, note, totals, marks, marksOf }) {
  const { default: jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const { dates, month } = data;
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4", compress: true });
  const pageW = doc.internal.pageSize.getWidth(), pageH = doc.internal.pageSize.getHeight(), M = 8;
  // the built-in PDF letters have no ⚠, so it is drawn
  const warn = (x, y, w = 1.7) => {
    doc.setFillColor(`#${WARN}`).triangle(x, y, x + w, y, x + w / 2, y - w * 0.9, "F");
    doc.setFillColor("#FFFFFF").rect(x + w / 2 - 0.1, y - w * 0.58, 0.2, w * 0.3, "F").rect(x + w / 2 - 0.1, y - w * 0.18, 0.2, 0.2, "F");
  };

  let y = M + 4;
  doc.setFont("helvetica", "bold").setTextColor("#1A1A1A");
  doc.setFontSize(12).text(company(), M, y);
  y += 5;
  doc.setFontSize(10).text(`Attendance Register: ${monthName(month)}`, M, y);
  doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(`#${GREY}`).text(note.replace("⚠ =", "Triangle ="), M, y + 4);

  const nameW = 44, totalW = totals.length > 5 ? 8 : 7, dayW = (pageW - 2 * M - nameW - totalW * totals.length) / dates.length;
  const twoLines = (cell, name, small, x, align, bold) => {
    const mid = cell.y + cell.height / 2;
    doc.setTextColor("#1A1A1A").setFont("helvetica", bold ? "bold" : "normal").setFontSize(7.5).text(name, x, mid - 0.4, { align });
    doc.setTextColor(bold ? "#1A1A1A" : `#${GREY}`).setFont("helvetica", "normal").setFontSize(6).text(small, x, mid + 2.3, { align });
  };
  const fit = (text, size) => {
    doc.setFont("helvetica", "normal").setFontSize(size);
    if (doc.getTextWidth(text) <= nameW - 3) return text;
    let t = text;
    while (t && doc.getTextWidth(`${t}...`) > nameW - 3) t = t.slice(0, -1);
    return `${t}...`;
  };

  autoTable(doc, {
    startY: y + 6.5, margin: { left: M, right: M, top: M, bottom: 11 }, theme: "grid", rowPageBreak: "avoid",
    head: [["Employee", ...dates.map(() => ""), ...totals.map(([k]) => k)]],
    body: rows.length ? rows.map((r) => ["", ...dates.map((d) => r.cells[d.date]?.code || ""), ...totals.map(([, k]) => r.totals[k] || "")])
      : [[{ content: "No employees", colSpan: dates.length + totals.length + 1, styles: { halign: "left" } }]],
    styles: { font: "helvetica", fontSize: 7, cellPadding: 0.6, halign: "center", valign: "middle", lineColor: `#${LINE}`, lineWidth: 0.1, textColor: "#1A1A1A", minCellHeight: 7.4 },
    headStyles: { fillColor: `#${HEAD}`, textColor: "#1A1A1A", fontStyle: "bold" },
    columnStyles: Object.fromEntries([nameW, ...dates.map(() => dayW), ...totals.map(() => totalW)].map((cellWidth, i) => [i, { cellWidth }])),
    didParseCell: ({ section, row, column, cell }) => {
      const d = dates[column.index - 1];
      if (section === "head") {
        if (!column.index) Object.assign(cell.styles, { halign: "left", cellPadding: { left: 1.5 } });
        if (d && d.day_type !== "Working") cell.styles.fillColor = `#${OFF}`;
      } else if (rows.length && d) {
        const c = rows[row.index].cells[d.date] || {}, s = look(codeStyle, c.code);
        if (s.fill) cell.styles.fillColor = `#${s.fill}`;
        cell.styles.textColor = `#${s.color}`;
        if (s.bold) cell.styles.fontStyle = "bold";
        if (marksOf(c)) cell.styles.valign = "top";
        if (c.warning === "Open") Object.assign(cell.styles, { fontSize: 6.3, cellPadding: { top: 0.6, bottom: 0.6, left: 0.2, right: 2 } });
      } else if (rows.length && column.index) cell.styles.fontStyle = "bold";
    },
    didDrawCell: ({ section, row, column, cell }) => {
      const d = dates[column.index - 1];
      if (section === "head") {
        if (d) twoLines(cell, String(Number(d.date.slice(8))), weekday(d.date), cell.x + cell.width / 2, "center", true);
      } else if (rows.length) {
        const r = rows[row.index];
        if (!column.index) twoLines(cell, fit(r.full_name || "-", 7.5), fit(under(r), 6), cell.x + 1.5, "left");
        else if (d) {
          const c = r.cells[d.date] || {}, mark = marksOf(c);
          if (c.warning === "Open") warn(cell.x + cell.width - 1.9, cell.y + (mark ? 2.8 : cell.height / 2 + 0.9));
          if (mark) doc.setFont("helvetica", "bold").setFontSize(5).setTextColor(`#${WARN}`).text(mark, cell.x + cell.width / 2, cell.y + cell.height - 1.1, { align: "center" });
        }
      }
    },
  });

  // legend, on a new page only when there is no room left
  let ly = doc.lastAutoTable.finalY + 6, x = M;
  if (ly > pageH - 14) { doc.addPage(); ly = M + 5; }
  for (const [code, label] of [...legend, ...marks, ["⚠", WARNING]]) {
    const mark = marks.some(([m]) => m === code);
    const text = code.replace(" …", ""), s = mark ? { color: WARN, bold: true } : look(codeStyle, legendCode(code));
    if (x + 45 > pageW - M) { x = M; ly += 5; }
    doc.setFontSize(7).setFont("helvetica", s.bold ? "bold" : "normal");
    const w = code === "⚠" ? 2.2 : doc.getTextWidth(text) + 2;
    if (code === "⚠") warn(x, ly);
    else {
      if (s.fill) doc.setFillColor(`#${s.fill}`).rect(x, ly - 2.9, w, 4, "F");
      doc.setTextColor(`#${s.color}`).text(text, x + 1, ly);
    }
    doc.setFont("helvetica", "normal").setTextColor("#1A1A1A").text(label, x + w + 1, ly);
    x += w + doc.getTextWidth(label) + 5;
  }

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal").setFontSize(6.5).setTextColor(`#${GREY}`);
    doc.text(stamp(), M, pageH - 5);
    doc.text(`Page ${p} of ${pages}`, pageW - M, pageH - 5, { align: "right" });
  }
  savePdf(doc, `${fileName(month)}.pdf`);
}
