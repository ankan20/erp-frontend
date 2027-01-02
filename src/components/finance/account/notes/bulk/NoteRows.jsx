"use client";

/** One note in the upload grid: a row for its first line with the note's own cells, and a row for each further line. */

import { Fragment, memo, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, CircleAlert, Plus, SplitSquareVertical, Trash2, X } from "lucide-react";
import { formatAmount } from "@/helper/numberFormatter";
import { lineGst, round2 } from "@/components/project-management/customer-billing/billAmounts";
import { dmy, typeLabel } from "./noteBulkFile";

const CELL = "h-[28px] w-full min-w-0 rounded border px-1.5 text-[12px] outline-none focus:ring-1 focus:ring-blue-300";
/** A text box with its border around it: the app's table style takes borders and colours off inputs in cells. */
const Field = ({ bad, small, className = "", ...props }) => (
  <span className={`block rounded border focus-within:border-blue-500 ${bad ? "border-red-500 bg-red-50" : "border-gray-300 bg-white"}`}>
    <input className={`block w-full min-w-0 px-1.5 outline-none ${small ? "h-[20px] text-[11px] text-gray-500" : "h-[26px] text-[12px]"} ${className}`} aria-invalid={!!bad} {...props} />
  </span>
);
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

function NoteRows({ note, lists, otherTitle, columns, onShared, onSite, onCell, onAddLine, onRemoveLine, onSplit, onRemove }) {
  const [more, setMore] = useState(false);
  const inv = lists.invoiceOf(note.site, note.invoiceNo) || (note.dirty ? null : note.invoice);
  const own = inv?.ccs || [];
  const wrong = (field) => note.errors.some((e) => e.field === field) && !note.dirty;
  const box = (bad) => `${CELL} ${bad ? "border-red-500 bg-red-50" : "border-gray-300 bg-white"}`;
  const moreBad = ["refNo", "refDate", "remarks"].some(wrong);
  const sums = sumsOf(note);
  const count = note.errors.length + note.rows.reduce((s, r) => s + r.errors.length, 0);
  const reasonsFor = (value) => {
    const fits = lists.reasons.filter((r) => !r.only || !inv?.nature || r.only === inv.nature || r.code === value);
    return value && !fits.some((r) => r.code === value) ? [{ code: value, name: value }, ...fits] : fits;
  };

  return (
    <tbody className={`border-t ${note.dirty ? "bg-amber-50/40" : ""}`}>
      {note.rows.map((r, i) => {
        const bad = (field) => !note.dirty && r.errors.some((e) => e.field === field);
        const first = i === 0;
        const cell = (field, props = {}) => (
          <Field value={r[field] ?? ""} onChange={(e) => onCell(note.key, i, field, e.target.value)} bad={bad(field)} small={props.small} className={props.className}
            aria-label={props.label} placeholder={props.placeholder} inputMode={props.inputMode} list={props.list} title={props.title} />
        );
        return (
          <Fragment key={r.id}>
            <tr className="align-top">
              <td className="px-1 py-1 text-[11px] leading-[28px] text-gray-400" title="Row in your file">{r.rowNo || ""}</td>
              <td className="px-1 py-1">
                {first && (
                  <select value={note.site || ""} onChange={(e) => onSite(note.key, e.target.value)} className={box(wrong("site"))} aria-label="Site">
                    <option value="">Site</option>
                    {note.site && !lists.siteOf.has(note.site) && <option value={note.site}>{note.site}</option>}
                    {lists.sites.map((x) => <option key={x.code} value={x.code} title={x.name}>{x.code}</option>)}
                  </select>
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
                    <Field value={note.invoiceNo ?? ""} onChange={(e) => onShared(note.key, "invoiceNo", e.target.value)} bad={wrong("invoiceNo")}
                      list={`nb-inv-${note.site}`} aria-label="Invoice No" placeholder="Invoice No" />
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
                <select value={r.reason || ""} onChange={(e) => onCell(note.key, i, "reason", e.target.value)} className={box(bad("reason"))} aria-label="Reason">
                  <option value="">Select reason</option>
                  {reasonsFor(r.reason).map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
                </select>
                <div className="mt-0.5">{cell("description", { label: "Description", placeholder: "Description", small: true })}</div>
              </td>
              <td className="px-1 py-1">
                {cell("ccCode", { label: "CC Code", list: "nb-ccs", placeholder: own.length === 1 ? own[0].ccCode : "CC",
                  title: r.ccName || (own.length > 1 ? `CCs of this invoice: ${own.map((c) => c.ccCode).join(", ")}` : undefined) })}
                {r.ccName && !note.dirty && <div className="truncate text-[11px] text-gray-500" title={r.ccName}>{r.ccName}</div>}
              </td>
              <td className="px-1 py-1">{cell("basic", { label: "Basic", inputMode: "decimal", placeholder: "0.00", className: "text-right tabular-nums" })}</td>
              <td className="px-1 py-1">{cell("gstPercent", { label: "GST %", inputMode: "decimal", placeholder: "auto", title: "Empty: starts as on the form", className: "text-right tabular-nums" })}</td>
              <td className="px-1 py-1">
                {first && (
                  <select value={note.gstType || ""} onChange={(e) => onShared(note.key, "gstType", e.target.value)} className={box(wrong("gstType"))} aria-label="GST Type">
                    <option value="">{inv?.gstTypes?.length ? `As invoice (${inv.gstTypes.join("+")})` : "As invoice"}</option>
                    <option value="IGST">IGST</option><option value="CGST_SGST">CGST+SGST</option>
                    {note.gstType && !["IGST", "CGST_SGST"].includes(note.gstType) && <option value={note.gstType}>{typeLabel(note.gstType)}</option>}
                  </select>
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
              <tr><td /><td colSpan={columns - 1} className="px-1 pb-1.5 text-[11.5px] font-medium text-red-600" role="alert">{note.rows.length > 1 ? `Line ${i + 1}: ` : ""}{r.errors.map((e) => e.text).join(". ")}</td></tr>
            )}
          </Fragment>
        );
      })}
      {!note.dirty && note.errors.length > 0 && (
        <tr><td /><td colSpan={columns - 1} className="px-1 pb-1.5 text-[11.5px] font-medium text-red-600" role="alert">{note.errors.map((e) => e.text).join(". ")}</td></tr>
      )}
      {!note.dirty && note.warnings.length > 0 && (
        <tr><td /><td colSpan={columns - 1} className="px-1 pb-1.5 text-[11.5px] text-amber-700" role="status">{note.warnings.join(". ")}. It can be saved, please check.</td></tr>
      )}
      {(more || (moreBad && !note.dirty)) && (
        <tr>
          <td />
          <td colSpan={columns - 1} className="px-1 pb-2">
            <div className="flex flex-wrap items-end gap-3 text-[11px] text-gray-500">
              <label className="w-[180px]">{otherTitle} No<Field value={note.refNo ?? ""} onChange={(e) => onShared(note.key, "refNo", e.target.value)} bad={wrong("refNo")} /></label>
              <label className="w-[150px]">{otherTitle} Date<Field type="date" value={iso(note.refDate)} onChange={(e) => onShared(note.key, "refDate", e.target.value)} bad={wrong("refDate")} /></label>
              <label className="min-w-[240px] flex-1">Remarks<Field value={note.remarks ?? ""} onChange={(e) => onShared(note.key, "remarks", e.target.value)} bad={wrong("remarks")} /></label>
            </div>
          </td>
        </tr>
      )}
    </tbody>
  );
}

export default memo(NoteRows);
