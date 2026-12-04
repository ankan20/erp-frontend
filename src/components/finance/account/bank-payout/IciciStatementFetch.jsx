"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CloudDownload, Loader2, Wallet } from "lucide-react";

import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { formatAmount } from "@/helper/numberFormatter";

const EP = API_ENDPOINTS.FINANCE.BANK_API;
const iso = (d) => d.toISOString().slice(0, 10);
const dmy = (s) => s.split("-").reverse().join("-");      // yyyy-mm-dd → dd-mm-yyyy

/**
 * Fetch the statement straight from ICICI (Corporate API) for an account with
 * "Pay through ICICI API" on. New lines go in like an import; payouts found in
 * the lines are mapped to their payments, money coming back cancels the payment.
 */
export default function IciciStatementFetch({ account, onFetched }) {
  const today = new Date();
  const [from, setFrom] = useState(iso(new Date(today.getTime() - 6 * 86400000)));
  const [to, setTo] = useState(iso(today));
  const [busy, setBusy] = useState(null);
  const [result, setResult] = useState(null);
  const [balance, setBalance] = useState(null);

  if (!account?.cibEnabled) return null;

  const fetchNow = async () => {
    setBusy("fetch");
    setResult(null);
    try {
      const res = await apiRequest({
        url: EP.STATEMENT_FETCH, method: "POST",
        data: { bankCashId: account.id, fromDate: dmy(from), toDate: dmy(to) },
      });
      setResult(res.data || null);
      toast.success(res.data?.message || "Statement fetched");
      onFetched?.();
    } catch (e) {
      toast.error(e.message || "Could not fetch the statement");
    } finally {
      setBusy(null);
    }
  };

  const getBalance = async () => {
    setBusy("balance");
    try {
      const res = await apiRequest({ url: `${EP.BALANCE}${account.id}`, method: "GET" });
      setBalance(res.data?.balance);
    } catch (e) {
      toast.error(e.message || "Could not get the balance");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-3 space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        <span className="text-[12.5px] font-medium text-gray-800 mr-auto">Fetch from ICICI (no file needed)</span>
        <label className="text-[11.5px] text-gray-500">From
          <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)}
            className="block h-8 px-2 border rounded text-[12.5px] bg-white" />
        </label>
        <label className="text-[11.5px] text-gray-500">To
          <input type="date" value={to} min={from} max={iso(today)} onChange={(e) => setTo(e.target.value)}
            className="block h-8 px-2 border rounded text-[12.5px] bg-white" />
        </label>
        <button type="button" onClick={fetchNow} disabled={!!busy}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-blue-600 text-white text-[12.5px] font-medium hover:bg-blue-700 disabled:opacity-50">
          {busy === "fetch" ? <Loader2 className="w-4 h-4 animate-spin" /> : <CloudDownload className="w-4 h-4" />} Fetch statement
        </button>
        <button type="button" onClick={getBalance} disabled={!!busy}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border bg-white text-gray-700 text-[12.5px] hover:bg-gray-50 disabled:opacity-50">
          {busy === "balance" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wallet className="w-4 h-4" />}
          {balance != null ? `₹${formatAmount(balance)}` : "Balance"}
        </button>
      </div>
      {result && (
        <div className="text-[12px] text-gray-700 space-y-0.5">
          <div>{result.message}</div>
          {(result.problems || []).map((p) => <div key={p} className="text-amber-700">{p}</div>)}
          {(result.errors || []).length > 0 && (
            <div className="text-red-600">
              {result.errors.length} line(s) not imported: {result.errors.slice(0, 3).map((e) => `row ${e.rowNo}: ${e.errors.join(", ")}`).join(" · ")}
            </div>
          )}
        </div>
      )}
      <p className="text-[11px] text-gray-500">
        At most 92 days at a time. Lines already imported are skipped. Use either this or Excel upload for an account, not both for the same days.
      </p>
    </div>
  );
}
