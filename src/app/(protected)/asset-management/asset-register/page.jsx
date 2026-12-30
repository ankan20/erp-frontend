"use client";

// Asset Register — one row per Asset Code for the selected project:
// owned / held / available / lent out / borrowed, from the asset ledger.
// Assets enter only through an approved GRN or an Opening Registration.

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import SearchSection from "@/components/common/SearchSection";
import DataTable from "@/components/common/DataTable";
import PageHeader from "@/components/layout/PageHeader";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { getPageActions } from "@/components/common/PageActionButtons";
import { getPageAccess } from "@/helper/getPageAccess";
import { apiRequest } from "@/lib/apiClient";
import { AM, AM_PATHS, BUCKET_LABEL, Pill, TRACKING_LABEL, qty, useProjectCode } from "@/lib/assetMgmt";

export default function Page() {
  const router = useRouter();
  const access = getPageAccess({ pageCode: "am_asset_register", pageType: "LIST" });
  const opening = getPageAccess({ pageCode: "am_opening_registration", pageType: "LIST" });
  const projectCode = useProjectCode();
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!projectCode || !access.allowed) return;
    let stale = false;
    // the server also searches batch, vendor lot, tag and serial numbers
    apiRequest({ url: `${AM.REGISTER}?projectCode=${projectCode}&search=${encodeURIComponent(search.trim())}` })
      .then((r) => !stale && setRows(r.data || []))
      .catch((e) => !stale && toast.error(e.message || "Failed to load the register"))
      .finally(() => !stale && setLoading(false));
    return () => { stale = true; };
  }, [projectCode, search]); // eslint-disable-line react-hooks/exhaustive-deps

  const data = useMemo(() => {
    return rows
      .map((r, i) => ({
        ...r,
        sl: i + 1,
        tracking: TRACKING_LABEL[r.trackingMode] || r.trackingMode,
        ownedQ: qty(r.owned),
        heldQ: qty(r.held),
        availableQ: qty(r.available),
        lentOutQ: r.lentOut ? qty(r.lentOut) : "",
        borrowedQ: r.borrowed ? qty(r.borrowed) : "",
        inUseQ: r.buckets?.IN_USE ? qty(r.buckets.IN_USE) : "",
        maintQ: r.buckets?.MAINTENANCE ? qty(r.buckets.MAINTENANCE) : "",
        otherBuckets: Object.entries(r.buckets || {})
          .filter(([b, v]) => !["AVAILABLE", "IN_USE", "MAINTENANCE"].includes(b) && v)
          .map(([b, v]) => `${BUCKET_LABEL[b] || b} ${qty(v)}`)
          .join(" · "),
      }));
  }, [rows]);

  if (!access.allowed) return <PageNotAvailable />;

  const columns = [
    { header: "Sl. No", accessor: "sl", width: "60px" },
    { header: "Asset Code", accessor: "assetDisplayCode", width: "120px" },
    { header: "Asset Name", accessor: "assetName" },
    { header: "Category", accessor: "categoryName", width: "150px" },
    { header: "Unit", accessor: "unit", width: "70px" },
    { header: "Tracking", accessor: "tracking", width: "110px" },
    { header: "Owned", accessor: "ownedQ", width: "80px", align: "right" },
    { header: "At Site", accessor: "heldQ", width: "80px", align: "right" },
    { header: "Available", accessor: "availableQ", width: "90px", align: "right" },
    { header: "Lent Out", accessor: "lentOutQ", width: "80px", align: "right" },
    { header: "Borrowed", accessor: "borrowedQ", width: "85px", align: "right" },
    { header: "In Use", accessor: "inUseQ", width: "75px", align: "right" },
    { header: "Maintenance", accessor: "maintQ", width: "95px", align: "right" },
    { header: "Other", accessor: "otherBuckets", width: "170px" },
    {
      header: "To Tag", accessor: "pendingTag", width: "80px", align: "right",
      render: (r) => (r.pendingTag ? <Pill text={`${r.pendingTag} untagged`} cls="bg-amber-100 text-amber-800" /> : ""),
    },
    { header: "Batches", accessor: "batches", width: "75px", align: "right" },
  ];

  return (
    <HeaderWrapper header={<PageHeader actions={getPageActions({ router })} />}>
      <div className="space-y-3 p-3">
        <SearchSection
          onSearch={({ search: s }) => setSearch(s || "")}
          actions={
            opening.allowed && opening.canAdd
              ? [{ label: "+ Opening Registration", onClick: () => router.push(`${AM_PATHS.OPENING}/new`) }]
              : []
          }
        />
        <p className="text-[12px] text-gray-500">
          Assets come in through an approved GRN (Asset Code lines) or an Opening Registration. Owned = this
          project&apos;s assets wherever they are; At Site = what is physically here, borrowed included. You can search by
          batch, vendor lot, tag or serial number too.
        </p>
        {loading && projectCode ? (
          <div className="flex h-[240px] items-center justify-center"><EdoxMark size={32} /></div>
        ) : (
          <DataTable
            columns={columns}
            data={data}
            showCreatedOn={false}
            clickAnyCell
            onRowClick={(r) => router.push(`${AM_PATHS.REGISTER}/${encodeURIComponent(r.assetCode)}`)}
          />
        )}
      </div>
    </HeaderWrapper>
  );
}
