"use client";

// Maintenance & Repair — assets of this site sent for service / repair.
// Open: Available or Damaged → Maintenance. Close: back to Available (repaired)
// or Damaged (beyond repair). Cost is for information only — the vendor's PO /
// SRN / bill carries the expense.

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
import { AM, AM_PATHS, MAINT_STATUS_STYLE, Pill, loanStatusText, qty, useProjectCode } from "@/lib/assetMgmt";

const TABS = [
  { key: "OPEN", label: "In maintenance" },
  { key: "DUE", label: "Service due" },
  { key: "ALL", label: "All" },
];

export default function Page() {
  const router = useRouter();
  const access = getPageAccess({ pageCode: "am_maintenance_repair", pageType: "LIST" });
  const projectCode = useProjectCode();
  const [tab, setTab] = useState("OPEN");
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!projectCode || !access.allowed) return;
    apiRequest({ url: `${AM.MAINTENANCE}?projectCode=${projectCode}` })
      .then((r) => setRows(r.data || []))
      .catch((e) => toast.error(e.message || "Failed to load"))
      .finally(() => setLoading(false));
  }, [projectCode]); // eslint-disable-line react-hooks/exhaustive-deps

  const data = useMemo(() => {
    const q = search.toLowerCase();
    return rows
      .filter((r) => tab === "ALL" || (tab === "DUE" ? r.serviceDue : r.status === "OPEN"))
      .filter((r) => !q || `${r.maintNo} ${r.assetCode} ${r.assetName} ${r.unitTag || ""} ${r.vendorName || ""} ${r.problem || ""}`
        .toLowerCase().includes(q))
      .map((r, i) => ({ ...r, sl: i + 1 }));
  }, [rows, search, tab]);

  const actions = getPageActions({ router });   // calls a hook: keep before the early returns
  if (!access.allowed) return <PageNotAvailable />;

  const columns = [
    { header: "Sl. No", accessor: "sl", width: "60px" },
    { header: "No", accessor: "maintNo", width: "100px" },
    { header: "Asset", accessor: "assetCode", width: "220px", render: (r) => `${r.assetCode} · ${r.assetName || ""}` },
    { header: "Tag / Batch", accessor: "unitTag", width: "140px", render: (r) => r.unitTag || r.batchNo },
    { header: "Qty", accessor: "qty", width: "60px", align: "right", render: (r) => qty(r.qty) },
    { header: "Type", accessor: "maintType", width: "100px", render: (r) => loanStatusText(r.maintType) },
    { header: "By", accessor: "vendorName", width: "140px", render: (r) => (r.doneBy === "VENDOR" ? r.vendorName : "In-house") },
    { header: "Problem / work", accessor: "problem", render: (r) => r.workDone || r.problem || "" },
    { header: "Start", accessor: "startDate", width: "100px" },
    {
      header: "End / days", accessor: "endDate", width: "110px",
      render: (r) => (r.status === "OPEN" ? <span className="text-orange-700">{r.daysOpen} day(s)</span> : r.endDate || ""),
    },
    {
      header: "Next service", accessor: "nextServiceDue", width: "115px",
      render: (r) => <span className={r.serviceDue ? "font-semibold text-red-600" : ""}>{r.nextServiceDue || ""}</span>,
    },
    {
      header: "Status", accessor: "status", width: "150px",
      render: (r) => <Pill text={r.status === "CLOSED" ? (r.outcome === "REPAIRED" ? "Repaired" : "Beyond repair") : loanStatusText(r.status)}
        cls={r.outcome === "BEYOND_REPAIR" ? "bg-red-100 text-red-700" : MAINT_STATUS_STYLE[r.status]} />,
    },
  ];

  return (
    <HeaderWrapper header={<PageHeader actions={actions} />}>
      <div className="space-y-3 p-3">
        <div className="flex flex-wrap items-center gap-1 border-b border-gray-200">
          {TABS.map((t) => (
            <button key={t.key} type="button" onClick={() => setTab(t.key)}
              className={`-mb-px border-b-2 px-3 py-1.5 text-[13px] font-semibold ${
                tab === t.key ? "border-[#1e40af] text-[#1e40af]" : "border-transparent text-gray-600 hover:text-gray-900"}`}>
              {t.label}
            </button>
          ))}
          {access.canAdd && (
            <div className="ml-auto pb-1">
              <button type="button" onClick={() => router.push(`${AM_PATHS.MAINTENANCE}/new`)}
                className="h-[30px] rounded bg-[#1e40af] px-3 text-[13px] font-semibold text-white hover:bg-[#1e3a8a]">
                + Send to maintenance
              </button>
            </div>
          )}
        </div>
        <SearchSection onSearch={({ search: s }) => setSearch(s || "")} />
        {loading && projectCode ? (
          <div className="flex h-[240px] items-center justify-center"><EdoxMark size={32} /></div>
        ) : (
          <DataTable columns={columns} data={data} clickAnyCell
            onRowClick={(r) => router.push(`${AM_PATHS.MAINTENANCE}/${r.id}`)} />
        )}
      </div>
    </HeaderWrapper>
  );
}
