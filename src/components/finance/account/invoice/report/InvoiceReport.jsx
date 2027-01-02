"use client";

/**
 * Report tab of Sale and Purchases: every approved tax invoice, what settled it and what remains.
 * The server filters, adds up and groups (finance/invoices/track.py), so the phone app shows the same figures.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Download } from "lucide-react";
import { toast } from "sonner";

import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import SearchSection from "@/components/common/SearchSection";
import SearchableSelect from "@/components/common/SearchableSelect";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { usePageActions } from "@/components/common/PageActionButtons";
import { API_ENDPOINTS } from "@/config/api.config";
import { formatAmount } from "@/helper/numberFormatter";
import { pdfReport } from "@/lib/printPreview";
import InvoiceTable from "./InvoiceTable";
import ReconcileTable from "./ReconcileTable";
import useReport from "./useReport";
import { Choice, Figures } from "./ui";
import { invoicesExcel, invoicesPDF, reconcileExcel, reconcilePDF } from "./exportInvoiceReport";
import { KINDS, day } from "./words";

const query = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v)).toString();

export default function InvoiceReport({ kind, projectCode, tabs }) {
  const K = KINDS[kind];
  const router = useRouter();
  const [find, setFind] = useState({ search: "", from: "", to: "" });
  const [status, setStatus] = useState("");
  const [partyId, setPartyId] = useState("");
  const [by, setBy] = useState("month");            // month | week | "" (one list)
  const [view, setView] = useState("invoices");     // invoices | reconcile
  const books = view === "reconcile";

  const url = !projectCode ? "" : books ? `${API_ENDPOINTS.FINANCE.INVOICES.RECONCILE}?${query({ type: kind, projectCode })}`
    : `${API_ENDPOINTS.FINANCE.INVOICES.TRACK}?${query({ type: kind, projectCode, ...find, status, partyId, by: by || "month" })}`;
  const { data: got, loading, failed, retry } = useReport(url);
  // the two views have different answers: never draw one with the other's
  const data = got && !!got.total === books ? got : null;

  const words = find.search.toLowerCase().split(/\s+/).filter(Boolean);
  const parties = books && data ? data.rows.filter((r) => words.every((w) => `${r.partyName} ${r.partyCode}`.toLowerCase().includes(w))) : [];
  const empty = data && (books ? !parties.length : !data.rows.length);

  // ── downloads: what is on the screen ──
  const partyName = data?.parties?.find((p) => p.id === partyId)?.name;
  const lines = [
    !books && (find.from || find.to) && `${find.from ? `From ${day(find.from)}` : ""}${find.to ? ` To ${day(find.to)}` : ""}`.trim(),
    !books && status && (status === "bank" ? "Not in bank statement" : K.status[status]), !books && partyName, find.search && `Search: ${find.search}`,
  ].filter(Boolean);
  const shown = books && data ? {
    rows: parties,
    total: Object.fromEntries(Object.keys(data.total).map((k) => [k, parties.reduce((t, r) => t + r[k], 0)])),
  } : data;
  const save = (make) => () => make({ kind, data: shown, by, lines, project: projectCode }).catch((e) => toast.error(e?.message || "Could not make the file"));
  const pdf = save(books ? reconcilePDF : invoicesPDF), excel = save(books ? reconcileExcel : invoicesExcel);
  const canSave = data && !empty && !loading;
  const actions = usePageActions({ router, onDownload: canSave ? pdfReport({ title: K.title, pdf, excel }) : undefined });

  const s = data?.summary;
  const button = "inline-flex cursor-pointer items-center gap-1 rounded-sm border border-[#6d9dc5] bg-[#e8f2ff] px-2.5 py-[3px] text-[12px] font-medium text-[#144664] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <HeaderWrapper header={<PageHeader actions={actions} />}>
      <div className="space-y-2.5 p-3">
        {tabs}
        <SearchSection onSearch={setFind} showDateRange={!books} storageKey={`${K.list}:report`} />

        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Choice label="View" value={view} onChange={setView} options={[["invoices", `${K.invoice}s`], ["reconcile", "Reconcile"]]} />
          {!books && <Choice label="Group by" value={by} onChange={setBy} options={[["month", "Monthly"], ["week", "Weekly"], ["", "All together"]]} />}
          {!books && (
            <div className="w-[240px]">
              <SearchableSelect options={[{ id: "", name: `All ${K.party.toLowerCase()}s` }, ...(data?.parties || [])]} value={partyId} onChange={(v) => setPartyId(v || "")} placeholder={`All ${K.party.toLowerCase()}s`}
                labelKey="name" valueKey="id" searchKeys={["name"]} className="text-[12px]" />
            </div>
          )}
          <div className="ml-auto flex gap-2">
            <button type="button" onClick={excel} disabled={!canSave} className={button}><Download size={13} />Excel</button>
            <button type="button" onClick={pdf} disabled={!canSave} className={button}><Download size={13} />PDF</button>
          </div>
        </div>

        {!books && data && (
          <div role="group" aria-label="Status" className="flex flex-wrap gap-x-5 gap-y-1 border-b border-gray-300 text-[13px]">
            {[["", "All", data.counts.all], ...Object.entries(K.status).map(([v, text]) => [v, text, data.counts[v]]), ["bank", "Not in bank statement", data.counts.bank]].map(([v, text, n]) => (
              <button key={v} type="button" aria-pressed={v === status} onClick={() => setStatus(v)}
                className={`-mb-px cursor-pointer border-b-2 pb-1 ${v === status ? "border-[#144664] font-semibold text-[#144664]" : "border-transparent text-gray-600 hover:text-gray-900"}`}>
                {text} <span className="tabular-nums text-gray-500">{n}</span>
              </button>
            ))}
          </div>
        )}

        {failed ? (
          <p className="border border-gray-300 py-10 text-center text-[13px] text-gray-600">
            The report could not be loaded. <button type="button" onClick={retry} className="cursor-pointer font-medium text-blue-700 underline">Try again</button>
          </p>
        ) : !data ? (loading && <div className="flex h-[260px] items-center justify-center"><EdoxMark size={32} /></div>) : (
          <div className={`space-y-2.5 transition-opacity duration-150 ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
            {!books && (
              <Figures items={[
                { label: `${s.count} ${K.invoice.toLowerCase()}${s.count === 1 ? "" : "s"}`, value: formatAmount(s.total) },
                { label: K.paid, value: formatAmount(s.paid) },
                { label: "Adjusted", value: formatAmount(s.adjusted), title: "Notes, TDS, retention and advances" },
                { label: "Waiting approval", value: formatAmount(s.waiting) },
                { label: buy(kind) ? "Remaining to pay" : "Remaining to receive", value: formatAmount(s.remaining), strong: true },
              ]} />
            )}
            {empty ? (
              <p className="border border-gray-300 py-10 text-center text-[13px] text-gray-500">
                {find.search || find.from || find.to || status || partyId ? "No invoice fits this search." : "No approved invoice in this project yet."}
              </p>
            ) : books ? <ReconcileTable rows={parties} total={shown.total} kind={kind} /> : <InvoiceTable data={data} kind={kind} by={by} />}
          </div>
        )}
      </div>
    </HeaderWrapper>
  );
}

const buy = (kind) => kind === "purchase";
