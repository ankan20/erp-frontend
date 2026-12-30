"use client";

/**
 * Accounting Health & Reconciliation — read only.
 *
 * Recomputes the books' control figures from the documents and the central
 * ledger: ledger integrity, approved documents missing from the ledger, control
 * accounts that must clear (GRN Clearing, Docket Clearing, unbilled revenue),
 * chart-of-accounts mapping problems, and the sales / purchase pipelines
 * (order → claim → certified → invoiced → received; GRN/SRN → billed → paid).
 * Uses the Historical Posting permission (same audience).
 */

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, ChevronDown, ChevronRight } from "lucide-react";
import { toast } from "sonner";

import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { getPageAccess } from "@/helper/getPageAccess";
import { usePageActions } from "@/components/common/PageActionButtons";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";

const STATUS_STYLE = {
  ok:    { label: "OK",    cls: "bg-[#dcfce7] text-[#166534]" },
  info:  { label: "INFO",  cls: "bg-[#e0f2fe] text-[#075985]" },
  warn:  { label: "CHECK", cls: "bg-[#fef9c3] text-[#854d0e]" },
  error: { label: "ERROR", cls: "bg-[#fee2e2] text-[#991b1b]" },
};

const fmt = (v) =>
  typeof v === "number"
    ? v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : v === null || v === undefined ? "—" : String(v);

function ValueCell({ value }) {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return (
      <div className="flex flex-wrap gap-x-3 gap-y-0.5">
        {Object.entries(value).map(([k, v]) => (
          <span key={k} className="whitespace-nowrap">
            <span className="text-[#6b7280]">{k}:</span> <span className="tabular-nums">{fmt(v)}</span>
          </span>
        ))}
      </div>
    );
  }
  return <span className="tabular-nums">{fmt(value)}</span>;
}

function DetailTable({ rows }) {
  if (!rows?.length) return null;
  const cols = Object.keys(rows[0]);
  return (
    <div className="overflow-x-auto mt-1.5">
      <table className="w-full text-[11px] border border-[#e5e7eb]">
        <thead className="bg-[#f8fafc]">
          <tr>{cols.map((c) => <th key={c} className="text-left px-2 py-1 font-semibold text-[#374151]">{c}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-[#f1f5f9]">
              {cols.map((c) => <td key={c} className="px-2 py-1 tabular-nums">{fmt(r[c])}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CheckRow({ check }) {
  const [open, setOpen] = useState(false);
  const st = STATUS_STYLE[check.status] || STATUS_STYLE.info;
  const hasDetail = check.detailCount > 0;
  return (
    <div className="border-b border-[#f1f5f9] py-2">
      <div className="flex items-start gap-2 text-[12px]">
        <button
          type="button"
          onClick={() => hasDetail && setOpen((o) => !o)}
          className={`mt-[1px] ${hasDetail ? "text-[#144664]" : "text-transparent cursor-default"}`}
        >
          {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        </button>
        <span className={`px-1.5 py-[1px] text-[10px] font-bold ${st.cls}`}>{st.label}</span>
        <div className="flex-1">
          <div className="font-semibold text-[#111827]">{check.title}</div>
          <div className="text-[#374151]"><ValueCell value={check.value} /></div>
          {check.hint && check.status !== "ok" && (
            <div className="text-[11px] text-[#6b7280] mt-0.5">{check.hint}</div>
          )}
        </div>
        {hasDetail && <span className="text-[11px] text-[#6b7280]">{check.detailCount} rows</span>}
      </div>
      {open && <div className="pl-6"><DetailTable rows={check.detail} /></div>}
    </div>
  );
}

function Pipeline({ title, rows, note }) {
  if (!rows?.length) return null;
  return (
    <div className="border border-[#e5e7eb] p-2">
      <div className="text-[13px] font-bold text-[#144664]">{title}</div>
      <div className="text-[11px] text-[#6b7280] mb-1">{note}</div>
      <DetailTable rows={rows} />
    </div>
  );
}

export default function AccountingHealthCheckPage() {
  const access = getPageAccess({ pageCode: "accounting_posting_status", pageType: "LIST" });
  const router = useRouter();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest({ url: API_ENDPOINTS.FINANCE.ACCOUNTING.POSTING_AUDIT, method: "GET" });
      setData(res?.data || null);
    } catch (err) {
      toast.error(err?.message || "Failed to run the accounting health check");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);
  const actions = usePageActions({ router });

  if (!access.allowed) return <PageNotAvailable />;
  const summary = data?.summary || {};
  return (
    <HeaderWrapper header={<PageHeader actions={actions} />}>
      <div className="p-3 space-y-3">
        <div className="flex items-center justify-between border-b pb-3">
          <h2 className="text-[15px] font-bold text-[#144664]">Accounting Health &amp; Reconciliation</h2>
          <div className="flex items-center gap-2 text-[12px]">
            {["error", "warn", "info", "ok"].map((s) => (
              <span key={s} className={`px-1.5 py-[1px] font-bold ${STATUS_STYLE[s].cls}`}>
                {STATUS_STYLE[s].label} {summary[s] ?? 0}
              </span>
            ))}
            <button
              onClick={load}
              disabled={loading}
              className="flex items-center gap-1 px-2.5 py-[5px] border border-[#d1d5db] text-[#4b5563] hover:bg-[#f3f4f6]"
            >
              <RefreshCw size={12} className={loading ? "animate-spin" : ""} /> Refresh
            </button>
          </div>
        </div>

        {loading && !data ? (
          <div className="text-[12px] text-[#6b7280]">Running checks…</div>
        ) : (
          <>
            <div>{(data?.checks || []).map((c) => <CheckRow key={c.key} check={c} />)}</div>
            <Pipeline
              title="Sales pipeline (memo)"
              note="Order and claim are commercial stages. Revenue is booked when the bill is certified; the Sale Invoice then turns it into a receivable. revenue_in_ledger should equal certified."
              rows={data?.salesPipeline}
            />
            <Pipeline
              title="Purchase pipeline (memo)"
              note="Received (GRN / SRN at order rate) vs billed vs paid. Material received but not billed is the GRN accrual (GRN Clearing)."
              rows={data?.purchasePipeline}
            />
          </>
        )}
      </div>
    </HeaderWrapper>
  );
}
