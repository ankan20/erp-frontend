"use client";

/**
 * Hold certification — Uncertified Statement → Certified Bill.
 *
 * When the client later certifies work held on an approved uncertified
 * statement (amendment pending / non-BOQ / hold / incomplete), the held qty
 * is certified here: a DRAFT certified bill is created (one per claim bill)
 * with the same item, rate, GST % and CC as the original certified row, then
 * it is reviewed and submitted like any certified bill, and invoiced from
 * the Sale Invoice screen as usual.
 *
 * Accounting: on approval the bill books certified revenue and releases the
 * hold (revenue moves from Uncertified Sale to Certified Sale — total
 * unchanged). Each qty is recorded, so a hold can never be certified twice.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { BadgeCheck, ExternalLink, Loader2 } from "lucide-react";

import { apiRequest } from "@/lib/apiClient";
import { formatAmount } from "@/helper/numberFormatter";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";

const BASE = "/project-mgmt/uncertain-allocation/";
const CERT_BILL_PAGE = "/project-management/customer-billing/sale-bill-certified/";
const today = () => new Date().toISOString().slice(0, 10);
const qtyFmt = (v) => Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 4 });

const STATUS_CLS = {
  Approved: "bg-[#dcfce7] text-[#166534]",
  Draft: "bg-[#f1f5f9] text-[#475569]",
  Rejected: "bg-[#fee2e2] text-[#991b1b]",
  Cancelled: "bg-[#fee2e2] text-[#991b1b]",
};

export default function HoldCertificationPanel({ uaId }) {
  const router = useRouter();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(false);
  const [qty, setQty] = useState({});            // "lineId|field" → qty string
  const [billingDate, setBillingDate] = useState(today());
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await apiRequest({ url: `${BASE}${uaId}/certifiable`, method: "GET" });
      setData(res?.data || null);
      setError(null);
    } catch (e) {
      setError(e?.message || "Could not load hold certification");
    }
  }, [uaId]);

  useEffect(() => { if (uaId) load(); }, [uaId, load]);

  const lines = useMemo(() => data?.lines || [], [data]);
  const key = (l) => `${l.uaLineId}|${l.field}`;
  const totals = useMemo(() => lines.reduce((t, l) => ({
    held: t.held + l.heldQty * l.unitRate,
    certified: t.certified + l.certifiedQty * l.unitRate,
    available: t.available + l.availableAmount,
  }), { held: 0, certified: 0, available: 0 }), [lines]);

  const selected = lines
    .map((l) => ({ l, q: Number(qty[key(l)] || 0) }))
    .filter(({ q }) => q > 0);
  const selectedAmount = selected.reduce((s, { l, q }) => s + q * l.unitRate, 0);
  const overLimit = selected.some(({ l, q }) => q > l.availableQty + 1e-4);

  // Nothing to show for a statement with no holds, or before the feature is set up
  if (error || !data || (!lines.length && !(data.certifiedBills || []).length)) return null;

  const canCertify = data.workflowStatus === "Approved" && totals.available > 0.004;

  const openModal = () => { setQty({}); setBillingDate(today()); setNote(""); setOpen(true); };
  const fillAll = () => setQty(Object.fromEntries(lines.filter((l) => l.availableQty > 0).map((l) => [key(l), String(l.availableQty)])));

  const submit = async () => {
    if (!selected.length) { toast.error("Enter a qty to certify on at least one hold"); return; }
    if (overLimit) { toast.error("A qty is more than its available hold"); return; }
    setSaving(true);
    try {
      const res = await apiRequest({
        url: `${BASE}${uaId}/certify`,
        method: "POST",
        data: {
          billingDate, note: note || undefined,
          lines: selected.map(({ l, q }) => ({ uaLineId: l.uaLineId, field: l.field, qty: q })),
        },
      });
      const bills = res?.data?.bills || [];
      toast.success(`Draft certified bill ${bills.map((b) => b.erpNo).join(", ")} created — review and submit it`);
      setOpen(false);
      load();
      if (bills.length === 1) router.push(`${CERT_BILL_PAGE}${bills[0].id}`);
    } catch (e) {
      toast.error(e?.message || "Could not create the certified bill");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-3 mb-3 border border-[#cbd5e1] bg-white">
      <div className="flex items-center justify-between gap-3 px-3 py-2 border-b border-[#e2e8f0] bg-[#f8fafc]">
        <div>
          <div className="text-[13px] font-semibold text-[#0f172a]">Hold Certification</div>
          <div className="text-[11px] text-[#64748b]">
            Certify held work when the client accepts it — creates a draft Certified Bill, then invoice it as usual.
          </div>
        </div>
        <button
          type="button"
          onClick={openModal}
          disabled={!canCertify}
          title={data.workflowStatus !== "Approved" ? "Approve the statement first" : (!canCertify ? "No hold left to certify" : undefined)}
          className="flex items-center gap-1.5 px-3 py-[6px] text-[12px] font-medium text-white bg-[#1f2d3d] hover:bg-[#2f4256] disabled:opacity-40"
        >
          <BadgeCheck size={14} /> Certify Holds
        </button>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-1 px-3 py-2 text-[12px]">
        <span>Held: <b className="tabular-nums">{formatAmount(totals.held)}</b></span>
        <span>Certified so far: <b className="tabular-nums text-[#166534]">{formatAmount(totals.certified)}</b></span>
        <span>Still on hold: <b className="tabular-nums text-[#b45309]">{formatAmount(totals.available)}</b></span>
      </div>

      {(data.certifiedBills || []).length > 0 && (
        <div className="px-3 pb-2">
          <div className="text-[11px] font-semibold text-[#475569] mb-1">Certified bills raised from this statement</div>
          <div className="flex flex-wrap gap-2">
            {data.certifiedBills.map((b) => (
              <button key={b.id} type="button" onClick={() => router.push(`${CERT_BILL_PAGE}${b.id}`)}
                      className="flex items-center gap-1.5 px-2 py-1 border border-[#e2e8f0] text-[11.5px] hover:bg-[#f8fafc]">
                <span className="font-medium">{b.erpNo}</span>
                <span className="tabular-nums text-[#475569]">{formatAmount(b.amount)}</span>
                <span className={`px-1 text-[10px] font-semibold ${STATUS_CLS[b.workflowStatus] || "bg-[#fef9c3] text-[#854d0e]"}`}>
                  {b.workflowStatus}
                </span>
                <ExternalLink size={11} className="text-[#94a3b8]" />
              </button>
            ))}
          </div>
        </div>
      )}

      <Dialog open={open} onOpenChange={(o) => !saving && setOpen(o)}>
        <DialogContent className="max-w-[980px]">
          <DialogHeader>
            <DialogTitle>Certify held work — Statement {data.uaNo}</DialogTitle>
          </DialogHeader>

          <div className="text-[11.5px] text-[#475569] leading-relaxed">
            Enter the qty the client has now certified. A <b>draft Certified Bill</b> is created with the same item,
            rate, GST % and CC as the original certified bill. The held revenue moves to certified sale — the total does
            not change.
          </div>

          <div className="flex flex-wrap items-end gap-3 text-[12px]">
            <label className="flex flex-col gap-0.5">
              <span className="text-[#475569]">Certification date</span>
              <input type="date" value={billingDate} onChange={(e) => setBillingDate(e.target.value)}
                     className="h-[28px] border border-[#cbd5e1] px-2" />
            </label>
            <label className="flex flex-col gap-0.5 flex-1 min-w-[260px]">
              <span className="text-[#475569]">Note (optional)</span>
              <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500}
                     placeholder={`Certified from Uncertified Statement ${data.uaNo}`}
                     className="h-[28px] border border-[#cbd5e1] px-2" />
            </label>
            <button type="button" onClick={fillAll}
                    className="h-[28px] px-3 border border-[#cbd5e1] text-[#334155] hover:bg-[#f1f5f9]">
              All available
            </button>
          </div>

          <div className="border border-[#d1d5db] max-h-[52vh] overflow-auto">
            <table className="w-full text-[12px] border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="bg-[#1f2d3d] text-white text-[11px]">
                  <th className="px-2 py-[6px] text-left">Item</th>
                  <th className="px-2 py-[6px] text-left">Hold</th>
                  <th className="px-2 py-[6px] text-left">From bill</th>
                  <th className="px-2 py-[6px] text-right">Rate</th>
                  <th className="px-2 py-[6px] text-right">Held</th>
                  <th className="px-2 py-[6px] text-right">Certified</th>
                  <th className="px-2 py-[6px] text-right">Available</th>
                  <th className="px-2 py-[6px] text-right w-[120px]">Certify now</th>
                  <th className="px-2 py-[6px] text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l) => {
                  const k = key(l);
                  const q = Number(qty[k] || 0);
                  const bad = q > l.availableQty + 1e-4;
                  const none = l.availableQty <= 0;
                  return (
                    <tr key={k} className={`border-b border-[#f1f5f9] ${none ? "opacity-50" : ""}`}>
                      <td className="px-2 py-[4px]">
                        <div className="font-medium">{l.itemCode}</div>
                        <div className="text-[10.5px] text-[#64748b] max-w-[220px] truncate" title={l.itemName}>{l.itemName}</div>
                      </td>
                      <td className="px-2 py-[4px] text-[11.5px]">{l.fieldLabel}<span className="ml-1 text-[10px] text-[#94a3b8]">{l.holdCc}</span></td>
                      <td className="px-2 py-[4px] text-[11.5px]">{l.sourceBillNo || "—"}</td>
                      <td className="px-2 py-[4px] text-right tabular-nums">{formatAmount(l.unitRate)}</td>
                      <td className="px-2 py-[4px] text-right tabular-nums">{qtyFmt(l.heldQty)} {l.unit}</td>
                      <td className="px-2 py-[4px] text-right tabular-nums text-[#166534]">{qtyFmt(l.certifiedQty)}</td>
                      <td className="px-2 py-[4px] text-right tabular-nums font-medium">{qtyFmt(l.availableQty)}</td>
                      <td className="px-2 py-[4px]">
                        <div className="flex items-center gap-1 justify-end">
                          <input
                            inputMode="decimal"
                            value={qty[k] ?? ""}
                            disabled={none}
                            onChange={(e) => setQty((p) => ({ ...p, [k]: e.target.value.replace(/[^\d.]/g, "") }))}
                            placeholder="0"
                            className={`w-[70px] h-[24px] px-1.5 text-right border ${bad ? "border-red-500 text-red-600" : "border-[#cbd5e1]"}`}
                          />
                          <button type="button" disabled={none} title="Certify all available"
                                  onClick={() => setQty((p) => ({ ...p, [k]: String(l.availableQty) }))}
                                  className="text-[10.5px] px-1 border border-[#e2e8f0] hover:bg-[#f1f5f9] disabled:opacity-40">
                            All
                          </button>
                        </div>
                      </td>
                      <td className="px-2 py-[4px] text-right tabular-nums">{q > 0 ? formatAmount(q * l.unitRate) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <DialogFooter className="flex items-center justify-between gap-3 sm:justify-between">
            <div className="text-[12px] text-[#334155]">
              {selected.length} hold{selected.length === 1 ? "" : "s"} · Certified value{" "}
              <b className="tabular-nums">{formatAmount(selectedAmount)}</b> <span className="text-[#64748b]">(excl. GST)</span>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setOpen(false)} disabled={saving}
                      className="px-3 py-[6px] text-[12px] border border-[#cbd5e1] hover:bg-[#f1f5f9]">Cancel</button>
              <button type="button" onClick={submit} disabled={saving || !selected.length || overLimit}
                      className="flex items-center gap-1.5 px-3 py-[6px] text-[12px] text-white bg-[#1f2d3d] hover:bg-[#2f4256] disabled:opacity-40">
                {saving && <Loader2 size={13} className="animate-spin" />} Create Certified Bill (Draft)
              </button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
