"use client";

import { useEffect, useState } from "react";
import { useRouter }           from "next/navigation";
import { toast }               from "sonner";
import { X, Repeat }           from "lucide-react";

import { apiRequest }        from "@/lib/apiClient";
import { API_ENDPOINTS }     from "@/config/api.config";
import { formatAmount }      from "@/helper/numberFormatter";
import { getfmtDisplaydate } from "@/helper/getfmtDisplayDate";

const ordinal = (n) => {
  if (!n) return "-";
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

const periodLabel = (p) => {
  if (!p) return "-";
  const [y, m] = p.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleString("en-IN", { month: "short", year: "numeric" });
};

/**
 * Popup for a recurring Journal Voucher: its source voucher and every Draft
 * copy the system created from it. Opens from the source or from any copy.
 * Loads only when opened — the list itself does not fetch this.
 */
export default function RecurringRunsModal({ entryId, open, onClose, canEdit = false, onChanged }) {
  const router = useRouter();
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving,  setSaving]  = useState(false);

  const load = () => {
    setLoading(true);
    apiRequest({ url: `${API_ENDPOINTS.FINANCE.JOURNAL_ENTRY.RECURRING}${entryId}`, method: "GET" })
      .then((res) => setData(res.data || null))
      .catch((err) => { toast.error(err?.message || "Failed to load recurring vouchers"); onClose?.(); })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!open || !entryId) return;
    setData(null);
    load();
  }, [open, entryId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;

  const t = data?.template;

  const stopRecurring = async () => {
    if (!t || !window.confirm(`Stop monthly recurring for ${t.voucherNo}? Vouchers already created stay as they are.`)) return;
    setSaving(true);
    try {
      await apiRequest({
        url: `${API_ENDPOINTS.FINANCE.JOURNAL_ENTRY.RECURRING}${t.id}`,
        method: "PUT",
        data: { isRecurring: false },
      });
      toast.success("Recurring stopped");
      load();
      onChanged?.();
    } catch (err) {
      toast.error(err?.message || "Failed to stop recurring");
    } finally {
      setSaving(false);
    }
  };

  const open_ = (id) => { onClose?.(); router.push(`/finance-management/account/journal/${id}`); };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="bg-white rounded-md shadow-xl w-full max-w-[720px] max-h-[85vh] flex flex-col" onClick={(e) => e.stopPropagation()}>

        <div className="flex items-center justify-between px-4 py-2.5 border-b bg-[#25507a] text-white rounded-t-md">
          <div className="flex items-center gap-2 text-[14px] font-semibold">
            <Repeat size={15} /> Recurring Vouchers {t ? `— ${t.voucherNo}` : ""}
          </div>
          <button type="button" onClick={onClose} className="hover:opacity-80"><X size={18} /></button>
        </div>

        {loading || !t ? (
          <div className="p-6 text-center text-[13px] text-gray-500">Loading…</div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 px-4 py-3 border-b text-[12.5px]">
              <div>
                <div className="text-gray-500">Source Voucher</div>
                <button type="button" className="text-blue-600 hover:underline font-medium" onClick={() => open_(t.id)}>{t.voucherNo}</button>
                <div className="text-gray-500 text-[11.5px]">{getfmtDisplaydate(t.entryDate)} · ₹{formatAmount(t.amount)}</div>
              </div>
              <div>
                <div className="text-gray-500">Repeats</div>
                <div className="font-medium">
                  {t.isRecurring ? `Monthly, ${ordinal(t.recurringDay)}` : <span className="text-red-600">Stopped</span>}
                </div>
                {t.recurringEndDate && <div className="text-gray-500 text-[11.5px]">until {getfmtDisplaydate(t.recurringEndDate)}</div>}
              </div>
              <div>
                <div className="text-gray-500">Created so far</div>
                <div className="font-semibold text-[15px]">{data.count}</div>
              </div>
              <div>
                <div className="text-gray-500">Next due</div>
                <div className="font-medium">{t.nextDueDate ? getfmtDisplaydate(t.nextDueDate) : "-"}</div>
              </div>
            </div>

            <div className="overflow-auto flex-1">
              {data.runs.length === 0 ? (
                <div className="p-6 text-center text-[12.5px] text-gray-500">
                  No voucher created yet. The first one is created as Draft on the next due date.
                </div>
              ) : (
                <table className="w-full text-[12.5px]">
                  <thead className="bg-gray-50 sticky top-0">
                    <tr className="text-left text-gray-600">
                      <th className="px-3 py-1.5 border-b w-[40px]">#</th>
                      <th className="px-3 py-1.5 border-b">Voucher No</th>
                      <th className="px-3 py-1.5 border-b">Month</th>
                      <th className="px-3 py-1.5 border-b">Date</th>
                      <th className="px-3 py-1.5 border-b text-right">Amount</th>
                      <th className="px-3 py-1.5 border-b">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.runs.map((r, i) => (
                      <tr key={r.id} className={`hover:bg-blue-50 ${r.id === entryId ? "bg-amber-50" : ""}`}>
                        <td className="px-3 py-1.5 border-b text-gray-500">{i + 1}</td>
                        <td className="px-3 py-1.5 border-b">
                          <button type="button" className="text-blue-600 hover:underline" onClick={() => open_(r.id)}>{r.voucherNo}</button>
                        </td>
                        <td className="px-3 py-1.5 border-b">{periodLabel(r.period)}</td>
                        <td className="px-3 py-1.5 border-b">{getfmtDisplaydate(r.entryDate)}</td>
                        <td className="px-3 py-1.5 border-b text-right tabular-nums">
                          {formatAmount(r.amount)}
                          {r.edited && <span className="ml-1 text-[10.5px] text-amber-600" title="Amount changed from the source">edited</span>}
                        </td>
                        <td className="px-3 py-1.5 border-b">{r.workflowStatus}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="flex justify-between items-center px-4 py-2.5 border-t text-[11.5px] text-gray-500">
              <span>Each month&apos;s copy is saved as Draft — edit amount/date if needed, then submit for approval.</span>
              {canEdit && t.isRecurring && (
                <button type="button" disabled={saving} onClick={stopRecurring}
                  className="px-3 py-1 rounded border border-red-300 text-red-600 hover:bg-red-50 disabled:opacity-50 text-[12px]">
                  {saving ? "Stopping…" : "Stop Recurring"}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
