"use client";

// Custody (Issue / Return) — assets held at this project handed to a custodian
// (an employee, or a gang / sub-contractor by name). Issue: Available → In use.
// Return (partial allowed): back to Available, or Damaged. No approval; every
// move is in the asset ledger and can be reversed. A slip with no return date is
// a long-term placement (replaces "Site Allocation").

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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
import { AM, AM_PATHS, CUSTODY_STATUS_STYLE, Pill, loanStatusText, qty, useProjectCode } from "@/lib/assetMgmt";

const TABS = [
  { key: "open", label: "Out now" },
  { key: "overdue", label: "Overdue" },
  { key: "all", label: "All" },
];

export default function Page() {
  const router = useRouter();
  const access = getPageAccess({ pageCode: "am_daily_issue_return", pageType: "LIST" });
  const projectCode = useProjectCode();
  const params = useSearchParams();
  const [tab, setTab] = useState(["overdue", "all"].includes(params.get("tab")) ? params.get("tab") : "open");
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!projectCode || !access.allowed) return;
    apiRequest({ url: `${AM.CUSTODY}?projectCode=${projectCode}` })
      .then((r) => setRows(r.data || []))
      .catch((e) => toast.error(e.message || "Failed to load custody slips"))
      .finally(() => setLoading(false));
  }, [projectCode]); // eslint-disable-line react-hooks/exhaustive-deps

  const data = useMemo(() => {
    const q = search.toLowerCase();
    return rows
      .filter((r) => tab === "all" || (tab === "overdue" ? r.overdue : ["OPEN", "PARTIALLY_RETURNED"].includes(r.status)))
      .filter((r) => !q || `${r.custodyNo} ${r.custodianName} ${r.empCode || ""} ${r.location || ""} ${r.purpose || ""} ${r.assets}`
        .toLowerCase().includes(q))
      .map((r, i) => ({ ...r, sl: i + 1 }));
  }, [rows, search, tab]);

  const actions = getPageActions({ router });   // calls a hook: keep before the early returns
  if (!access.allowed) return <PageNotAvailable />;

  const columns = [
    { header: "Sl. No", accessor: "sl", width: "60px" },
    { header: "Slip No", accessor: "custodyNo", width: "100px" },
    { header: "Issued", accessor: "issueDate", width: "100px" },
    {
      header: "Custodian", accessor: "custodianName", width: "190px",
      render: (r) => (
        <span>{r.custodianName}{r.empCode ? <span className="text-gray-500"> · {r.empCode}</span> : <span className="text-gray-500"> · outside</span>}</span>
      ),
    },
    { header: "Location", accessor: "location", width: "130px" },
    { header: "Assets", accessor: "assets" },
    { header: "Issued Qty", accessor: "totalQty", width: "85px", align: "right", render: (r) => qty(r.totalQty) },
    { header: "Out", accessor: "outstandingQty", width: "70px", align: "right", render: (r) => <b>{qty(r.outstandingQty)}</b> },
    {
      header: "Due back", accessor: "expectedReturnDate", width: "120px",
      render: (r) => (r.expectedReturnDate
        ? <span className={r.overdue ? "font-semibold text-red-600" : ""}>{r.expectedReturnDate}{r.overdue ? " · overdue" : ""}</span>
        : <span className="text-gray-400">long-term</span>),
    },
    {
      header: "Status", accessor: "status", width: "140px",
      render: (r) => <Pill text={loanStatusText(r.status)} cls={CUSTODY_STATUS_STYLE[r.status]} />,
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
              {t.key === "overdue" && rows.some((r) => r.overdue) && (
                <span className="ml-1 rounded bg-red-100 px-1.5 text-[11px] text-red-700">{rows.filter((r) => r.overdue).length}</span>
              )}
            </button>
          ))}
          {access.canAdd && (
            <div className="ml-auto pb-1">
              <button type="button" onClick={() => router.push(`${AM_PATHS.CUSTODY}/new`)}
                className="h-[30px] rounded bg-[#1e40af] px-3 text-[13px] font-semibold text-white hover:bg-[#1e3a8a]">
                + Issue assets
              </button>
            </div>
          )}
        </div>
        <SearchSection onSearch={({ search: s }) => setSearch(s || "")} />
        {loading && projectCode ? (
          <div className="flex h-[240px] items-center justify-center"><EdoxMark size={32} /></div>
        ) : (
          <DataTable columns={columns} data={data} clickAnyCell
            onRowClick={(r) => router.push(`${AM_PATHS.CUSTODY}/${r.id}`)} />
        )}
      </div>
    </HeaderWrapper>
  );
}
