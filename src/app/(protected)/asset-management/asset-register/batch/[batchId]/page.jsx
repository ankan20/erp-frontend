"use client";

// One batch: where it came from (GRN / opening registration), where its
// quantity is now (positions), its units and every movement.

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
  AM, AM_PATHS, BUCKET_LABEL, BUCKET_STYLE, Pill, TRACKING_LABEL, qty, sourceHref, tdCls, thCls,
} from "@/lib/assetMgmt";
import { serverDateTime } from "@/lib/serverTime";

const Fact = ({ k, children }) => (
  <div className="text-[13px]"><span className="text-gray-500">{k}:</span> {children ?? "—"}</div>
);

export default function Page() {
  const router = useRouter();
  const { batchId } = useParams();
  const access = getPageAccess({ pageCode: "am_asset_register", pageType: "LIST" });
  const tagAccess = getPageAccess({ pageCode: "am_tag_units", pageType: "LIST" });
  const [b, setB] = useState(null);

  useEffect(() => {
    if (!access.allowed) return;
    apiRequest({ url: `${AM.BATCHES}/${batchId}` })
      .then((r) => setB(r.data))
      .catch((e) => toast.error(e.message || "Failed to load the batch"));
  }, [batchId]); // eslint-disable-line react-hooks/exhaustive-deps

  const actions = getPageActions({ router });   // calls a hook: keep before the early returns

  if (!access.allowed) return <PageNotAvailable />;
  if (!b) return <div className="flex h-[300px] items-center justify-center"><EdoxMark size={32} /></div>;

  const href = sourceHref(b);
  return (
    <HeaderWrapper header={<PageHeader actions={actions} />}>
      <div className="space-y-3 p-3">
        <div className="grid gap-3 rounded border border-gray-200 bg-white p-3 md:grid-cols-3">
          <div className="space-y-1">
            <div className="text-[11px] font-semibold uppercase text-gray-500">Batch</div>
            <div className="text-[16px] font-semibold">
              {b.batchNo} {b.isReversed && <Pill text="Reversed" cls="bg-red-100 text-red-700" />}
            </div>
            <Link className="text-[13px] text-blue-700 hover:underline" href={`${AM_PATHS.REGISTER}/${encodeURIComponent(b.assetCode)}`}>
              {b.assetDisplayCode} · {b.assetName}
            </Link>
            <div className="text-[12px] text-gray-500">{TRACKING_LABEL[b.trackingMode]} · Unit {b.unit || "—"}</div>
          </div>
          <div className="space-y-1">
            <Fact k="Came from">
              {b.sourceLabel} {href ? <Link className="text-blue-700 hover:underline" href={href}>{b.sourceNo}</Link> : b.sourceNo}
            </Fact>
            <Fact k="Received">{b.receiptDate}</Fact>
            <Fact k="Order">{b.orderNo}</Fact>
            <Fact k="Vendor">{b.vendorName}</Fact>
            <Fact k="Vendor batch / lot">{b.supplierBatchNo}</Fact>
          </div>
          <div className="space-y-1">
            <Fact k="Origin project">{b.originProjectCode}</Fact>
            <Fact k="Qty received"><b>{qty(b.qtyReceived)}</b></Fact>
            <Fact k="Rate">{b.unitCost != null ? qty(b.unitCost) : "—"}</Fact>
            {b.remarks && <Fact k="Remarks">{b.remarks}</Fact>}
          </div>
        </div>

        <div className="rounded border border-gray-200 bg-white p-3">
          <div className="mb-2 text-[12px] font-semibold uppercase text-gray-500">Where it is now</div>
          <div className="flex flex-wrap gap-2">
            {b.positions.map((p, i) => (
              <div key={i} className="rounded border border-gray-200 px-3 py-1.5 text-[13px]">
                <b className="tabular-nums">{qty(p.qty)}</b> at {p.holderProjectCode}
                {p.ownerProjectCode !== p.holderProjectCode && <span className="text-gray-500"> (owned by {p.ownerProjectCode})</span>}{" "}
                <Pill text={BUCKET_LABEL[p.bucket] || p.bucket} cls={BUCKET_STYLE[p.bucket]} />
              </div>
            ))}
            {!b.positions.length && <span className="text-[13px] text-gray-500">Nothing left (issued, returned or reversed).</span>}
          </div>
        </div>

        {b.trackingMode === "INDIVIDUAL" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-[12px] font-semibold uppercase text-gray-500">Units ({b.units.length})</div>
              {b.untagged > 0 && !b.isReversed && tagAccess.allowed && (
                <Link className="text-[13px] font-semibold text-blue-700 hover:underline" href={`${AM_PATHS.TAG}?batchId=${b.id}`}>
                  Tag {b.untagged} untagged unit(s) →
                </Link>
              )}
            </div>
            <div className="max-h-[40vh] overflow-auto rounded border border-gray-200 bg-white">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className={thCls}>Tag</th><th className={thCls}>Serial No</th><th className={thCls}>Make / Model</th>
                    <th className={thCls}>Owner</th><th className={thCls}>At</th><th className={thCls}>State</th>
                    <th className={thCls}>Tagged</th>
                  </tr>
                </thead>
                <tbody>
                  {b.units.map((u) => (
                    <tr key={u.id} className={`cursor-pointer hover:bg-blue-50 ${u.isActive ? "" : "text-gray-400"}`}
                      onClick={() => router.push(`${AM_PATHS.UNIT}/${u.id}`)}>
                      <td className={`${tdCls} font-semibold`}>{u.unitTag || <span className="font-normal italic text-gray-400">untagged</span>}</td>
                      <td className={tdCls}>{u.serialNo || ""}</td>
                      <td className={tdCls}>{[u.make, u.modelNo].filter(Boolean).join(" / ")}</td>
                      <td className={tdCls}>{u.ownerProjectCode}</td>
                      <td className={tdCls}>{u.holderProjectCode}</td>
                      <td className={tdCls}>
                        {u.isActive ? <Pill text={BUCKET_LABEL[u.bucket] || u.bucket} cls={BUCKET_STYLE[u.bucket]} /> : <Pill text="Inactive" />}
                      </td>
                      <td className={`${tdCls} text-[12px]`}>{serverDateTime(u.taggedAt, { empty: "" })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="text-[12px] font-semibold uppercase text-gray-500">Movements</div>
        <AssetLedgerTable rows={b.ledger} showBatch={false} showUnit={b.trackingMode === "INDIVIDUAL"} />
      </div>
    </HeaderWrapper>
  );
}
