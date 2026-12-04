"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Landmark, RefreshCw, Send, X, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { formatAmount } from "@/helper/numberFormatter";
import { getPageAccess } from "@/helper/getPageAccess";
import { PayoutBadge, fmtTs } from "./payoutStatus";

const EP = API_ENDPOINTS.FINANCE.BANK_API;
const OPEN = ["SENDING", "PENDING", "AWAITING_BANK_APPROVAL", "UNKNOWN", "SENT"];

/**
 * "Pay through bank" on an approved Bill Payment (ICICI Corporate API).
 * Accounts are already posted at approval; this only sends the money and
 * shows every attempt. Shown to users with Bank Payouts access.
 */
export default function BankPayoutPanel({ paymentId, onChanged }) {
  const access = getPageAccess({ pageCode: "bank_payout", pageType: "EDIT" });
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [busy, setBusy] = useState(null);       // payout id / "release"

  const load = useCallback((txnType) => {
    if (!paymentId) return;
    setLoading(true);
    const q = txnType ? `?txnType=${encodeURIComponent(txnType)}` : "";
    apiRequest({ url: `${EP.RELEASE_CHECK}${paymentId}${q}`, method: "GET" })
      .then((res) => setInfo(res.data || null))
      .catch(() => setInfo(null))
      .finally(() => setLoading(false));
  }, [paymentId]);

  useEffect(() => { if (access.allowed) load(); }, [load, access.allowed]);

  if (!access.allowed || !info) return null;
  const hasAttempts = (info.payouts || []).length > 0;
  // only for approved Bank payments (or ones that already went to the bank)
  if (!hasAttempts && (info.workflowStatus !== "Approved" || (info.paymentMode || "").toLowerCase() !== "bank")) return null;

  const act = async (p, kind) => {
    setBusy(p.id);
    try {
      const url = `${EP.PAYOUT}${p.id}/${kind}`;
      const res = await apiRequest({ url, method: "POST" });
      toast.success(`${res.data?.uniqueId}: ${res.data?.statusLabel}`);
      load();
      onChanged?.();
    } catch (e) {
      toast.error(e.message || "Bank request failed");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="border rounded-sm p-2">
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <Landmark size={14} className="text-[#3b6ea5]" />
        <span className="text-[12px] font-semibold text-gray-700 mr-auto">
          Pay through bank (ICICI)
          {info.environment && info.environment !== "LIVE" && (
            <span className="ml-2 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-100 text-amber-700">
              {info.environment === "SV" ? "SANDBOX" : info.environment} — no real money
            </span>
          )}
        </span>
        {loading && <Loader2 size={13} className="animate-spin text-gray-400" />}
        {info.canRelease ? (
          <button type="button" onClick={() => setDialog(true)}
            className="px-3 py-1 text-[12px] bg-[#1c3a5e] text-white rounded-sm hover:bg-[#2a4e7c] flex items-center gap-1">
            <Send size={12} /> Release to bank
          </button>
        ) : null}
      </div>

      {!info.canRelease && !(info.payouts || []).some((p) => !["FAILED", "RETURNED"].includes(p.status)) && (
        <ul className="mb-2 text-[11px] text-gray-600 list-disc pl-5 space-y-0.5">
          {(info.problems || []).map((m) => <li key={m}>{m}</li>)}
        </ul>
      )}

      {hasAttempts ? (
        <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-[11px]">
          <thead className="bg-[#1c3a5e] text-white">
            <tr>
              {["#", "Reference", "Mode", "Amount", "Status", "UTR", "Released", "Bank says", ""].map((h) => (
                <th key={h} className={`border border-[#2a4e7c] px-2 py-1 font-semibold ${h === "Amount" ? "text-right" : "text-left"}`}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {info.payouts.map((p, i) => (
              <tr key={p.id} className={i % 2 ? "bg-[#f8fafc]" : "bg-white"}>
                <td className="border border-[#dde] px-2 py-1">{p.attemptNo}</td>
                <td className="border border-[#dde] px-2 py-1 font-mono">{p.uniqueId}</td>
                <td className="border border-[#dde] px-2 py-1">{p.txnTypeLabel}</td>
                <td className="border border-[#dde] px-2 py-1 text-right tabular-nums">{formatAmount(p.amount)}</td>
                <td className="border border-[#dde] px-2 py-1">
                  <PayoutBadge status={p.status} label={p.statusLabel} />
                  {p.needsAttention && <AlertTriangle size={12} className="inline ml-1 text-orange-500" title={p.attentionNote || ""} />}
                </td>
                <td className="border border-[#dde] px-2 py-1 font-mono">{p.utr || "—"}</td>
                <td className="border border-[#dde] px-2 py-1 whitespace-nowrap">{p.releasedByName} · {fmtTs(p.releasedAt)}</td>
                <td className="border border-[#dde] px-2 py-1 max-w-[260px]">
                  <div className="truncate" title={[p.message, p.attentionNote].filter(Boolean).join(" — ")}>
                    {p.attentionNote || p.message || p.bankStatus || "—"}
                  </div>
                </td>
                <td className="border border-[#dde] px-2 py-1 whitespace-nowrap">
                  {OPEN.includes(p.status) && (
                    <button type="button" disabled={busy === p.id} onClick={() => act(p, "check-status")}
                      className="text-[11px] text-[#3b6ea5] hover:underline inline-flex items-center gap-1 disabled:opacity-50">
                      <RefreshCw size={11} className={busy === p.id ? "animate-spin" : ""} /> Check
                    </button>
                  )}
                  {p.canResend && !access.disabled && (
                    <button type="button" disabled={busy === p.id}
                      onClick={() => { if (window.confirm(`ICICI has no record of ${p.uniqueId}. Send it again with the same reference?`)) act(p, "resend"); }}
                      className="ml-2 text-[11px] text-orange-700 hover:underline disabled:opacity-50">
                      Resend
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      ) : (
        info.canRelease && <div className="text-[11px] text-gray-400 italic">Not sent to the bank yet</div>
      )}

      {dialog && (
        <ReleaseDialog
          info={info}
          paymentId={paymentId}
          onClose={() => setDialog(false)}
          onDone={() => { setDialog(false); load(); onChanged?.(); }}
        />
      )}
    </div>
  );
}

function ReleaseDialog({ info, paymentId, onClose, onDone }) {
  const [txnType, setTxnType] = useState(info.suggestedTxnType || info.txnType || "IFS");
  const [checks, setChecks] = useState({});      // txnType -> release-check answer for that mode
  const [sending, setSending] = useState(false);
  const check = txnType === info.txnType ? info : (checks[txnType] || { ...info, canRelease: false, problems: [] });

  useEffect(() => {
    if (txnType === info.txnType || checks[txnType]) return;
    apiRequest({ url: `${EP.RELEASE_CHECK}${paymentId}?txnType=${txnType}`, method: "GET" })
      .then((res) => setChecks((c) => ({ ...c, [txnType]: res.data || info })))
      .catch(() => {});
  }, [txnType]); // eslint-disable-line react-hooks/exhaustive-deps

  const send = async () => {
    setSending(true);
    try {
      const res = await apiRequest({ url: `${EP.RELEASE}${paymentId}`, method: "POST", data: { txnType } });
      const p = res.data || {};
      if (p.status === "FAILED") toast.error(`Bank refused ${p.uniqueId}: ${p.message || p.statusLabel}`);
      else toast.success(`${p.uniqueId}: ${p.statusLabel}`);
      onDone();
    } catch (e) {
      toast.error(e.message || "Release failed");
      setSending(false);
    }
  };

  const rows = [
    ["Payment", `${check.receiptNo} · ${check.projectCode}`],
    ["Amount", `₹ ${formatAmount(check.amount)}`],
    ["From", `${check.debitBankCode || "—"} (${check.debitAccount || "—"})`],
    ["To", `${check.payeeName || "—"} · A/c ${check.payeeAccount || "—"} · ${check.payeeIfsc || "—"}`],
    ["ICICI approval", check.workflowReqd ? "A checker must approve it in ICICI CIB before money moves" : "Not needed — money moves at once"],
  ];

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40" onClick={sending ? undefined : onClose}>
      <div className="bg-white rounded-sm shadow-xl w-full max-w-lg mx-3" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b bg-[#f0f4fa]">
          <span className="text-[13px] font-semibold text-[#3b6ea5]">Release payment to bank</span>
          <button type="button" onClick={onClose} disabled={sending} className="p-1 hover:bg-gray-200 rounded" aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <div className="p-4 space-y-3 text-[12px]">
          <table className="w-full">
            <tbody>
              {rows.map(([k, v]) => (
                <tr key={k}>
                  <td className="py-1 pr-3 text-gray-500 whitespace-nowrap align-top">{k}</td>
                  <td className="py-1 font-medium text-gray-800">{v}</td>
                </tr>
              ))}
              <tr>
                <td className="py-1 pr-3 text-gray-500">Mode</td>
                <td className="py-1">
                  <select value={txnType} onChange={(e) => setTxnType(e.target.value)} disabled={sending}
                    className="h-[28px] border rounded-sm px-2 text-[12px]">
                    {(info.txnTypes || []).map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}{t.value === info.suggestedTxnType ? " (suggested)" : ""}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            </tbody>
          </table>

          {!check.canRelease && (
            <ul className="text-[11px] text-red-600 list-disc pl-5 space-y-0.5">
              {(check.problems || []).map((m) => <li key={m}>{m}</li>)}
            </ul>
          )}
          <p className="text-[11px] text-gray-500">
            The payment is already posted to accounts. This sends the money; the UTR is filled in when the bank confirms.
            A failed transfer changes nothing and can be released again.
          </p>
        </div>
        <div className="flex justify-end gap-2 px-4 py-3 border-t">
          <button type="button" onClick={onClose} disabled={sending}
            className="px-3 py-1.5 text-[12px] border rounded-sm hover:bg-gray-50">Cancel</button>
          <button type="button" onClick={send} disabled={sending || !check.canRelease}
            className="px-3 py-1.5 text-[12px] bg-[#1c3a5e] text-white rounded-sm hover:bg-[#2a4e7c] disabled:opacity-50 flex items-center gap-1">
            {sending ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
            Send ₹ {formatAmount(check.amount)}
          </button>
        </div>
      </div>
    </div>
  );
}
