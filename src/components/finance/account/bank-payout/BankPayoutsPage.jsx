"use client";

/**
 * Bank Payouts — Finance › Accounts › Bank Payouts
 * Every payment sent to vendors through ICICI Corporate API, with the bank's answer.
 * Open a row for the full call log, Check status and (only when ICICI has no record) Resend.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, ExternalLink, Loader2, RefreshCw, X } from "lucide-react";

import DataTable from "@/components/common/DataTable";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { getLocalStorage } from "@/lib/localStorage";
import { formatAmount } from "@/helper/numberFormatter";
import { PayoutBadge, fmtTs } from "./payoutStatus";

const EP = API_ENDPOINTS.FINANCE.BANK_API;
const OPEN = ["SENDING", "PENDING", "AWAITING_BANK_APPROVAL", "UNKNOWN", "SENT"];
const FILTERS = [
  { key: "all",       label: "All" },
  { key: "open",      label: "In progress", status: OPEN.join(",") },
  { key: "attention", label: "Needs attention" },
  { key: "done",      label: "Paid", status: "CREDITED" },
  { key: "failed",    label: "Failed / returned", status: "FAILED,RETURNED" },
];

export default function BankPayoutsPage({ canEdit }) {
  const router = useRouter();
  const projectCode = getLocalStorage("projectInfo")?.projectCode || "";
  const [filter, setFilter] = useState("all");
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState({ key: null, rows: [] });
  const [openId, setOpenId] = useState(null);

  // one fetch per (filter, project, refresh); loading = the rows on hand are for another key
  const key = `${filter}|${projectCode}|${tick}`;
  useEffect(() => {
    const f = FILTERS.find((x) => x.key === filter);
    const params = new URLSearchParams();
    if (projectCode) params.set("projectCode", projectCode);
    if (f?.status) params.set("status", f.status);
    if (filter === "attention") params.set("needsAttention", "1");
    apiRequest({ url: `${EP.PAYOUTS}?${params}`, method: "GET" })
      .then((res) => setResult({ key, rows: res.data || [] }))
      .catch((e) => { toast.error(e.message || "Failed to load bank payouts"); setResult({ key, rows: [] }); });
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const load = useCallback(() => setTick((t) => t + 1), []);
  const loading = result.key !== key;
  const rows = result.rows;

  const data = useMemo(() => rows.map((p, i) => ({
    ...p,
    sl: i + 1,
    amountText: formatAmount(p.amount),
    payee: `${p.payeeName} · ${p.payeeAccount}`,
    released: `${p.releasedByName || "—"} · ${fmtTs(p.releasedAt)}`,
    note: p.attentionNote || p.message || p.bankStatus || "—",
  })), [rows]);

  const total = data.reduce((s, r) => s + (r.status === "CREDITED" ? Number(r.amount || 0) : 0), 0);
  const attention = rows.filter((r) => r.needsAttention).length;

  const columns = [
    { header: "Sl. No",     accessor: "sl",         width: "50px" },
    { header: "Payment No", accessor: "receiptNo",  width: "130px" },
    { header: "Reference",  accessor: "uniqueId",   width: "140px" },
    { header: "Mode",       accessor: "txnTypeLabel", width: "120px" },
    { header: "Payee",      accessor: "payee",      width: "220px" },
    { header: "From",       accessor: "debitBankCode", width: "110px" },
    { header: "Amount",     accessor: "amountText", width: "110px", align: "right" },
    { header: "Status",     accessor: "statusLabel", width: "190px",
      render: (r) => (
        <span className="inline-flex items-center gap-1">
          <PayoutBadge status={r.status} label={r.statusLabel} />
          {r.needsAttention && <AlertTriangle size={12} className="text-orange-500" />}
        </span>
      ) },
    { header: "UTR",        accessor: "utr",        width: "130px" },
    { header: "Released",   accessor: "released",   width: "190px" },
    { header: "Bank says",  accessor: "note",       width: "260px" },
  ];

  return (
    <div className="p-3 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button key={f.key} type="button" onClick={() => setFilter(f.key)}
            className={`px-3 py-1 text-[12px] rounded-full border ${filter === f.key
              ? "bg-[#1c3a5e] text-white border-[#1c3a5e]" : "bg-white text-gray-700 hover:bg-gray-50"}`}>
            {f.label}
            {f.key === "attention" && attention > 0 && filter !== "attention" && (
              <span className="ml-1 text-[10px] font-semibold text-orange-600">({attention})</span>
            )}
          </button>
        ))}
        <button type="button" onClick={load} className="ml-auto p-1.5 border rounded-sm hover:bg-gray-50" title="Refresh">
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      <DataTable
        columns={columns}
        data={data}
        loading={loading}
        onRowClick={(row) => setOpenId(row.id)}
      />

      <div className="text-[11px] text-gray-500">
        Paid in this list: <b className="text-gray-800">₹{formatAmount(total)}</b>
        {" · "}Accounts are posted when a payment is approved; a payout only sends the money.
        Payments are released from the Payment screen.
      </div>

      {openId && (
        <PayoutDetail
          id={openId}
          canEdit={canEdit}
          onClose={() => setOpenId(null)}
          onChanged={load}
          onOpenPayment={(pid) => router.push(`/finance-management/account/payment/${pid}`)}
        />
      )}
    </div>
  );
}

function PayoutDetail({ id, canEdit, onClose, onChanged, onOpenPayment }) {
  const [p, setP] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    apiRequest({ url: `${EP.PAYOUT}${id}`, method: "GET" })
      .then((res) => setP(res.data || null))
      .catch((e) => toast.error(e.message || "Failed to load payout"));
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const act = async (kind) => {
    if (kind === "resend" && !window.confirm(`ICICI has no record of ${p.uniqueId}. Send it again with the same reference?`)) return;
    setBusy(true);
    try {
      const res = await apiRequest({ url: `${EP.PAYOUT}${id}/${kind}`, method: "POST" });
      toast.success(`${res.data?.uniqueId}: ${res.data?.statusLabel}`);
      load(); onChanged();
    } catch (e) {
      toast.error(e.message || "Bank request failed");
    } finally {
      setBusy(false);
    }
  };

  const facts = p ? [
    ["Payment", p.receiptNo], ["Project", p.projectCode], ["Reference", p.uniqueId], ["Attempt", p.attemptNo],
    ["Mode", p.txnTypeLabel], ["Amount", `₹${formatAmount(p.amount)}`], ["From", p.debitBankCode],
    ["Payee", `${p.payeeName} · ${p.payeeAccount} · ${p.payeeIfsc}`],
    ["ICICI approval", p.workflowReqd ? "Needed in CIB" : "Not needed"], ["Environment", p.environment],
    ["UTR", p.utr || "—"], ["Bank request id", p.reqId || "—"], ["NEFT status", p.neftStatus || "—"],
    ["Released", `${p.releasedByName || "—"} · ${fmtTs(p.releasedAt)}`],
    ["Last checked", `${fmtTs(p.lastCheckedAt)} (${p.checkCount} checks)`], ["Next check", fmtTs(p.nextCheckAt)],
  ] : [];

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40" onClick={onClose}>
      <div className="bg-white rounded-sm shadow-xl w-full max-w-3xl mx-3 flex flex-col max-h-[85vh]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b bg-[#f0f4fa]">
          <span className="text-[13px] font-semibold text-[#3b6ea5] flex items-center gap-2">
            Bank payout {p?.uniqueId} {p && <PayoutBadge status={p.status} label={p.statusLabel} />}
          </span>
          <button type="button" onClick={onClose} className="p-1 hover:bg-gray-200 rounded" aria-label="Close"><X size={16} /></button>
        </div>

        {!p ? (
          <div className="flex items-center justify-center py-10 gap-2 text-gray-400">
            <Loader2 size={16} className="animate-spin" /><span className="text-[12px]">Loading…</span>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 space-y-3 text-[12px]">
            {p.needsAttention && p.attentionNote && (
              <div className="flex gap-2 p-2 rounded-sm bg-orange-50 border border-orange-200 text-orange-800">
                <AlertTriangle size={14} className="shrink-0 mt-0.5" /> {p.attentionNote}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
              {facts.map(([k, v]) => (
                <div key={k} className="flex gap-2">
                  <span className="w-[120px] shrink-0 text-gray-500">{k}</span>
                  <span className="font-medium text-gray-800 break-all">{v ?? "—"}</span>
                </div>
              ))}
            </div>
            {p.message && <div className="text-gray-600"><span className="text-gray-500">Bank message: </span>{p.message}</div>}

            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Calls to the bank</div>
              <table className="w-full border-collapse text-[11px]">
                <thead className="bg-[#1c3a5e] text-white">
                  <tr>{["When", "Call", "Result", "HTTP", "ms", "By", "Error"].map((h) => (
                    <th key={h} className="border border-[#2a4e7c] px-2 py-1 text-left font-semibold">{h}</th>
                  ))}</tr>
                </thead>
                <tbody>
                  {(p.calls || []).map((c, i) => (
                    <tr key={c.id} className={i % 2 ? "bg-[#f8fafc]" : "bg-white"}>
                      <td className="border border-[#dde] px-2 py-1 whitespace-nowrap">{fmtTs(c.createdTs)}</td>
                      <td className="border border-[#dde] px-2 py-1">{c.api}</td>
                      <td className="border border-[#dde] px-2 py-1">{c.outcome || "—"}</td>
                      <td className="border border-[#dde] px-2 py-1">{c.httpStatus ?? "—"}</td>
                      <td className="border border-[#dde] px-2 py-1">{c.durationMs ?? "—"}</td>
                      <td className="border border-[#dde] px-2 py-1">{c.userName || "system"}</td>
                      <td className="border border-[#dde] px-2 py-1">{c.error || "—"}</td>
                    </tr>
                  ))}
                  {!(p.calls || []).length && (
                    <tr><td colSpan={7} className="border border-[#dde] px-2 py-3 text-center text-gray-400 italic">No calls yet</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {p && (
          <div className="flex justify-end gap-2 px-4 py-3 border-t">
            <button type="button" onClick={() => onOpenPayment(p.billPaymentId)}
              className="px-3 py-1.5 text-[12px] border rounded-sm hover:bg-gray-50 inline-flex items-center gap-1">
              <ExternalLink size={12} /> Open payment
            </button>
            {p.canResend && canEdit && (
              <button type="button" disabled={busy} onClick={() => act("resend")}
                className="px-3 py-1.5 text-[12px] border border-orange-500 text-orange-700 rounded-sm hover:bg-orange-50 disabled:opacity-50">
                Resend (same reference)
              </button>
            )}
            {OPEN.includes(p.status) && (
              <button type="button" disabled={busy} onClick={() => act("check-status")}
                className="px-3 py-1.5 text-[12px] bg-[#1c3a5e] text-white rounded-sm hover:bg-[#2a4e7c] disabled:opacity-50 inline-flex items-center gap-1">
                <RefreshCw size={12} className={busy ? "animate-spin" : ""} /> Check with bank
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
