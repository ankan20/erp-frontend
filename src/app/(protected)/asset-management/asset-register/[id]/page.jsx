"use client";

// One Asset Code in the selected project: its batches (where each came from),
// tagged units and movement history. [id] is the asset code.

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";

import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { getPageActions } from "@/components/common/PageActionButtons";
import { getPageAccess } from "@/helper/getPageAccess";
import { apiRequest } from "@/lib/apiClient";
import AssetLedgerTable from "@/components/assetmanagement/register/AssetLedgerTable";
import {
  AM, AM_PATHS, BUCKET_LABEL, BUCKET_STYLE, Pill, TRACKING_LABEL, qty, sourceHref, tdCls, thCls, useProjectCode,
} from "@/lib/assetMgmt";

const TABS = [
  { key: "batches", label: "Batches" },
  { key: "units", label: "Units" },
  { key: "ledger", label: "Movements" },
];

export default function Page() {
  const router = useRouter();
  const { id } = useParams();
  const assetCode = decodeURIComponent(id);
  const access = getPageAccess({ pageCode: "am_asset_register", pageType: "LIST" });
  const tagAccess = getPageAccess({ pageCode: "am_tag_units", pageType: "LIST" });
  const projectCode = useProjectCode();
  const [tab, setTab] = useState("batches");
  const [summary, setSummary] = useState(null);
  const [batches, setBatches] = useState([]);
  const [units, setUnits] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!projectCode || !access.allowed) return;
    const q = `projectCode=${projectCode}&assetCode=${encodeURIComponent(assetCode)}`;
    Promise.all([
      apiRequest({ url: `${AM.REGISTER}?projectCode=${projectCode}` }),
      apiRequest({ url: `${AM.BATCHES}?${q}` }),
      apiRequest({ url: `${AM.UNITS}?${q}` }),
      apiRequest({ url: `${AM.LEDGER}?${q}` }),
    ])
      .then(([reg, b, u, l]) => {
        setSummary((reg.data || []).find((r) => r.assetCode === assetCode) || null);
        setBatches(b.data || []);
        setUnits(u.data || []);
        setLedger(l.data || []);
      })
      .catch((e) => toast.error(e.message || "Failed to load"))
      .finally(() => setLoading(false));
  }, [projectCode, assetCode]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!access.allowed) return <PageNotAvailable />;

  const head = summary || batches[0] || {};
  const individual = (head.trackingMode || "") === "INDIVIDUAL";

  return (
    <HeaderWrapper header={<PageHeader actions={getPageActions({ router })} />}>
      {loading ? (
        <div className="flex h-[300px] items-center justify-center"><EdoxMark size={32} /></div>
      ) : (
        <div className="space-y-3 p-3">
          <div className="flex flex-wrap items-start gap-6 rounded border border-gray-200 bg-white p-3">
            <div>
              <div className="text-[11px] font-semibold uppercase text-gray-500">{head.assetDisplayCode || assetCode}</div>
              <div className="text-[16px] font-semibold">{head.assetName || assetCode}</div>
              <div className="text-[12px] text-gray-500">
                {head.categoryName} · {TRACKING_LABEL[head.trackingMode] || head.trackingMode} · Unit {head.unit || "—"}
              </div>
            </div>
            {summary && (
              <div className="flex flex-wrap gap-4 text-[13px]">
                {[
                  ["Owned", summary.owned],
                  ["At site", summary.held],
                  ["Available", summary.available],
                  ["Lent out", summary.lentOut],
                  ["Borrowed", summary.borrowed],
                ].map(([k, v]) => (
                  <div key={k} className="min-w-[80px]">
                    <div className="text-[11px] uppercase text-gray-500">{k}</div>
                    <div className="text-[18px] font-semibold tabular-nums">{qty(v || 0)}</div>
                  </div>
                ))}
                {summary.pendingTag ? (
                  <div className="self-center">
                    <Pill text={`${summary.pendingTag} unit(s) to tag`} cls="bg-amber-100 text-amber-800" />
                  </div>
                ) : null}
              </div>
            )}
            {!summary && <div className="text-[13px] text-gray-500">Nothing of this code is in {projectCode} now.</div>}
          </div>

          <div className="step-tabs overflow-x-auto" role="tablist">
            {TABS.filter((t) => t.key !== "units" || individual).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                role="tab" aria-selected={tab === t.key} className="step-tab"
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === "batches" && (
            <div className="max-h-[55vh] overflow-auto rounded border border-gray-200 bg-white">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className={thCls}>Batch</th>
                    <th className={thCls}>Vendor Batch / Lot</th>
                    <th className={thCls}>Received</th>
                    <th className={thCls}>From</th>
                    <th className={thCls}>Order</th>
                    <th className={thCls}>Vendor</th>
                    <th className={`${thCls} text-right`}>Qty Received</th>
                    <th className={`${thCls} text-right`}>Rate</th>
                    <th className={`${thCls} text-right`}>At Site</th>
                    <th className={`${thCls} text-right`}>Available</th>
                    {individual && <th className={`${thCls} text-right`}>Tagged</th>}
                    <th className={thCls}>Origin</th>
                  </tr>
                </thead>
                <tbody>
                  {batches.map((b) => {
                    const href = sourceHref(b);
                    return (
                      <tr key={b.id} className="cursor-pointer hover:bg-blue-50" onClick={() => router.push(`${AM_PATHS.BATCH}/${b.id}`)}>
                        <td className={`${tdCls} whitespace-nowrap font-semibold text-blue-700`}>{b.batchNo}</td>
                        <td className={tdCls}>{b.supplierBatchNo || "—"}</td>
                        <td className={`${tdCls} whitespace-nowrap`}>{b.receiptDate}</td>
                        <td className={`${tdCls} whitespace-nowrap`} onClick={(e) => e.stopPropagation()}>
                          {b.sourceLabel}{" "}
                          {href ? <Link className="text-blue-700 hover:underline" href={href}>{b.sourceNo}</Link> : b.sourceNo}
                        </td>
                        <td className={`${tdCls} whitespace-nowrap`}>{b.orderNo || "—"}</td>
                        <td className={tdCls}>{b.vendorName || "—"}</td>
                        <td className={`${tdCls} text-right tabular-nums`}>{qty(b.qtyReceived)}</td>
                        <td className={`${tdCls} text-right tabular-nums`}>{b.unitCost != null ? qty(b.unitCost) : "—"}</td>
                        <td className={`${tdCls} text-right tabular-nums`}>{qty(b.held)}</td>
                        <td className={`${tdCls} text-right tabular-nums`}>{qty(b.available)}</td>
                        {individual && (
                          <td className={`${tdCls} text-right tabular-nums`}>
                            {b.tagged}/{qty(b.qtyReceived)}
                          </td>
                        )}
                        <td className={`${tdCls} whitespace-nowrap`}>{b.originProjectCode}</td>
                      </tr>
                    );
                  })}
                  {!batches.length && (
                    <tr><td colSpan={12} className="p-6 text-center text-[13px] text-gray-500">No batches</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === "units" && (
            <div className="space-y-2">
              {summary?.pendingTag > 0 && tagAccess.allowed && (
                <div className="flex items-center justify-between rounded border border-amber-200 bg-amber-50 p-2 text-[13px]">
                  <span>{summary.pendingTag} unit(s) have no tag yet.</span>
                  <Link className="font-semibold text-blue-700 hover:underline" href={`${AM_PATHS.TAG}?assetCode=${encodeURIComponent(assetCode)}`}>
                    Tag units →
                  </Link>
                </div>
              )}
              <div className="max-h-[55vh] overflow-auto rounded border border-gray-200 bg-white">
                <table className="w-full border-collapse">
                  <thead>
                    <tr>
                      <th className={thCls}>Tag</th>
                      <th className={thCls}>Serial No</th>
                      <th className={thCls}>Make / Model</th>
                      <th className={thCls}>Batch</th>
                      <th className={thCls}>Owner</th>
                      <th className={thCls}>At</th>
                      <th className={thCls}>State</th>
                      <th className={thCls}>Location</th>
                    </tr>
                  </thead>
                  <tbody>
                    {units.map((u) => (
                      <tr key={u.id} className="cursor-pointer hover:bg-blue-50" onClick={() => router.push(`${AM_PATHS.UNIT}/${u.id}`)}>
                        <td className={`${tdCls} whitespace-nowrap font-semibold`}>
                          {u.unitTag || <span className="font-normal italic text-gray-400">untagged</span>}
                        </td>
                        <td className={tdCls}>{u.serialNo || ""}</td>
                        <td className={tdCls}>{[u.make, u.modelNo].filter(Boolean).join(" / ")}</td>
                        <td className={`${tdCls} whitespace-nowrap`}>{u.batchNo}</td>
                        <td className={tdCls}>{u.ownerProjectCode}</td>
                        <td className={tdCls}>{u.holderProjectCode}</td>
                        <td className={tdCls}><Pill text={BUCKET_LABEL[u.bucket] || u.bucket} cls={BUCKET_STYLE[u.bucket]} /></td>
                        <td className={tdCls}>{u.location || ""}</td>
                      </tr>
                    ))}
                    {!units.length && (
                      <tr><td colSpan={8} className="p-6 text-center text-[13px] text-gray-500">No units</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "ledger" && <AssetLedgerTable rows={ledger} />}
        </div>
      )}
    </HeaderWrapper>
  );
}
