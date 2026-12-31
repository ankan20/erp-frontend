"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import { toast } from "sonner";

import OnTop           from "@/components/common/OnTop";
import AmountInput     from "@/components/common/AmountInput";
import SaveButton      from "@/components/common/SaveButton";
import SaveDraftButton from "@/components/common/SaveDraftButton";
import PMDateInput     from "@/components/project-management/common/PMDateInput";
import { apiRequest }      from "@/lib/apiClient";
import { API_ENDPOINTS }   from "@/config/api.config";
import { validateDateString } from "@/lib/dateUtils";
import { getfmtDisplaydate } from "@/helper/getfmtDisplayDate";
import { formatAmount }    from "@/helper/numberFormatter";

const API = API_ENDPOINTS.FINANCE.SALE_RECEIPT_BILLING;
const MAX_INVOICES = 50; // same limit as the server

// all sums in paise, so 0.1 + 0.2 stays 0.3
const paise  = (v) => Math.round(Number(v || 0) * 100);
const rupees = (p) => p / 100;
const typed  = (p) => (p > 0 ? String(rupees(p)) : "");
const used   = (p) => (p.loading ? 0 : paise(p.basic) + paise(p.gst));
const total  = (picks) => Object.values(picks).reduce((t, p) => t + used(p), 0);
const due    = (rows) => rows.reduce((t, r) => t + Math.max(paise(r.balanceAmount), 0), 0);

// `money` put on one invoice: basic first, then GST. "gst" / "basic" = only that part.
const fill = (p, money, part = "all") => {
  const basic = part === "gst" ? 0 : Math.max(Math.min(p.basicDue, money), 0);
  const gst   = part === "basic" ? 0 : Math.max(Math.min(p.gstDue, money - basic), 0);
  return { ...p, basic: typed(basic), gst: typed(gst) };
};

const problemOf = (p) => {
  if (p.loading) return "";
  if (paise(p.basic) > p.basicDue) return `Basic due is only ${formatAmount(rupees(p.basicDue))}`;
  if (paise(p.gst) > p.gstDue) return `GST due is only ${formatAmount(rupees(p.gstDue))}`;
  return used(p) > 0 ? "" : "Enter an amount";
};

/**
 * Tick several invoices and map them to one receipt in a single save; an invoice may be paid in part.
 * left: rupees of the receipt not mapped yet.
 */
export default function MapInvoicesDialog({ receiptId, receiptNo, receiptDate, left, projectCode, onClose, onSaved, onSingle }) {
  const [invoices, setInvoices] = useState(null); // null = loading
  const [error,    setError]    = useState("");
  const [search,   setSearch]   = useState("");
  const [date,     setDate]     = useState(receiptDate || "");
  const [picks,    setPicks]    = useState({});   // { invoiceNo: { loading } | { basicDue, gstDue, basic, gst } }
  const [saving,   setSaving]   = useState("");

  useEffect(() => {
    let live = true;
    apiRequest({ url: API.AVAILABLE_INVOICES, params: { projectCode }, method: "GET" })
      .then((res) => live && setInvoices(Array.isArray(res?.data) ? res.data : []))
      .catch((err) => live && setError(err?.message || "Failed to load invoices"));
    return () => { live = false; };
  }, [projectCode]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (invoices || []).filter((inv) => !q
      || [inv.saleBillNo, inv.saleOrderNo, inv.customerOrderNo, inv.debtorName].some((v) => String(v || "").toLowerCase().includes(q)));
  }, [invoices, search]);

  const leftPaise = paise(left);
  const rest      = leftPaise - total(picks);
  const ticked    = Object.keys(picks);
  const canTick   = (inv) => inv.receiptStatus !== "Draft";
  const tickable  = shown.filter(canTick);
  const allTicked = tickable.length > 0 && tickable.every((inv) => picks[inv.saleBillNo]);
  const clients   = new Set((invoices || []).filter((inv) => picks[inv.saleBillNo]).map((inv) => inv.debtorName || ""));
  const loading   = Object.values(picks).some((p) => p.loading);
  const ready     = ticked.length > 0 && !loading && rest >= 0 && ticked.every((no) => !problemOf(picks[no]));

  const untick = (numbers) => setPicks((old) => Object.fromEntries(Object.entries(old).filter(([no]) => !numbers.includes(no))));

  // tick: read what is due on each, then give each its due until the receipt is used up
  const tick = async (list) => {
    const numbers = list.map((inv) => inv.saleBillNo).filter((no) => !picks[no]).slice(0, Math.max(MAX_INVOICES - ticked.length, 0));
    if (!numbers.length) { toast.error(`Up to ${MAX_INVOICES} invoices can be mapped at a time`); return; }
    setPicks((old) => ({ ...old, ...Object.fromEntries(numbers.map((no) => [no, { loading: true }])) }));
    const answers = await Promise.allSettled(numbers.map((no) =>
      apiRequest({ url: API.INVOICE_LOOKUP, params: { invoiceNo: no, projectCode }, method: "GET" })));
    setPicks((old) => {
      const next = { ...old };
      numbers.forEach((no, i) => {
        if (!next[no]?.loading) return;       // unticked meanwhile
        const d = answers[i].value?.data;
        if (!d) { delete next[no]; return; }
        const row = { basicDue: due(d.items || []), gstDue: due((d.gstLines || []).filter((g) => g.isSelected)) };
        next[no] = fill(row, leftPaise - total(next));
      });
      return next;
    });
    const failed = numbers.filter((_, i) => !answers[i].value?.data);
    if (failed.length) toast.error(`Could not read invoice ${failed.join(", ")}. Tick it again.`);
  };

  const change = (no, patch) => setPicks((old) => ({ ...old, [no]: { ...old[no], ...patch } }));
  const refill = (no, part) => setPicks((old) => ({ ...old, [no]: fill(old[no], leftPaise - total(old) + used(old[no]), part) }));

  const save = async (submit) => {
    const wrongDate = date ? validateDateString(date, "Date") : "Date is required";
    if (wrongDate) { toast.error(wrongDate); return; }
    setSaving(submit ? "submit" : "draft");
    try {
      const res = await apiRequest({
        url: API.CREATE_MANY, method: "POST",
        data: {
          projectCode, receiptId: Number(receiptId), srbDate: date, submit,
          lines: ticked.map((no) => ({ invoiceNo: no, basicAmount: rupees(paise(picks[no].basic)), gstAmount: rupees(paise(picks[no].gst)) })),
        },
      });
      if (!res) return;                       // signed out meanwhile
      toast.success(`${res.message}${submit ? " and submitted" : " as draft"}`);
      onSaved();
    } catch (err) {
      toast.error(err?.message || "Failed to save", { duration: 8000 });
    } finally {
      setSaving("");
    }
  };

  const inputCls = (bad) => `h-[28px] !w-[118px] rounded-sm border px-2 text-right text-[12.5px] tabular-nums ${bad ? "border-red-500 bg-red-50 text-red-700" : "border-gray-300 bg-white"}`;
  const th = "px-2 py-2 font-semibold whitespace-nowrap";

  return (
    <OnTop>
      <div role="dialog" aria-modal="true" aria-label="Map invoices to this receipt"
        className="fixed inset-0 z-[9000] flex items-center justify-center bg-black/40 p-3">
        <div className="flex max-h-[90vh] w-full max-w-6xl flex-col rounded-xl bg-white shadow-2xl">

          <div className="flex items-start justify-between border-b border-gray-200 px-5 py-3">
            <div>
              <h2 className="text-[15px] font-semibold text-gray-800">Map Invoices to Receipt {receiptNo}</h2>
              <p className="text-[12px] text-gray-500">Tick the invoices this money is for. You can change the amounts to pay a part.</p>
            </div>
            <button type="button" onClick={onClose} disabled={!!saving} aria-label="Close" className="text-gray-400 transition hover:text-gray-600">
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-gray-100 px-5 py-2.5 text-[12.5px]">
            <div className="relative min-w-[220px] flex-1">
              <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder="Search invoice, sale order, customer order or client…"
                className="h-[30px] w-full rounded-md border border-gray-300 pl-8 pr-3 outline-none focus:border-[#3b6ea5]" />
            </div>
            <div className="flex items-center gap-2">
              <span>Date</span>
              <PMDateInput value={date} onChange={(e) => setDate(e.target.value)} className="w-[210px]" />
            </div>
          </div>

          <div className="min-h-[180px] flex-1 overflow-auto">
            {error ? (
              <p className="px-5 py-10 text-center text-[13px] text-red-600">{error}</p>
            ) : !invoices ? (
              <div className="flex justify-center py-14"><Loader2 className="h-5 w-5 animate-spin text-gray-400" /></div>
            ) : (
              <table className="erp-fields w-full min-w-[980px] border-collapse text-[12.5px]">
                <thead className="sticky top-0 z-10 bg-[#1c3a5e] text-left text-white">
                  <tr>
                    <th className="w-[38px] px-3 py-2">
                      <input type="checkbox" checked={allTicked} disabled={!tickable.length || !!saving} aria-label="Tick all"
                        onChange={() => (allTicked ? untick(tickable.map((inv) => inv.saleBillNo)) : tick(tickable))} />
                    </th>
                    <th className={th}>Invoice No</th>
                    <th className={th}>Date</th>
                    <th className={th}>Client / Sale Order</th>
                    <th className={`${th} text-right`}>Invoice Amt</th>
                    <th className={`${th} text-right`}>Due</th>
                    <th className={th}>Basic now</th>
                    <th className={th}>GST now</th>
                    <th className={`${th} text-right`}>Total now</th>
                  </tr>
                </thead>
                <tbody>
                  {!shown.length && (
                    <tr><td colSpan={9} className="py-10 text-center text-gray-400">{search ? "No invoice matches your search." : "No invoice has money due."}</td></tr>
                  )}
                  {shown.map((inv) => {
                    const no = inv.saleBillNo;
                    const p = picks[no];
                    const problem = p ? problemOf(p) : "";
                    return (
                      <tr key={inv.id} className={`border-b border-gray-100 align-top ${p ? "bg-blue-50" : canTick(inv) ? "hover:bg-gray-50" : "bg-gray-50 text-gray-400"}`}>
                        <td className="px-3 py-2">
                          <input type="checkbox" checked={!!p} disabled={!canTick(inv) || !!saving} aria-label={`Tick invoice ${no}`}
                            onChange={() => (p ? untick([no]) : tick([inv]))} />
                        </td>
                        <td className="px-2 py-2 font-semibold">
                          {no}
                          {!canTick(inv) && <div className="text-[11px] font-normal text-amber-700">Has a draft billing. Submit or delete it first.</div>}
                        </td>
                        <td className="whitespace-nowrap px-2 py-2">{inv.invoiceDate ? getfmtDisplaydate(inv.invoiceDate) : "—"}</td>
                        <td className="px-2 py-2">{inv.debtorName || "—"}<div className="text-[11px] text-gray-500">{inv.saleOrderNo || ""}</div></td>
                        <td className="px-2 py-2 text-right tabular-nums">{formatAmount(inv.totalInvoiceAmount)}</td>
                        <td className="px-2 py-2 text-right font-semibold tabular-nums">{formatAmount(inv.balanceAmount)}</td>
                        {!p ? <td colSpan={3} /> : p.loading ? (
                          <td colSpan={3} className="px-2 py-2"><Loader2 className="h-4 w-4 animate-spin text-gray-400" /></td>
                        ) : (
                          <>
                            <td className="px-2 py-1.5">
                              <AmountInput value={p.basic} disabled={!!saving} aria-label={`Basic now for ${no}`} placeholder="0.00"
                                onChange={(e) => change(no, { basic: e.target.value })} className={inputCls(paise(p.basic) > p.basicDue)} />
                              <div className="mt-0.5 text-[11px] text-gray-500 tabular-nums">of {formatAmount(rupees(p.basicDue))}</div>
                            </td>
                            <td className="px-2 py-1.5">
                              <AmountInput value={p.gst} disabled={!!saving} aria-label={`GST now for ${no}`} placeholder="0.00"
                                onChange={(e) => change(no, { gst: e.target.value })} className={inputCls(paise(p.gst) > p.gstDue)} />
                              <div className="mt-0.5 text-[11px] text-gray-500 tabular-nums">of {formatAmount(rupees(p.gstDue))}</div>
                            </td>
                            <td className="px-2 py-2 text-right tabular-nums">
                              <b>{formatAmount(rupees(used(p)))}</b>
                              <div className="mt-0.5 space-x-2 text-[11px] text-blue-700">
                                {[["all", "Full"], ["basic", "Only basic"], ["gst", "Only GST"]].map(([part, label]) => (
                                  <button key={part} type="button" disabled={!!saving} onClick={() => refill(no, part)} className="hover:underline">{label}</button>
                                ))}
                              </div>
                              {problem && <div className="text-[11px] text-red-600">{problem}</div>}
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          <div className="space-y-2 rounded-b-xl border-t border-gray-200 bg-gray-50 px-5 py-3">
            {clients.size > 1 && (
              <p className="text-[12px] text-amber-700">The ticked invoices belong to different clients. Please check that this receipt is for all of them.</p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-x-5 text-[13px] tabular-nums">
                <span>Left on receipt: <b>{formatAmount(left)}</b></span>
                <span>Ticked ({ticked.length}): <b>{formatAmount(rupees(total(picks)))}</b></span>
                <span className={rest < 0 ? "text-red-600" : "text-gray-700"}>
                  {rest < 0 ? "Too much by: " : "Still left: "}<b>{formatAmount(rupees(Math.abs(rest)))}</b>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={onSingle} disabled={!!saving} className="mr-2 text-[12px] text-blue-700 hover:underline">
                  One invoice with discount
                </button>
                <SaveDraftButton onClick={() => save(false)} loading={saving === "draft"} disabled={!ready || !!saving} />
                <SaveButton shortcut="submit" onClick={() => save(true)} loading={saving === "submit"} disabled={!ready || !!saving}
                  requireConfirmation confirmationTitle="Map and submit?"
                  confirmationMessage={`${ticked.length} billing${ticked.length === 1 ? "" : "s"} of ₹${formatAmount(rupees(total(picks)))} in total will be submitted for approval.`}>
                  Save &amp; Submit
                </SaveButton>
              </div>
            </div>
          </div>
        </div>
      </div>
    </OnTop>
  );
}
