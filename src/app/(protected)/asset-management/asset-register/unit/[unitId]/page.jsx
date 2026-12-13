"use client";

// One tagged unit: identity, where it is, and its full history.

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
import { AM, AM_PATHS, BUCKET_LABEL, BUCKET_STYLE, Pill, sourceHref } from "@/lib/assetMgmt";

const Fact = ({ k, children }) => (
  <div className="text-[13px]"><span className="text-gray-500">{k}:</span> {children || "—"}</div>
);

export default function Page() {
  const router = useRouter();
  const { unitId } = useParams();
  const access = getPageAccess({ pageCode: "am_asset_register", pageType: "LIST" });
  const [u, setU] = useState(null);

  useEffect(() => {
    if (!access.allowed) return;
    apiRequest({ url: `${AM.UNITS}/${unitId}` })
      .then((r) => setU(r.data))
      .catch((e) => toast.error(e.message || "Failed to load the unit"));
  }, [unitId]); // eslint-disable-line react-hooks/exhaustive-deps

  const actions = getPageActions({ router });   // calls a hook: keep before the early returns

  if (!access.allowed) return <PageNotAvailable />;
  if (!u) return <div className="flex h-[300px] items-center justify-center"><EdoxMark size={32} /></div>;

  const href = sourceHref(u.batch);
  return (
    <HeaderWrapper header={<PageHeader actions={actions} />}>
      <div className="space-y-3 p-3">
        <div className="grid gap-3 rounded border border-gray-200 bg-white p-3 md:grid-cols-3">
          <div className="space-y-1">
            <div className="text-[11px] font-semibold uppercase text-gray-500">Unit</div>
            <div className="text-[18px] font-semibold">
              {u.unitTag || <span className="italic text-gray-400">untagged</span>}{" "}
              {u.isActive
                ? <Pill text={BUCKET_LABEL[u.bucket] || u.bucket} cls={BUCKET_STYLE[u.bucket]} />
                : <Pill text="Inactive" />}
            </div>
            <Link className="text-[13px] text-blue-700 hover:underline" href={`${AM_PATHS.REGISTER}/${encodeURIComponent(u.assetCode)}`}>
              {u.assetDisplayCode} · {u.assetName}
            </Link>
          </div>
          <div className="space-y-1">
            <Fact k="Serial No">{u.serialNo}</Fact>
            <Fact k="Make / Model">{[u.make, u.modelNo].filter(Boolean).join(" / ")}</Fact>
            <Fact k="Location">{u.location}</Fact>
            <Fact k="Condition">{u.condition}</Fact>
          </div>
          <div className="space-y-1">
            <Fact k="Owner">{u.ownerProjectCode}</Fact>
            <Fact k="At">{u.holderProjectCode}</Fact>
            <Fact k="Batch">
              <Link className="text-blue-700 hover:underline" href={`${AM_PATHS.BATCH}/${u.batchId}`}>{u.batchNo}</Link>
            </Fact>
            <Fact k="Came from">
              {u.batch?.sourceLabel} {href ? <Link className="text-blue-700 hover:underline" href={href}>{u.batch?.sourceNo}</Link> : u.batch?.sourceNo}
            </Fact>
          </div>
        </div>
        <div className="text-[12px] font-semibold uppercase text-gray-500">History</div>
        <AssetLedgerTable rows={u.ledger} showUnit={false} />
      </div>
    </HeaderWrapper>
  );
}
