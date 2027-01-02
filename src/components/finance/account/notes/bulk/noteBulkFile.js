// Excel file for many debit / credit notes: the template, the corrections and reading it back.
// One row = one line of a note; rows with the same Site and Note No are one note. Here the file is only read:
// every rule is on the server (finance/invoices/note_bulk.py), the same as on the form.
import { writeStyledFile } from "@/lib/excel/styledWorkbook";

export const MAX_ROWS = 2000;
const INPUT_ROWS = 300;
const TEXT = ["site", "noteNo", "date", "invoiceNo", "ccCode", "description", "refNo", "refDate", "remarks"];   // kept exactly as typed

export const WORDS = {
  debit: { title: "Debit Note", party: "Vendor", other: "Credit Note", short: "DB" },
  credit: { title: "Credit Note", party: "Client", other: "Debit Note", short: "CN" },
};

export const columnsOf = (which) => [
  { key: "site", header: "Site", width: 11, must: true },
  { key: "noteNo", header: "Note No", width: 11, must: true },
  { key: "date", header: "Date", width: 13, must: true },
  { key: "invoiceNo", header: "Invoice No", width: 18, must: true },
  { key: "reason", header: "Reason", width: 36, must: true },
  { key: "ccCode", header: "CC Code", width: 12 },
  { key: "description", header: "Description", width: 30 },
  { key: "basic", header: "Basic", width: 14, must: true },
  { key: "gstPercent", header: "GST %", width: 9 },
  { key: "gstType", header: "GST Type", width: 13 },
  { key: "refNo", header: `${WORDS[which].other} No`, width: 17 },
  { key: "refDate", header: `${WORDS[which].other} Date`, width: 16 },
  { key: "remarks", header: "Remarks", width: 30 },
];

const plain = (s) => String(s ?? "").toLowerCase().replace(/\*/g, "").replace(/\(.*?\)/g, "").replace(/[^a-z0-9%]/g, "");
const ALIASES = (which) => {
  const [own, other] = which === "debit" ? ["debit", "credit"] : ["credit", "debit"];
  const o = other === "debit" ? "dn" : "cn", w = own === "debit" ? "dn" : "cn";
  return {
    site: ["site", "sitecode", "project", "projectcode"],
    noteNo: ["noteno", "notenumber", `${own}noteno`, `${w}no`],
    date: ["date", "entrydate", "notedate", `${own}notedate`],
    invoiceNo: ["invoiceno", "invoice", "invoicenumber", "billno", "saleinvoice", "purchaseinvoice"],
    reason: ["reason", "reasoncode"],
    ccCode: ["cccode", "cc", "costcentre"],
    description: ["description", "details", "particulars"],
    basic: ["basic", "basicamount", "amount"],
    gstPercent: ["gst%", "gstpercent", "gstrate", "gst"],
    gstType: ["gsttype"],
    refNo: [`${other}noteno`, `${o}no`],
    refDate: [`${other}notedate`, `${o}date`],
    remarks: ["remarks", "remark", "narration"],
  };
};

const pad = (n) => String(n).padStart(2, "0");
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
/** 2026-06-20 → 20-06-2026; anything else stays */
export const dmy = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || "") ? v.split("-").reverse().join("-") : v || "");
export const typeLabel = (v) => ({ CGST_SGST: "CGST+SGST" }[v] || v || "");

// ── writing ─────────────────────────────────────────────────────────────────

const guide = (which, { sites, invoices }) => {
  const w = WORDS[which], debit = which === "debit", sample = invoices[0];
  const site = sites.find((x) => x.code === sample?.site) || sites[0], other = sites.find((x) => x !== site) || site;
  const n = pad(site.next), first = debit ? "Price Difference" : "Rate Difference";
  return [
    [`${w.title.toUpperCase()} BULK UPLOAD: HOW TO FILL`],
    [""],
    [`1. Fill the '${w.title}s' sheet from row 2. One row = one line of a note.`],
    ["2. Rows with the same Site and Note No become one note. A note has one date and one invoice."],
    ["3. Choose the Site first. Then the list of Invoice No shows only the invoices of that site."],
    ["4. All notes on one invoice are added up. Together they can't be more than what is left on it, or none of them is accepted until they fit."],
    ["5. Save the file and upload it. You will see every note before anything is saved, and it is saved as Draft only."],
    [""],
    ["COLUMN", "NEEDED", "WHAT TO ENTER"],
    ["Site", "Yes", `The site code, for example ${site.code}. Only your sites on the 'Sites' sheet: there you have permission to create a ${w.title.toLowerCase()}. One file can hold notes of several sites.`],
    ["Note No", "Yes", `Type only the number: ${n} for site ${site.code} becomes ${site.prefix}${n}. The full ${site.prefix}${n} is fine too. It must be free in that site. The next free number of every site is on the 'Sites' sheet.`],
    ["Date", "Yes", "DD-MM-YYYY, for example 20-06-2026. Not before the invoice date."],
    ["Invoice No", "Yes", `The number our system gave the ${debit ? "purchase" : "sale"} invoice${sample ? `, for example ${sample.invoiceNo}` : ""}. ${
      debit ? `Not the vendor's own bill number${sample?.partyInvoiceNo ? ` (${sample.partyInvoiceNo})` : ""}. ` : ""}It must be an invoice of the same site. Copy it from the 'Invoices' sheet: only approved invoices with an amount left are there.`],
    ["Reason", "Yes", "From the list, see the 'Reasons' sheet."],
    ["CC Code", "Sometimes", "Leave it empty when the invoice has one CC: it is taken from there. Needed when the invoice has several CCs, or the reason asks for a cost CC."],
    ["Description", "No", "Text of this line."],
    ["Basic", "Yes", "Amount without GST. Only a number, more than 0."],
    ["GST %", "No", "Write 18, not 0.18. Empty: it starts as on the form (the invoice's rate, or 0 for a recovery). Write 0 for no GST."],
    ["GST Type", "No", "IGST or CGST+SGST. Empty: as on the invoice."],
    [`${w.other} No, Date`, "No", `The ${w.party.toLowerCase()}'s own ${w.other.toLowerCase()}, if there is one.`],
    ["Remarks", "No", "Remark of the whole note. The first one of a note is used."],
    [""],
    ["EXAMPLE: TWO NOTES, THE SECOND ONE WITH TWO LINES"],
    ["Site", "Note No", "Date, Invoice No, Reason, Basic, GST %"],
    [site.code, n, `20-06-2026,  ${sample?.invoiceNo || "001"},  ${first},  10000,  18`],
    [other.code, pad(other.next + (other === site ? 1 : 0)), "21-06-2026,  (an invoice of this site),  Quantity Difference,  5000,  18"],
    [other.code, pad(other.next + (other === site ? 1 : 0)), `21-06-2026,  (the same invoice),  ${first},  1200,  18`],
  ];
};

/** rows: lines to write (none: an empty template). withErrors: the corrections file. */
export async function writeNoteFile({ which, options, rows = [], withErrors = false }) {
  const XLSX = await import("xlsx");
  const columns = columnsOf(which), w = WORDS[which];
  const at = Object.fromEntries(columns.map((c, i) => [c.key, i]));
  const wb = XLSX.utils.book_new();
  const names = new Map(options.reasons.map((r) => [r.code, r.name]));
  const show = (r, k) => (k === "date" || k === "refDate" ? dmy(r[k]) : k === "reason" ? names.get(r[k]) || r[k] : k === "gstType" ? typeLabel(r[k])
    : (k === "basic" || k === "gstPercent") && /^\d+(\.\d+)?$/.test(String(r[k])) ? Number(r[k]) : r[k]) ?? "";

  const ws = XLSX.utils.aoa_to_sheet([
    [...columns.map((c) => `${c.header}${c.must ? "*" : ""}`), ...(withErrors ? ["Errors"] : [])],
    ...rows.map((r) => [...columns.map((c) => show(r, c.key)), ...(withErrors ? [r.errorText || ""] : [])]),
  ]);
  ws["!cols"] = [...columns.map((c) => ({ wch: c.width })), ...(withErrors ? [{ wch: 70 }] : [])];
  const last = Math.max(INPUT_ROWS, rows.length + 50);
  const col = (k) => XLSX.utils.encode_col(at[k]);
  const ref = (k) => `${col(k)}2:${col(k)}${last + 1}`;
  // the CCs of the invoices too: some are not in the Profit & Loss list
  const ccs = [...new Map([...options.ccs, ...options.invoices.flatMap((i) => i.ccs)].map((c) => [c.ccCode, c])).values()]
    .sort((a, b) => a.ccCode.localeCompare(b.ccCode));
  const list = (sheet, n) => (n ? `'${sheet}'!$A$2:$A$${n + 1}` : undefined);
  ws["!input"] = last;
  ws["!fmt"] = { ...Object.fromEntries(TEXT.map((k) => [at[k], "@"])), [at.basic]: "#,##0.00", [at.gstPercent]: "0.##" };
  ws["!checks"] = [
    { ref: ref("site"), list: list("Sites", options.sites.length), strict: true, hint: "Choose the site first. Only the sites where you may create this note are in the list." },
    { ref: ref("noteNo"), hint: "Only the number, for example 01. The next free number of each site is on the Sites sheet. The same number on several rows of a site is one note." },
    { ref: ref("date"), hint: "DD-MM-YYYY, for example 20-06-2026" },
    // only the invoices of the site in this row (the Invoices sheet is sorted by site)
    { ref: ref("invoiceNo"), list: options.invoices.length ? `OFFSET('Invoices'!$B$1,MATCH($${col("site")}2,'Invoices'!$A:$A,0)-1,0,COUNTIF('Invoices'!$A:$A,$${col("site")}2),1)` : undefined,
      hint: `Choose the site first, then our system's invoice number from the list${which === "debit" ? ", not the vendor's own bill number" : ""}. Details are on the Invoices sheet.` },
    { ref: ref("reason"), list: list("Reasons", options.reasons.length), strict: true, hint: "Choose the reason from the list." },
    { ref: ref("ccCode"), list: list("CC Codes", ccs.length), hint: "Empty: the CC of the invoice. Fill it when the invoice has several CCs or a cost CC is needed." },
    { ref: ref("basic"), min: 0.01, max: 99999999999, strict: true, hint: "Amount without GST, more than 0" },
    { ref: ref("gstPercent"), min: 0, max: 40, strict: true, hint: "Write 18 for 18%. Empty: as on the form. 0: no GST." },
    { ref: ref("gstType"), list: "IGST,CGST+SGST", strict: true, hint: "IGST or CGST+SGST. Empty: as on the invoice." },
    { ref: ref("refDate"), hint: "DD-MM-YYYY" },
  ].filter((c) => c.list !== undefined || c.min !== undefined || !["invoiceNo", "reason", "ccCode"].some((k) => ref(k) === c.ref));
  XLSX.utils.book_append_sheet(wb, ws, `${w.title}s`);

  const sheet = (name, head, lines, widths, text = [0]) => {
    const s = XLSX.utils.aoa_to_sheet([head, ...lines]);
    s["!cols"] = widths.map((wch) => ({ wch }));
    s["!fmt"] = Object.fromEntries(text.map((c) => [c, "@"]));
    XLSX.utils.book_append_sheet(wb, s, name);
  };
  const g = XLSX.utils.aoa_to_sheet(guide(which, options));
  g["!cols"] = [{ wch: 20 }, { wch: 12 }, { wch: 110 }];
  XLSX.utils.book_append_sheet(wb, g, "Instructions");
  const debit = which === "debit";
  sheet("Sites", ["Site", "Name", "Next free Note No", "It becomes"], options.sites.map((x) => [x.code, x.name, pad(x.next), `${x.prefix}${pad(x.next)}`]), [14, 50, 20, 24], [0, 2, 3]);
  sheet("Invoices", ["Site", "Invoice No (use this)", "Date", w.party, ...(debit ? ["Vendor's Bill No"] : []), "Order No", "Total", "Remaining", "CC", "GST %", "GST Type"],
    [...options.invoices].sort((x, y) => x.site.localeCompare(y.site)).map((i) => [i.site, String(i.invoiceNo), dmy(i.invoiceDate), i.partyName || "", ...(debit ? [i.partyInvoiceNo] : []),
      i.orderNo, i.totalAmount, i.remaining, i.ccs.map((c) => c.ccCode).join(", "), i.gstTypes.length ? i.gstRates.join(", ") : 0, i.gstTypes.join("+")]),
    [12, 22, 12, 40, ...(debit ? [18] : []), 24, 15, 15, 20, 9, 13], debit ? [0, 1, 2, 4, 5] : [0, 1, 2, 4]);
  sheet("Reasons", ["Reason", "GST % starts at", "Only for", "CC"],
    options.reasons.map((r) => [r.name, r.gst === "rate" ? "Invoice's rate" : 0, r.only ? `${r.only} invoice` : "Any invoice",
      r.account === "cost" ? "A cost CC (must be filled)" : r.account === "any" ? "Invoice's CC, or another Profit & Loss CC" : "Invoice's CC"]),
    [42, 16, 18, 42], []);
  sheet("CC Codes", ["CC Code", "CC Name"], ccs.map((c) => [c.ccCode, c.ccName || ""]), [14, 50]);

  const name = `${w.title.replace(" ", "_")}_${withErrors ? "Corrections" : "Upload"}${options.sites.length === 1 ? `_${options.sites[0].code}` : ""}.xlsx`;
  await writeStyledFile(XLSX, wb, name);
}

// ── reading ─────────────────────────────────────────────────────────────────

/** [{ rowNo (row in the file), noteNo, date, … }] of an .xlsx / .xls / .csv file. Throws with a message for the user. */
export async function readNoteFile(file, which) {
  const XLSX = await import("xlsx");
  const isCsv = /\.csv$/i.test(file?.name || "") || file?.type === "text/csv";
  if (!isCsv && !/\.(xlsx|xls|xlsm)$/i.test(file?.name || "")) throw new Error("Please choose an Excel (.xlsx, .xls) or CSV file");
  if (file.size > 10 * 1024 * 1024) throw new Error("The file is larger than 10 MB");
  let wb;
  try {
    wb = isCsv ? XLSX.read((await file.text()).replace(/^\uFEFF/, ""), { type: "string", raw: true })
      : XLSX.read(await file.arrayBuffer(), { type: "array", cellNF: true });
  } catch {
    throw new Error("The file could not be read. Open it in Excel, save it as .xlsx and try again");
  }
  const columns = columnsOf(which), aliases = ALIASES(which), w = WORDS[which];
  const mapOf = (cells) => {
    const map = {};
    cells.forEach((h, c) => {
      const key = Object.keys(aliases).find((k) => aliases[k].includes(plain(h)));
      if (key && map[key] === undefined) map[key] = c;
    });
    return map;
  };
  const sheets = [...wb.SheetNames].sort((a, b) => (plain(b) === plain(`${w.title}s`)) - (plain(a) === plain(`${w.title}s`)));
  for (const name of sheets) {
    const ws = wb.Sheets[name];
    if (!ws?.["!ref"]) continue;
    const area = XLSX.utils.decode_range(ws["!ref"]);
    const cell = (r, c) => ws[XLSX.utils.encode_cell({ r, c })];
    const row = (r) => Array.from({ length: Math.min(area.e.c, 60) + 1 }, (_, c) => cell(r, c)?.v);
    for (let h = area.s.r; h <= Math.min(area.s.r + 10, area.e.r); h++) {
      const map = mapOf(row(h));
      if (map.invoiceNo === undefined || Object.keys(map).length < 4) continue;
      const other = which === "debit" ? "creditnotes" : "debitnotes";
      if (plain(name) === other) throw new Error(`This is the file for ${w.other}s. Please use the ${w.title} template`);
      const missing = columns.filter((c) => c.must && map[c.key] === undefined).map((c) => c.header);
      if (missing.length) throw new Error(`Missing column: ${missing.join(", ")}. Please use the template`);
      const value = (r, key) => {
        const x = map[key] === undefined ? undefined : cell(r, map[key]);
        if (!x || x.v === undefined || x.v === null) return "";
        if (x.t === "e") return x.w || "#ERROR";                                   // #N/A of a broken formula: the check refuses it
        if (typeof x.v !== "number") return String(x.v).trim();
        if (key === "date" || key === "refDate") {
          const d = XLSX.SSF.parse_date_code(x.v);
          return d?.y ? `${pad(d.d)}-${pad(d.m)}-${d.y}` : String(x.v);
        }
        if (key === "gstPercent" && /%/.test(x.z || "")) return Math.round(x.v * 1e6) / 1e4;    // 18% is 0.18 in Excel
        return x.v;
      };
      const rows = [];
      for (let r = h + 1; r <= area.e.r; r++) {
        const line = { rowNo: r + 1, ...Object.fromEntries(columns.map((c) => [c.key, value(r, c.key)])) };
        if (columns.some((c) => line[c.key] !== "")) rows.push(line);
      }
      if (!rows.length) throw new Error(`There are no filled rows on the sheet '${name}'`);
      if (rows.length > MAX_ROWS) throw new Error(`${rows.length} rows are too many, at most ${MAX_ROWS} at once: split the file`);
      return rows;
    }
  }
  throw new Error(`The columns were not found. Please use the ${w.title} template: ${columns.map((c) => c.header).join(", ")}`);
}
