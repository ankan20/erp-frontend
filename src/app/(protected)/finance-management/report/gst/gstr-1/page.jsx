"use client";

/**
 * GSTR-1 — Finance › GST Reconciliation › GSTR-1
 * Approved sale invoices with GST are picked into the return of a month. A picked invoice belongs
 * to that month only and is not offered again. Figures and totals come from the backend.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import StepTabs from "@/components/common/StepTabs";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { usePageActions } from "@/components/common/PageActionButtons";
import { LEGACY } from "@/components/profile/DashboardOverview";
import { API_ENDPOINTS } from "@/config/api.config";
import { getfmtDisplaydate } from "@/helper/getfmtDisplayDate";
import { getPageAccess } from "@/helper/getPageAccess";
import { formatAmount } from "@/helper/numberFormatter";
import { apiRequest } from "@/lib/apiClient";

const EP = API_ENDPOINTS.FINANCE.ACCOUNTING;
const AMOUNTS = [
  ["totalInvoice", "Total Invoice"], ["taxableValue", "Taxable Value"],
  ["igst", "IGST"], ["cgst", "CGST"], ["sgst", "SGST"], ["totalGst", "Total GST"],
];
const TEXT_HEADS = ["Sl No", "Site Code", "Buyer GSTN", "Buyer Name", "Invoice Date", "Invoice No", "GST Type"];

const thisMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};
const monthName = (m) => new Date(`${m}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
// added in paise, so a long column does not drift
const sumOf = (rows, key) => rows.reduce((s, r) => s + Math.round(r[key] * 100), 0) / 100;

function InvoiceTable({ rows, totals, totalLabel, selected, onSelect, canEdit, emptyText }) {
  const open = rows.filter((r) => r.canEdit);
  const allOn = open.length > 0 && open.every((r) => selected.has(r.id));
  const toggle = (id) => {
    const next = new Set(selected);
    if (!next.delete(id)) next.add(id);
    onSelect(next);
  };
  const { th, td } = LEGACY;
  return (
    <div className={`${LEGACY.panel} max-h-[calc(100vh-230px)] overflow-auto`}>
      <table className="w-full min-w-[1180px] border-collapse text-[12px]">
        <thead className={`${LEGACY.thead} sticky top-0 z-10`}>
          <tr>
            {canEdit && (
              <th className={`${th} w-[34px] text-center`}>
                <input type="checkbox" aria-label="Select all invoices" checked={allOn} disabled={!open.length}
                  onChange={() => onSelect(new Set(allOn ? [] : open.map((r) => r.id)))} />
              </th>
            )}
            {TEXT_HEADS.map((h) => <th key={h} className={`${th} whitespace-nowrap ${h === "Sl No" ? "text-center" : "text-left"}`}>{h}</th>)}
            {AMOUNTS.map(([k, h]) => <th key={k} className={`${th} whitespace-nowrap text-right`}>{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id} className={selected.has(r.id) ? "bg-[#fff2cc]" : LEGACY.zebra(i)}>
              {canEdit && (
                <td className={`${td} text-center`}>
                  <input type="checkbox" aria-label={`Select invoice ${r.invoiceNo}`} checked={selected.has(r.id)}
                    disabled={!r.canEdit} onChange={() => toggle(r.id)} />
                </td>
              )}
              <td className={`${td} text-center tabular-nums`}>{i + 1}</td>
              <td className={`${td} whitespace-nowrap`}>{r.siteCode}</td>
              <td className={`${td} whitespace-nowrap`}>{r.buyerGstin || <span className="text-red-700">Not in master</span>}</td>
              <td className={td}>{r.buyerName || "-"}</td>
              <td className={`${td} whitespace-nowrap`}>{getfmtDisplaydate(r.invoiceDate)}</td>
              <td className={`${td} whitespace-nowrap`}>
                <Link href={`/finance-management/account/sale/${r.id}`} className="text-blue-700 hover:underline">{r.invoiceNo}</Link>
                {!r.counted && <span className="ml-1 text-red-700">({r.workflowStatus.replace(/_/g, " ")}, not in total)</span>}
              </td>
              <td className={`${td} whitespace-nowrap`}>{r.gstType || "-"}</td>
              {AMOUNTS.map(([k]) => (
                <td key={k} className={`${td} whitespace-nowrap text-right tabular-nums ${r.counted ? "" : "text-gray-500 line-through"}`}>
                  {formatAmount(r[k])}
                </td>
              ))}
            </tr>
          ))}
          {!rows.length && (
            <tr>
              <td colSpan={TEXT_HEADS.length + AMOUNTS.length + (canEdit ? 1 : 0)} className={`${td} py-10 text-center text-gray-600`}>{emptyText}</td>
            </tr>
          )}
        </tbody>
        {rows.length > 0 && (
          <tfoot className={`${LEGACY.thead} sticky bottom-0 font-bold`}>
            <tr>
              <td colSpan={TEXT_HEADS.length + (canEdit ? 1 : 0)} className={`${LEGACY.th} text-right`}>{totalLabel}</td>
              {AMOUNTS.map(([k]) => <td key={k} className={`${LEGACY.th} whitespace-nowrap text-right tabular-nums`}>{formatAmount(totals[k])}</td>)}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

function Gstr1() {
  const [month, setMonth] = useState(thisMonth);
  const [tab, setTab] = useState("month");
  const [result, setResult] = useState(null);      // { month, data } or { month, error }
  const [reload, setReload] = useState(0);
  const [selected, setSelected] = useState(() => new Set());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let live = true;
    apiRequest({ url: `${EP.GSTR1}?month=${month}` })
      .then((r) => { if (live) setResult({ month, data: r.data }); })
      .catch((err) => { if (live) setResult({ month, error: err?.message || "Failed to load GSTR-1" }); });
    return () => { live = false; };
  }, [month, reload]);

  const changeMonth = (m) => { if (m) { setMonth(m); setSelected(new Set()); } };
  const changeTab = (t) => { setTab(t); setSelected(new Set()); };

  const current = result?.month === month ? result : null;
  const data = current?.data;
  const picking = tab === "pick";
  const rows = (picking ? data?.pending : data?.rows) || [];
  const chosen = rows.filter((r) => selected.has(r.id));
  const canEdit = rows.some((r) => r.canEdit);
  const totals = picking ? Object.fromEntries(AMOUNTS.map(([k]) => [k, sumOf(chosen, k)])) : data?.totals;

  const save = async () => {
    setSaving(true);
    try {
      const r = await apiRequest({
        url: picking ? EP.GSTR1_ADD : EP.GSTR1_REMOVE,
        method: "POST",
        data: { month, saleBillIds: chosen.map((x) => x.id) },
      });
      toast.success(r.message);
      setSelected(new Set());
    } catch (err) {
      toast.error(err?.message || "Could not save");
    } finally {
      setSaving(false);
      setReload((n) => n + 1);
    }
  };

  return (
    <div className="flex flex-col gap-2 p-3">
      <div className="flex flex-wrap items-center gap-3 text-[13px]">
        <label className="flex items-center gap-2 font-semibold">
          GSTR-1 month
          <input type="month" value={month} disabled={saving} onChange={(e) => changeMonth(e.target.value)}
            className="h-[28px] border border-[#8f8f8f] bg-white px-1 font-normal" />
        </label>
        {canEdit && (
          <button type="button" onClick={save} disabled={!chosen.length || saving}
            className={`${LEGACY.bar} ml-auto inline-flex h-[28px] cursor-pointer items-center gap-1 border border-[#1f3864] px-3 text-[12px] font-semibold disabled:cursor-not-allowed disabled:opacity-50`}>
            {saving && <Loader2 size={13} className="animate-spin" />}
            {picking ? "Add" : "Remove"} {chosen.length || "selected"} {picking ? "to" : "from"} {monthName(month)}
          </button>
        )}
      </div>

      <StepTabs label="GSTR-1 lists" value={tab} onChange={changeTab} tabs={[
        { value: "month", label: `GSTR-1 of ${monthName(month)}`, count: data?.rows.length },
        { value: "pick", label: "Select invoices", count: data?.pending.length },
      ]} />

      {current?.error ? <p className="py-16 text-center text-[13px] text-red-700">{current.error}</p>
        : !data ? <div className="flex h-[260px] items-center justify-center"><EdoxMark size={32} /></div>
          : (
            <InvoiceTable rows={rows} totals={totals} selected={selected} onSelect={setSelected} canEdit={canEdit}
              totalLabel={picking ? `Selected (${chosen.length})` : `Total for ${monthName(month)}`}
              emptyText={picking
                ? `No approved GST invoice up to ${monthName(month)} is waiting to be added.`
                : `No invoice added for ${monthName(month)} yet. Pick them in the "Select invoices" tab.`} />
          )}
    </div>
  );
}

export default function Page() {
  const router = useRouter();
  const actions = usePageActions({ router });
  if (!getPageAccess({ pageCode: "gstr_1", pageType: "LIST" }).allowed) return <PageNotAvailable />;
  return (
    <HeaderWrapper header={<PageHeader actions={actions} />}>
      <Gstr1 />
    </HeaderWrapper>
  );
}
