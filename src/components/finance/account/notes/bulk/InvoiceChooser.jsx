"use client";

/** Pick many open invoices at once: one note is started for each, here or in the Excel file. */

import { useMemo, useState } from "react";
import { FileSpreadsheet, Pencil } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import SearchableSelect from "@/components/common/SearchableSelect";
import { formatAmount } from "@/helper/numberFormatter";
import { dmy, today } from "./noteBulkFile";

const FIELD = "h-8 rounded-md border border-gray-300 bg-white px-2 text-[12.5px] outline-none focus:border-blue-500";

export default function InvoiceChooser({ options, title, party, openSite, onFill, onExcel, onClose }) {
  const [picked, setPicked] = useState(() => new Set());
  const [query, setQuery] = useState("");
  const [site, setSite] = useState(options.sites.length > 1 && options.sites.some((x) => x.code === openSite) ? openSite : "");
  const [date, setDate] = useState(today());
  const [reason, setReason] = useState("");

  const siteOptions = useMemo(() => options.sites.map((x) => ({ value: x.code, label: [x.code, x.name].filter(Boolean).join(" - ") })), [options.sites]);
  const reasonOptions = useMemo(() => options.reasons.map((r) => ({ value: r.code, label: r.name })), [options.reasons]);

  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return options.invoices.filter((i) => {
      if (site && i.site !== site) return false;
      const text = `${i.invoiceNo} ${i.partyName} ${i.partyInvoiceNo} ${i.orderNo}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }, [options.invoices, query, site]);
  const allOn = shown.length > 0 && shown.every((i) => picked.has(i.invoiceId));
  const toggle = (ids, on) => setPicked((p) => { const n = new Set(p); ids.forEach((id) => (on ? n.add(id) : n.delete(id))); return n; });
  const chosen = () => ({ invoices: options.invoices.filter((i) => picked.has(i.invoiceId)), date, reason });

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="flex max-h-[88vh] w-[min(980px,96vw)] max-w-none flex-col gap-3 sm:max-w-none">
        <DialogHeader><DialogTitle className="text-[15px]">Choose the invoices: one {title.toLowerCase()} for each</DialogTitle></DialogHeader>
        <div className="flex flex-wrap items-end gap-3 text-[11.5px] text-gray-600">
          <div className="flex w-[190px] flex-col gap-0.5">Site
            <SearchableSelect options={siteOptions} value={site} onChange={(v) => setSite(v || "")} clearLabel="All my sites" placeholder="All my sites" aria-label="Site" buttonClassName="h-8 rounded-md border-gray-300 text-[12.5px]" />
          </div>
          <label className="flex min-w-[220px] flex-1 flex-col gap-0.5">Search<input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Invoice, ${party.toLowerCase()} or order`} className={FIELD} /></label>
          <label className="flex flex-col gap-0.5">Date for all<input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={FIELD} /></label>
          <div className="flex w-[240px] flex-col gap-0.5">Reason for all
            <SearchableSelect options={reasonOptions} value={reason} onChange={(v) => setReason(v || "")} clearLabel="Choose later" placeholder="Choose later" aria-label="Reason for all" buttonClassName="h-8 rounded-md border-gray-300 text-[12.5px]" />
          </div>
        </div>
        <div className="min-h-[180px] flex-1 overflow-auto rounded border">
          <table className="w-full min-w-[720px] text-[12px]">
            <thead className="sticky top-0 bg-gray-50 text-gray-600">
              <tr>
                <th className="w-9 px-2 py-1.5"><input type="checkbox" checked={allOn} onChange={(e) => toggle(shown.map((i) => i.invoiceId), e.target.checked)} aria-label="Choose all shown" /></th>
                {["Site", "Invoice No", "Date", party, "Order No", "Remaining"].map((h, i) => <th key={h} className={`px-2 py-1.5 font-medium ${i === 5 ? "text-right" : "text-left"}`}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {shown.map((i) => (
                <tr key={i.invoiceId} onClick={() => toggle([i.invoiceId], !picked.has(i.invoiceId))} className={`cursor-pointer border-t ${picked.has(i.invoiceId) ? "bg-blue-50" : "hover:bg-gray-50"}`}>
                  <td className="px-2 py-1.5 text-center"><input type="checkbox" readOnly checked={picked.has(i.invoiceId)} aria-label={`Invoice ${i.invoiceNo}`} /></td>
                  <td className="whitespace-nowrap px-2 py-1.5">{i.site}</td>
                  <td className="whitespace-nowrap px-2 py-1.5 font-medium">{i.invoiceNo}{i.partyInvoiceNo ? <span className="ml-1 text-gray-500">({i.partyInvoiceNo})</span> : null}</td>
                  <td className="whitespace-nowrap px-2 py-1.5">{dmy(i.invoiceDate)}</td>
                  <td className="max-w-[260px] truncate px-2 py-1.5" title={i.partyName}>{i.partyName}</td>
                  <td className="max-w-[160px] truncate px-2 py-1.5" title={i.orderNo}>{i.orderNo}</td>
                  <td className="whitespace-nowrap px-2 py-1.5 text-right tabular-nums">{formatAmount(i.remaining)}</td>
                </tr>
              ))}
              {!shown.length && <tr><td colSpan={7} className="px-3 py-8 text-center text-gray-500">{options.invoices.length ? "No invoice matches" : "No approved invoice with an amount left"}</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-auto text-[12.5px] text-gray-600">{picked.size} chosen</span>
          <button type="button" disabled={!picked.size} onClick={() => onExcel(chosen())}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-green-600 px-3 text-[12.5px] font-medium text-green-700 hover:bg-green-50 disabled:opacity-40"><FileSpreadsheet size={15} /> Excel with these</button>
          <button type="button" disabled={!picked.size} onClick={() => onFill(chosen())}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-blue-600 px-3 text-[12.5px] font-medium text-white hover:bg-blue-700 disabled:opacity-40"><Pencil size={14} /> Fill in here</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
