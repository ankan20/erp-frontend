"use client";

/**
 * Held work of an approved Uncertified Statement → claimed again on a new claim bill.
 *
 * The pop-up makes a DRAFT claim bill (one per sale order) with the held quantity on its line.
 * From there it is a claim like any other: approve, certify, invoice. A draft or pending claim keeps
 * its quantity reserved; the hold accounts go down when the claim is approved. All rules are in the
 * backend (uncertain_allocation/held_work.py).
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ExternalLink, FilePlus2, Loader2 } from "lucide-react";

import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { formatAmount } from "@/helper/numberFormatter";
import { getPageAccess } from "@/helper/getPageAccess";
import { todayIndia } from "@/lib/serverTime";
import QtyInput from "@/components/common/QtyInput";
import PMInput from "@/components/project-management/common/PMInput";
import PMDateInput from "@/components/project-management/common/PMDateInput";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { lineAmount, sumOf } from "../billAmounts";

const UA = API_ENDPOINTS.PROJECT.UNCERTAIN_ALLOCATION;
const PAGE = {
  claim: "/project-management/customer-billing/sale-bill-claim/",
  certified: "/project-management/customer-billing/sale-bill-certified/",
};
const STATUS_CLS = {
  Approved: "bg-[#dcfce7] text-[#166534]",
  Draft: "bg-[#f1f5f9] text-[#475569]",
  Rejected: "bg-[#fee2e2] text-[#991b1b]",
  Cancelled: "bg-[#fee2e2] text-[#991b1b]",
};
const TH = "border border-[#2e5a72] px-2 py-1.5 font-semibold whitespace-nowrap";
const TD = "border border-gray-200 px-2 py-[4px]";

const qtyText = (v) => Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 4 });
const keyOf = (l) => `${l.uaLineId}|${l.field}`;

export default function HeldWorkPanel({ uaId, status }) {
  const router = useRouter();
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(false);
  const [qty, setQty] = useState({});            // line key → what is typed
  const [billNos, setBillNos] = useState({});    // sale order → bill no
  const [billDate, setBillDate] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const canClaim = getPageAccess({ pageCode: "sale_claim_bill", pageType: "ADD" }).allowed;

  const load = useCallback(() => (
    apiRequest({ url: `${UA.GET_BY_ID}${uaId}${UA.HOLDS}`, method: "GET" })
      .then((r) => setData(r?.data || null))
      .catch((e) => toast.error(e?.message || "Could not load the held work"))
  ), [uaId]);

  // `status`: read again when the statement gets approved on this page
  useEffect(() => { if (uaId) load(); }, [uaId, load, status]);

  const lines = useMemo(() => data?.lines || [], [data]);
  const picked = lines.filter((l) => Number(qty[keyOf(l)] || 0) > 0);
  const amountOf = (l) => lineAmount(qty[keyOf(l)], l.claimRate);
  const isOver = (l) => Number(qty[keyOf(l)] || 0) > l.availableQty + 1e-9;
  const orders = [...new Map(picked.map((l) => [l.orderNo, l.clientOrderNo || l.orderNo]))];
  const manyOrders = new Set(lines.map((l) => l.orderNo)).size > 1;

  if (!lines.length) return null;

  const held = sumOf(lines, (l) => lineAmount(l.heldQty, l.heldRate));
  const again = sumOf(lines, (l) => lineAmount(l.claimedQty, l.heldRate));
  const left = sumOf(lines, (l) => lineAmount(l.availableQty, l.heldRate));
  const approved = data.workflowStatus === "Approved";
  const anyLeft = lines.some((l) => l.availableQty > 0);

  const fillAll = () => setQty(Object.fromEntries(
    lines.filter((l) => l.availableQty > 0).map((l) => [keyOf(l), String(l.availableQty)]),
  ));
  const openDialog = () => {
    setQty({}); setBillNos({}); setNote("");
    setBillDate(todayIndia());
    setOpen(true);
  };

  const problem = !picked.length ? "Enter the quantity to claim on at least one line"
    : picked.some(isOver) ? "A quantity is more than what is still on hold"
    : !billDate ? "Bill Date is required"
    : billDate < data.uaDate ? "Bill Date cannot be before the date of this statement"
    : orders.some(([no]) => !billNos[no]?.trim()) ? "Bill No is required" : "";

  const submit = async () => {
    if (problem) { toast.error(problem); return; }
    setSaving(true);
    try {
      const res = await apiRequest({
        url: `${UA.GET_BY_ID}${uaId}${UA.CLAIM_HOLDS}`,
        method: "POST",
        data: {
          billingDate: billDate, note: note.trim(), billingNos: billNos,
          lines: picked.map((l) => ({ uaLineId: l.uaLineId, field: l.field, qty: Number(qty[keyOf(l)]) })),
        },
      });
      const bills = res?.data?.bills || [];
      toast.success(`Draft claim bill ${bills.map((b) => b.erpNo).join(", ")} created. Check it and submit it.`);
      setOpen(false);
      if (bills.length === 1) router.push(`${PAGE.claim}${bills[0].id}`);
      else load();
    } catch (e) {
      toast.error(e?.message || "Could not create the claim bill");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mx-3 mb-3 border border-gray-300 rounded-sm overflow-hidden bg-white">
      <div className="bg-[#d6e6f2] px-3 py-[6px] border-b border-gray-300 flex flex-wrap items-center gap-x-6 gap-y-1">
        <span className="text-[13px] font-semibold text-[#144664]">Held Work</span>
        <span className="text-[12px]">On this statement <b className="tabular-nums">{formatAmount(held)}</b></span>
        <span className="text-[12px]">Claimed again <b className="tabular-nums text-[#166534]">{formatAmount(again)}</b></span>
        <span className="text-[12px]">Still on hold <b className="tabular-nums text-[#b45309]">{formatAmount(left)}</b></span>
        {canClaim && (
          <button type="button" onClick={openDialog} disabled={!approved || !anyLeft}
                  title={!approved ? "The statement must be approved first" : !anyLeft ? "All held work is claimed again" : undefined}
                  className="ml-auto flex items-center gap-1.5 px-3 py-[5px] text-[12px] font-medium rounded-sm text-white bg-[#144664] hover:bg-[#1d5a80] disabled:opacity-40 disabled:cursor-not-allowed">
            <FilePlus2 size={14} /> Claim Held Work
          </button>
        )}
      </div>

      {data.bills.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 text-[12px]">
          <span className="text-[#475569]">Bills made from it:</span>
          {data.bills.map((b) => (
            <button key={b.id} type="button" onClick={() => router.push(`${PAGE[b.type]}${b.id}`)}
                    title={b.type === "claim" ? "Open the claim bill" : "Open the certified bill"}
                    className="flex items-center gap-1.5 px-2 py-1 rounded-sm border border-gray-300 hover:bg-[#f1f5f9]">
              <span className="font-medium text-blue-700">{[b.billingNo, b.erpNo].filter(Boolean).join(" - ")}</span>
              <span className="tabular-nums">{formatAmount(b.amount)}</span>
              <span className={`px-1 text-[11px] font-semibold rounded-sm ${STATUS_CLS[b.workflowStatus] || "bg-[#fef9c3] text-[#854d0e]"}`}>
                {(b.workflowStatus || "").replace("_", " ")}
              </span>
              <ExternalLink size={12} className="text-gray-400" />
            </button>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={(o) => !saving && setOpen(o)}>
        <DialogContent className="sm:max-w-[1040px] max-h-[92vh] overflow-y-auto rounded-sm">
          <DialogHeader>
            <DialogTitle className="text-[15px] font-semibold text-[#144664]">
              Claim held work again (Statement {data.uaNo})
            </DialogTitle>
          </DialogHeader>
          <p className="text-[12px] text-[#475569]">
            Makes a draft claim bill with these quantities. Submit it like any claim; when it is approved, the amount
            leaves the hold accounts and the client can certify it.
          </p>

          <div className="border border-gray-300 max-h-[46vh] overflow-auto">
            <table className="w-full min-w-[860px] text-[12px] border-collapse">
              <thead className="sticky top-0 z-10 bg-[#144664] text-white text-[11px]">
                <tr>
                  <th className={`${TH} text-center`}>BOQ Sl</th>
                  <th className={`${TH} text-left`}>Item</th>
                  <th className={`${TH} text-left`}>Reason</th>
                  <th className={`${TH} text-left`}>First claimed in</th>
                  <th className={`${TH} text-right`}>Rate</th>
                  <th className={`${TH} text-right`}>Held</th>
                  <th className={`${TH} text-right`}>Claimed again</th>
                  <th className={`${TH} text-right`}>Still on hold</th>
                  <th className={`${TH} text-right w-[110px]`}>Claim now</th>
                  <th className={`${TH} text-right`}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l, i) => {
                  const k = keyOf(l);
                  const none = l.availableQty <= 0;
                  return (
                    <tr key={k} className={`${i % 2 ? "bg-[#f7f9fc]" : "bg-white"} ${none ? "text-gray-400" : ""}`}>
                      <td className={`${TD} text-center tabular-nums`}>{l.slNo}</td>
                      <td className={TD}>
                        <div className="font-medium">{l.itemCode}</div>
                        <div className="text-[11px] text-gray-500 max-w-[220px] truncate" title={l.itemName}>{l.itemName}</div>
                      </td>
                      <td className={TD}>{l.fieldLabel}</td>
                      <td className={TD}>
                        <div>{l.claimNo || l.sourceBillNo || "—"}</div>
                        {manyOrders && <div className="text-[11px] text-gray-500">Order {l.clientOrderNo || l.orderNo}</div>}
                      </td>
                      <td className={`${TD} text-right tabular-nums`}
                          title={l.claimRate !== l.heldRate ? `Held at ${formatAmount(l.heldRate)}; the order rate is now ${formatAmount(l.claimRate)}` : undefined}>
                        {formatAmount(l.claimRate)}
                      </td>
                      <td className={`${TD} text-right tabular-nums whitespace-nowrap`}>{qtyText(l.heldQty)} {l.unit}</td>
                      <td className={`${TD} text-right tabular-nums`}>{qtyText(l.claimedQty)}</td>
                      <td className={`${TD} text-right tabular-nums font-medium`}>{qtyText(l.availableQty)}</td>
                      <td className="border border-gray-200 p-0">
                        <QtyInput value={qty[k] ?? ""} disabled={none || saving} placeholder="0"
                                  aria-label={`Quantity of ${l.itemCode} to claim now`}
                                  onChange={(e) => setQty((p) => ({ ...p, [k]: e.target.value }))}
                                  title={isOver(l) ? `Only ${qtyText(l.availableQty)} still on hold` : undefined}
                                  className={`w-full h-[30px] px-2 text-right text-[13px] outline-none ${isOver(l) ? "bg-red-50 text-red-700 ring-1 ring-inset ring-red-500" : none ? "bg-gray-100" : "bg-[#fff8f0]"}`} />
                      </td>
                      <td className={`${TD} text-right tabular-nums`}>{qty[k] > 0 ? formatAmount(amountOf(l)) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-end gap-3 text-[12px] [&_input]:border-b">
            {(orders.length ? orders : [["", ""]]).map(([no, label]) => (
              <label key={no} className="flex flex-col gap-0.5 w-[190px]">
                <span>Bill No{manyOrders && label ? ` (order ${label})` : ""} <span className="text-red-500">*</span></span>
                <PMInput value={billNos[no] || ""} disabled={!no || saving} expandable={false}
                         placeholder={no ? "Enter bill number" : "Enter a quantity first"}
                         onChange={(e) => setBillNos((p) => ({ ...p, [no]: e.target.value }))} />
              </label>
            ))}
            <label className="flex flex-col gap-0.5 w-[190px]">
              <span>Bill Date <span className="text-red-500">*</span></span>
              <PMDateInput value={billDate} onChange={(e) => setBillDate(e.target.value)} disabled={saving} label="Bill Date" />
            </label>
            <label className="flex flex-col gap-0.5 flex-1 min-w-[220px]">
              <span>Note</span>
              <PMInput value={note} onChange={(e) => setNote(e.target.value)} disabled={saving} maxLength={500} expandable={false}
                       placeholder={`Held work of Uncertified Statement ${data.uaNo} claimed again`} />
            </label>
          </div>

          <DialogFooter className="flex flex-wrap items-center gap-3 sm:justify-between">
            <div className="text-[13px]">
              Claim amount <b className="tabular-nums">{formatAmount(sumOf(picked, amountOf))}</b>{" "}
              <span className="text-gray-500">(basic, without GST)</span>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={fillAll} disabled={saving}
                      className="px-3 py-[6px] text-[12px] rounded-sm border border-gray-300 hover:bg-gray-100">Take all held work</button>
              <button type="button" onClick={() => setOpen(false)} disabled={saving}
                      className="px-3 py-[6px] text-[12px] rounded-sm border border-gray-300 hover:bg-gray-100">Cancel</button>
              <button type="button" onClick={submit} disabled={saving || !picked.length} title={problem || undefined}
                      className="flex items-center gap-1.5 px-3 py-[6px] text-[12px] font-medium rounded-sm text-white bg-[#144664] hover:bg-[#1d5a80] disabled:opacity-40">
                {saving && <Loader2 size={13} className="animate-spin" />} Create Claim Bill (Draft)
              </button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
