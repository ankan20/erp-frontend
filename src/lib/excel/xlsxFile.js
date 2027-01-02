// Writes a styled .xlsx file. The free edition of the `xlsx` package can only write plain values, so this writes
// the sheet itself (fonts, fills, borders, number formats, formulas, frozen rows, filters, print setup, a logo)
// and uses `xlsx` just to zip it. Layouts are in erpExcel.js; pages should use that, not this file.
//
// sheet = {
//   name, widths: [chars], rows: [{ height?, cells: { 0: { v, f?, s? } } }], merges: ["A1:C1"],
//   freeze?: { row, col }, filter?: "A5:F20", repeat?: [firstRow, lastRow] (0-based, printed on every page),
//   checks?: [{ ref: "D2:D500", list?: "'Reasons'!$A$2:$A$20" | "IGST,CGST", min?, max?, hint?, strict? }]  what a cell takes: a list, or a number,
//   landscape?, image?: { data: Uint8Array (png), width, height }, footer?: text, tab?: "1F3864"
// }
// v = number | string | Date | boolean | [{ text, bold?, size?, color? }] (one cell, more than one look); f = formula without "=", then v is its result, so viewers show it at once
// s = { bold, italic, size, color, fill, border: true | "strong" | { top, bottom }, h, v, wrap, indent, fmt, line: "B5B5B5" (border colour) }

const esc = (s) => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function colName(i) {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}
export const cellName = (row, col) => `${colName(col)}${row + 1}`;
// Excel counts days from 1900; the date is taken as it reads on this computer's calendar
const serial = (d) => (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()) - Date.UTC(1899, 11, 30)) / 86400000;

const LINE = "B7C3D3";
const STRONG = "1F3864";

function styleBook() {
  const fonts = [], fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
  const borders = ["<border><left/><right/><top/><bottom/><diagonal/></border>"], formats = [], xfs = [], known = new Map();
  const put = (list, xml) => { const i = list.indexOf(xml); return i >= 0 ? i : list.push(xml) - 1; };
  const font = (s) => `<font>${s.bold ? "<b/>" : ""}${s.italic ? "<i/>" : ""}<sz val="${s.size || 9}"/><color rgb="FF${s.color || "1A1A1A"}"/><name val="Arial"/><family val="2"/></font>`;
  const side = (tag, kind, line) => (kind ? `<${tag} style="${kind === "strong" ? "medium" : "thin"}"><color rgb="FF${kind === "strong" ? STRONG : line}"/></${tag}>` : `<${tag}/>`);
  const border = (b, line = LINE) => {
    const at = b === true ? { left: 1, right: 1, top: 1, bottom: 1 } : b === "strong" ? { left: 1, right: 1, top: "strong", bottom: "strong" } : b || {};
    return `<border>${["left", "right", "top", "bottom"].map((k) => side(k, at[k], line)).join("")}<diagonal/></border>`;
  };
  const id = (s = {}) => {
    const key = JSON.stringify(s);
    if (known.has(key)) return known.get(key);
    const fontId = put(fonts, font(s));
    const fillId = s.fill ? put(fills, `<fill><patternFill patternType="solid"><fgColor rgb="FF${s.fill}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
    const borderId = put(borders, border(s.border, s.line));
    const fmtId = s.fmt ? 164 + put(formats, s.fmt) : 0;
    const align = `<alignment vertical="${s.v || "center"}"${s.h ? ` horizontal="${s.h}"` : ""}${s.wrap ? ' wrapText="1"' : ""}${s.indent ? ` indent="${s.indent}"` : ""}/>`;
    const n = xfs.push(`<xf numFmtId="${fmtId}" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${align}</xf>`) - 1;
    known.set(key, n);
    return n;
  };
  id(); // 0 = the plain style
  const xml = () => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${
    formats.length ? `<numFmts count="${formats.length}">${formats.map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${esc(f)}"/>`).join("")}</numFmts>` : ""
  }<fonts count="${fonts.length}">${fonts.join("")}</fonts><fills count="${fills.length}">${fills.join("")}</fills><borders count="${borders.length}">${borders.join("")}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  return { id, xml };
}

function stringTable() {
  const at = new Map(); // the finished xml of a text → its number
  let uses = 0;
  const text = (s) => `<t xml:space="preserve">${esc(s)}</t>`;
  const run = (t) => `<r><rPr>${t.bold ? "<b/>" : ""}<sz val="${t.size || 9}"/><color rgb="FF${t.color || "1A1A1A"}"/><rFont val="Arial"/><family val="2"/></rPr>${text(t.text)}</r>`;
  return {
    id: (v) => { const s = Array.isArray(v) ? v.filter((t) => t.text).map(run).join("") : text(v); uses++; if (!at.has(s)) at.set(s, at.size); return at.get(s); },
    xml: () => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${uses}" uniqueCount="${at.size}">${[...at.keys()].map((s) => `<si>${s}</si>`).join("")}</sst>`,
  };
}

function cellXml(ref, { v, f, s }, styles, strings) {
  const style = ` s="${styles.id(s)}"`;
  const formula = f ? `<f>${esc(f)}</f>` : "";
  if (Array.isArray(v)) return `<c r="${ref}"${style} t="s"><v>${strings.id(v)}</v></c>`;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? `<c r="${ref}"${style}/>` : `<c r="${ref}"${style}>${formula}<v>${serial(v)}</v></c>`;
  if (typeof v === "number") return Number.isFinite(v) ? `<c r="${ref}"${style}>${formula}<v>${v}</v></c>` : `<c r="${ref}"${style}/>`;
  if (typeof v === "boolean") return `<c r="${ref}"${style} t="b">${formula}<v>${v ? 1 : 0}</v></c>`;
  if (v === null || v === undefined || v === "") return formula ? `<c r="${ref}"${style}>${formula}</c>` : `<c r="${ref}"${style}/>`;
  if (f) return `<c r="${ref}"${style} t="str">${formula}<v>${esc(v)}</v></c>`;
  return `<c r="${ref}"${style} t="s"><v>${strings.id(String(v).slice(0, 32000))}</v></c>`;
}

// drop-down lists and number limits. strict: Excel refuses anything else, else it only asks
function checkXml({ ref, list, min, max, hint, strict }) {
  const rule = list ? 'type="list"' : min !== undefined ? 'type="decimal" operator="between"' : "";
  const values = list ? `<formula1>${esc(/[!$]/.test(list) ? list : `"${list}"`)}</formula1>` : min !== undefined ? `<formula1>${min}</formula1><formula2>${max}</formula2>` : "";
  return `<dataValidation ${rule} errorStyle="${strict ? "stop" : "warning"}" allowBlank="1" showInputMessage="1" showErrorMessage="1" errorTitle="Please check" error="${esc(String(hint || "This value is not expected here").slice(0, 220))}"${hint ? ` prompt="${esc(hint.slice(0, 250))}"` : ""} sqref="${ref}">${values}</dataValidation>`;
}

function sheetXml(sheet, styles, strings, first) {
  const { widths, rows, merges = [], freeze, filter, landscape, image, footer, tab, checks = [] } = sheet;
  const cols = Math.max(widths.length, 1);
  const pane = freeze && (freeze.row || freeze.col)
    ? `<pane${freeze.col ? ` xSplit="${freeze.col}"` : ""}${freeze.row ? ` ySplit="${freeze.row}"` : ""} topLeftCell="${cellName(freeze.row || 0, freeze.col || 0)}" activePane="${freeze.row && freeze.col ? "bottomRight" : freeze.row ? "bottomLeft" : "topRight"}" state="frozen"/>` : "";
  const body = rows.map((row, r) => {
    const cells = Object.keys(row.cells || {}).map(Number).sort((a, b) => a - b).map((c) => cellXml(cellName(r, c), row.cells[c], styles, strings)).join("");
    return cells || row.height ? `<row r="${r + 1}"${row.height ? ` ht="${row.height}" customHeight="1"` : ""}>${cells}</row>` : "";
  }).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr>${tab ? `<tabColor rgb="FF${tab}"/>` : ""}<pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${cellName(Math.max(rows.length - 1, 0), cols - 1)}"/><sheetViews><sheetView showGridLines="0"${first ? ' tabSelected="1"' : ""} workbookViewId="0">${pane}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${body}</sheetData>${
    filter ? `<autoFilter ref="${filter}"/>` : ""}${
    merges.length ? `<mergeCells count="${merges.length}">${merges.map((m) => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` : ""}${
    checks.length ? `<dataValidations count="${checks.length}">${checks.map(checkXml).join("")}</dataValidations>` : ""
  }<printOptions horizontalCentered="1"/><pageMargins left="0.4" right="0.4" top="0.45" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${landscape ? "landscape" : "portrait"}" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>${esc(`&L&8${(footer || "").replace(/&/g, "&&")}&C&8Page &P of &N&R&8Printed &D`)}</oddFooter></headerFooter>${image ? '<drawing r:id="rId1"/>' : ""}</worksheet>`;
}

const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const rels = (list) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map(([id, type, target]) => `<Relationship Id="${id}" Type="${type}" Target="${target}"/>`).join("")}</Relationships>`;
const EMU = 9525; // per pixel
const drawing = ({ width, height }) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>${6 * EMU}</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>${5 * EMU}</xdr:rowOff></xdr:from><xdr:ext cx="${width * EMU}" cy="${height * EMU}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo" descr="Company logo"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r="${REL}" r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${width * EMU}" cy="${height * EMU}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`;

// Excel allows 31 characters, none of []:*?/\ and no name twice
function sheetNames(sheets) {
  const used = new Set();
  return sheets.map(({ name }) => {
    const base = String(name || "Sheet").replace(/[[\]:*?/\\]/g, " ").trim().slice(0, 28) || "Sheet";
    let n = base;
    for (let i = 2; used.has(n.toLowerCase()); i++) n = `${base} ${i}`;
    used.add(n.toLowerCase());
    return n;
  });
}

/** The finished file as bytes. `CFB` is the zip writer inside the `xlsx` package. */
export function buildXlsx(sheets, { title = "", CFB }) {
  const styles = styleBook(), strings = stringTable(), names = sheetNames(sheets);
  const files = {};
  const images = [];
  sheets.forEach((sheet, i) => {
    files[`xl/worksheets/sheet${i + 1}.xml`] = sheetXml(sheet, styles, strings, i === 0);
    if (!sheet.image) return;
    const n = images.push(sheet.image);
    files[`xl/worksheets/_rels/sheet${i + 1}.xml.rels`] = rels([["rId1", `${REL}/drawing`, `../drawings/drawing${n}.xml`]]);
    files[`xl/drawings/drawing${n}.xml`] = drawing(sheet.image);
    files[`xl/drawings/_rels/drawing${n}.xml.rels`] = rels([["rId1", `${REL}/image`, `../media/image${n}.png`]]);
    files[`xl/media/image${n}.png`] = sheet.image.data;
  });
  const quoted = (i) => `'${names[i].replace(/'/g, "''")}'`;
  const range = (ref) => ref.replace(/([A-Z]+)(\d+)/g, "$$$1$$$2");
  const defined = sheets.flatMap(({ repeat, filter }, i) => [
    filter && `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">${esc(`${quoted(i)}!${range(filter)}`)}</definedName>`,
    repeat && `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">${esc(`${quoted(i)}!$${repeat[0] + 1}:$${repeat[1] + 1}`)}</definedName>`,
  ]).filter(Boolean);
  files["xl/workbook.xml"] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${REL}"><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="24000" windowHeight="12000"/></bookViews><sheets>${names.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets>${defined.length ? `<definedNames>${defined.join("")}</definedNames>` : ""}<calcPr calcId="191029"/></workbook>`;
  files["xl/_rels/workbook.xml.rels"] = rels([...names.map((_, i) => [`rId${i + 1}`, `${REL}/worksheet`, `worksheets/sheet${i + 1}.xml`]), ["rIdS", `${REL}/styles`, "styles.xml"], ["rIdT", `${REL}/sharedStrings`, "sharedStrings.xml"]]);
  files["xl/styles.xml"] = styles.xml();
  files["xl/sharedStrings.xml"] = strings.xml();
  files["_rels/.rels"] = rels([["rId1", `${REL}/officeDocument`, "xl/workbook.xml"], ["rId2", "http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties", "docProps/core.xml"]]);
  files["docProps/core.xml"] = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(title)}</dc:title><dc:creator>Edox</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`;
  const part = (path, type) => `<Override PartName="/${path}" ContentType="application/vnd.openxmlformats-${type}+xml"/>`;
  const types = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>${part("xl/workbook.xml", "officedocument.spreadsheetml.sheet.main")}${sheets.map((_, i) => part(`xl/worksheets/sheet${i + 1}.xml`, "officedocument.spreadsheetml.worksheet")).join("")}${images.map((_, i) => part(`xl/drawings/drawing${i + 1}.xml`, "officedocument.drawing")).join("")}${part("xl/styles.xml", "officedocument.spreadsheetml.styles")}${part("xl/sharedStrings.xml", "officedocument.spreadsheetml.sharedStrings")}${part("docProps/core.xml", "package.core-properties")}</Types>`;

  const zip = CFB.utils.cfb_new({ fileType: "zip" });
  const bytes = new TextEncoder();
  for (const [path, content] of [["[Content_Types].xml", types], ...Object.entries(files)]) {
    CFB.utils.cfb_add(zip, `/${path}`, typeof content === "string" ? bytes.encode(content) : content);
  }
  return new Uint8Array(CFB.write(zip, { fileType: "zip", type: "array", compression: true }));
}
