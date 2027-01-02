"use client";

/** One note in the upload grid: a row for its first line with the note's own cells, and a row for each further line. */

import { Fragment, memo, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, CircleAlert, Plus, SplitSquareVertical, Trash2, X } from "lucide-react";
import SearchableSelect from "@/components/common/SearchableSelect";
import ExpandableTextCell from "@/components/project-management/common/ExpandableTextCell";
import { formatAmount } from "@/helper/numberFormatter";
import { lineGst, round2 } from "@/components/project-management/customer-billing/billAmounts";
import { dmy } from "./noteBulkFile";

/** The border of a cell's field: the app's table style takes borders and colours off inputs inside cells. */
const Box = ({ bad, children }) => (
  <div className={`min-w-0 rounded border focus-within:border-blue-500 ${bad ? "border-red-500 bg-red-50" : "border-gray-300 bg-white"}`}>{children}</div>
);
const Field = ({ bad, className = "", ...props }) => (
  <Box bad={bad}><input className={`block h-[26px] w-full min-w-0 px-1.5 text-[12px] outline-none ${className}`} aria-invalid={!!bad} {...props} /></Box>
);
/** The smart select of the app. A value that is not in the list (typed in Excel) stays visible until another one is chosen. */
const Pick = ({ bad, options, value, label, ...props }) => {
  const known = !value || options.some((o) => String(o.value) === String(value));
  return (
    <Box bad={bad}>
      <SearchableSelect options={known ? options : [{ value, label: String(value) }, ...options]} value={value || ""} aria-label={label}
        buttonClassName="h-[26px] text-[12px] pl-1.5 pr-5" {...props} />
    </Box>
  );
};
/** What is wrong, in sight also when the wide table is scrolled. */
const Say = ({ children }) => <div className="sticky left-[42px] w-fit max-w-[min(1050px,calc(100vw-170px))] whitespace-normal break-words leading-snug">{children}</div>;
const Text = ({ bad, label, ...props }) => (
  <Box bad={bad}><ExpandableTextCell label={label} textSize="text-[11.5px]" className="min-h-[20px] text-gray-600" {...props} /></Box>
);
const GST_TYPES = [{ value: "IGST", label: "IGST" }, { value: "CGST_SGST", label: "CGST+SGST" }];
const INVOICE_KEYS = ["label", "partyInvoiceNo", "orderNo"];
const num = (v) => Number(String(v ?? "").replace(/,/g, "")) || 0;
const iso = (v) => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(v || "")) return v;
  const m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(v || "");
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : "";
};

export const sumsOf = (note) => {
  const basic = round2(note.rows.reduce((s, r) => s + num(r.basic), 0));
  const gst = round2(note.rows.reduce((s, r) => s + lineGst(1, num(r.basic), num(r.gstPercent)), 0));
  return note.dirty || note.totalAmount == null ? { basic, gst, total: round2(basic + gst) } : { basic: note.basicAmount, gst: note.gstAmount, total: note.totalAmount };
};

function NoteRows({ note, lists, otherTitle, columns, onShared, onSite, onInvoice, onCell, onAddLine, onRemoveLine, onSplit, onRemove }) {
  const [more, setMore] = useState(false);
  const inv = lists.invoiceOf(note.site, note.invoiceNo) || (note.dirty ? null : note.invoice);
  const own = inv?.ccs || [];
  const wrong = (field) => note.errors.some((e) => e.field === field) && !note.dirty;
  const moreBad = ["refNo", "refDate", "remarks"].some(wrong);
  const sums = sumsOf(note);
  const count = note.errors.length + note.rows.reduce((s, r) => s + r.errors.length, 0);
  const gstAsInvoice = inv?.gstTypes?.length ? `As invoice (${inv.gstTypes.join("+")})` : "As invoice";

  return (
    <tbody className={`border-t ${note.dirty ? "bg-amber-50/40" : ""}`}>
      {note.rows.map((r, i) => {
        const bad = (field) => !note.dirty && r.errors.some((e) => e.field === field);
        const first = i === 0;
        const cell = (field, props = {}) => (
          <Field value={r[field] ?? ""} onChange={(e) => onCell(note.key, i, field, e.target.value)} bad={bad(field)} className={props.className}
            aria-label={props.label} placeholder={props.placeholder} inputMode={props.inputMode} title={props.title} />
        );
        return (
          <Fragment key={r.id}>
            <tr className="align-top">
              <td className="px-1 py-1 text-[11px] leading-[28px] text-gray-400" title="Row in your file">{r.rowNo || ""}</td>
              <td className="px-1 py-1">
                {first && (
                  <Pick label="Site" options={lists.siteOptions} value={note.site} onChange={(v) => onSite(note.key, v || "")} bad={wrong("site")} placeholder="Site" />
                )}
              </td>
              <td className="px-1 py-1">
                {first && <Field value={note.noteNo ?? ""} onChange={(e) => onShared(note.key, "noteNo", e.target.value)} bad={wrong("noteNo")}
                  aria-label="Note No" title={note.fullNo || `${lists.siteOf.get(note.site)?.prefix || ""}…`} placeholder="No" />}
              </td>
              <td className="px-1 py-1">
                {first && (
                  <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-1 text-[11px] font-medium ${
                    note.dirty ? "bg-amber-100 text-amber-800" : !note.valid ? "bg-red-50 text-red-700" : note.warnings.length ? "bg-amber-50 text-amber-800" : "bg-green-50 text-green-700"}`}>
                    {note.dirty ? "Not checked" : !note.valid ? <><CircleAlert size={12} />{count} to fix</> : note.warnings.length ? <><AlertTriangle size={12} />Ready, check</> : <><CheckCircle2 size={12} />Ready</>}
                  </span>
                )}
              </td>
              <td className="px-1 py-1">
                {first && <Field type="date" value={iso(note.date)} onChange={(e) => onShared(note.key, "date", e.target.value)} bad={wrong("date")} aria-label="Date" />}
              </td>
              <td className="px-1 py-1">
                {first && (
                  <>
                    <Pick label="Invoice No" options={lists.invoicesOf(note.site)} value={inv ? inv.invoiceNo : note.invoiceNo} searchKeys={INVOICE_KEYS}
                      onChange={(v) => onInvoice(note.key, v || "")} bad={wrong("invoiceNo")} placeholder={note.site ? "Select invoice" : "Select the site first"}
                      emptyText={note.site ? "No open invoice in this site" : "Select the site first"} />
                    {inv && (
                      <div className="mt-0.5 text-[11px] leading-snug text-gray-500">
                        <div className="truncate font-medium text-gray-700" title={inv.partyName}>{inv.partyName}</div>
                        <div className="truncate" title={[inv.orderNo, inv.partyInvoiceNo].filter(Boolean).join(", ")}>
                          {dmy(inv.invoiceDate)}{inv.partyInvoiceNo ? `, bill ${inv.partyInvoiceNo}` : ""}{inv.orderNo ? `, ${inv.orderNo}` : ""}
                        </div>
                        <div className="tabular-nums">Left {formatAmount(note.dirty || !note.invoice ? inv.remaining : note.invoice.remaining)}
                          {!note.dirty && note.invoice?.after != null ? ` → ${formatAmount(note.invoice.after)}` : ""}</div>
                      </div>
                    )}
                  </>
                )}
              </td>
              <td className="px-1 py-1">
                <Pick label="Reason" options={lists.reasonsOf(inv?.nature)} value={r.reason} onChange={(v) => onCell(note.key, i, "reason", v || "")} bad={bad("reason")} placeholder="Select reason" />
                <div className="mt-0.5">
                  <Text label="Description" value={r.description || ""} onChange={(v) => onCell(note.key, i, "description", v)} bad={bad("description")} placeholder="Description" />
                </div>
              </td>
              <td className="px-1 py-1">
                <Pick label="CC Code" options={lists.ccsOf(inv, r.reason)} value={r.ccCode} onChange={(v) => onCell(note.key, i, "ccCode", v || "")} bad={bad("ccCode")}
                  clearLabel={own.length === 1 ? `From the invoice (${own[0].ccCode})` : "Empty"} placeholder={own.length === 1 ? own[0].ccCode : "Select CC"} />
                {r.ccName && !note.dirty && <div className="truncate text-[11px] text-gray-500" title={r.ccName}>{r.ccName}</div>}
              </td>
              <td className="px-1 py-1">{cell("basic", { label: "Basic", inputMode: "decimal", placeholder: "0.00", className: "text-right tabular-nums" })}</td>
              <td className="px-1 py-1">{cell("gstPercent", { label: "GST %", inputMode: "decimal", placeholder: "auto", title: "Empty: starts as on the form", className: "text-right tabular-nums" })}</td>
              <td className="px-1 py-1">
                {first && (
                  <Pick label="GST Type" options={GST_TYPES} value={note.gstType} onChange={(v) => onShared(note.key, "gstType", v || "")} bad={wrong("gstType")}
                    clearLabel={gstAsInvoice} placeholder={gstAsInvoice} />
                )}
              </td>
              <td className="px-2 py-1 text-right text-[12px] leading-[28px] tabular-nums">
                {first && <span className="font-semibold" title={`Basic ${formatAmount(sums.basic)}, GST ${formatAmount(sums.gst)}`}>{formatAmount(sums.total)}</span>}
              </td>
              <td className="whitespace-nowrap px-1 py-1 text-right">
                {first ? (
                  <>
                    <button type="button" onClick={() => onAddLine(note.key)} title="Add a line to this note" aria-label="Add a line" className="rounded p-1 text-gray-400 hover:bg-blue-50 hover:text-blue-600"><Plus size={14} /></button>
                    <button type="button" onClick={() => setMore((x) => !x)} title={`${otherTitle} no, date and remarks`} aria-label="More" aria-expanded={more}
                      className={`rounded p-1 hover:bg-gray-100 ${moreBad ? "text-red-600" : note.refNo || note.remarks ? "text-blue-600" : "text-gray-400"}`}><ChevronDown size={14} className={more ? "rotate-180" : ""} /></button>
                    <button type="button" onClick={() => onRemove(note.key)} title="Take this note out" aria-label="Take this note out" className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600"><X size={14} /></button>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={() => onSplit(note.key, i)} title="Make this line a note of its own" aria-label="Make this line a note of its own" className="rounded p-1 text-gray-400 hover:bg-blue-50 hover:text-blue-600"><SplitSquareVertical size={14} /></button>
                    <button type="button" onClick={() => onRemoveLine(note.key, i)} title="Remove this line" aria-label="Remove this line" className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={13} /></button>
                  </>
                )}
              </td>
            </tr>
            {!note.dirty && r.errors.length > 0 && (
              <tr><td /><td colSpan={columns - 1} className="px-1 pb-1.5 text-[11.5px] font-medium text-red-600" role="alert"><Say>{note.rows.length > 1 ? `Line ${i + 1}: ` : ""}{r.errors.map((e) => e.text).join(". ")}</Say></td></tr>
            )}
          </Fragment>
        );
      })}
      {!note.dirty && note.errors.length > 0 && (
        <tr><td /><td colSpan={columns - 1} className="px-1 pb-1.5 text-[11.5px] font-medium text-red-600" role="alert"><Say>{note.errors.map((e) => e.text).join(". ")}</Say></td></tr>
      )}
      {!note.dirty && note.warnings.length > 0 && (
        <tr><td /><td colSpan={columns - 1} className="px-1 pb-1.5 text-[11.5px] text-amber-700" role="status"><Say>{note.warnings.join(". ")}. It can be saved, please check.</Say></td></tr>
      )}
      {(more || (moreBad && !note.dirty)) && (
        <tr>
          <td />
          <td colSpan={columns - 1} className="px-1 pb-2">
            <div className="flex flex-wrap items-end gap-3 text-[11px] text-gray-500">
              <label className="w-[180px]">{otherTitle} No<Field value={note.refNo ?? ""} onChange={(e) => onShared(note.key, "refNo", e.target.value)} bad={wrong("refNo")} /></label>
              <label className="w-[150px]">{otherTitle} Date<Field type="date" value={iso(note.refDate)} onChange={(e) => onShared(note.key, "refDate", e.target.value)} bad={wrong("refDate")} /></label>
              <div className="min-w-[240px] flex-1">Remarks<Text label="Remarks" value={note.remarks || ""} onChange={(v) => onShared(note.key, "remarks", v)} bad={wrong("remarks")} placeholder="Remark of the whole note" /></div>
            </div>
          </td>
        </tr>
      )}
    </tbody>
  );
}

export default memo(NoteRows);
