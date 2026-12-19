"use client";

// Asset Loans — assets this project has lent to / borrowed from other projects
// (Inter-Project Loan GINs). Tabs: Lent, Borrowed, Statement (per counterparty
// and Asset Code: opening, issued, received, returned, lost, closing).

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
import {
  AM, AM_PATHS, LOAN_STATUS_STYLE, Pill, inputBase, loanQty, loanStatusText, qty, useProjectCode,
} from "@/lib/assetMgmt";

const TABS = [
  { key: "lender", label: "Lent to others" },
  { key: "borrower", label: "Borrowed" },
  { key: "statement", label: "Statement" },
];

export default function Page() {
  const router = useRouter();
  const access = getPageAccess({ pageCode: "am_asset_receipt", pageType: "LIST" });
  const projectCode = useProjectCode();
  const params = useSearchParams();
  const [tab, setTab] = useState(params.get("role") === "borrower" ? "borrower" : "lender");
  const [rows, setRows] = useState([]);
  const [statement, setStatement] = useState([]);
  const [search, setSearch] = useState("");
  const [onlyOpen, setOnlyOpen] = useState(true);
  const [onlyOverdue, setOnlyOverdue] = useState(params.get("overdue") === "1");
  const [range, setRange] = useState({ from: "", to: "" });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!projectCode || !access.allowed) return;
    if (tab === "statement") {
      const q = new URLSearchParams({ projectCode, ...(range.from && { from: range.from }), ...(range.to && { to: range.to }) });
      apiRequest({ url: `${AM.LOAN_STATEMENT}?${q}` })
        .then((r) => setStatement(r.data || []))
        .catch((e) => toast.error(e.message || "Failed to load the statement"))
        .finally(() => setLoading(false));
      return;
    }
    apiRequest({ url: `${AM.LOANS}?projectCode=${projectCode}&role=${tab}` })
      .then((r) => setRows(r.data || []))
      .catch((e) => toast.error(e.message || "Failed to load loans"))
      .finally(() => setLoading(false));
  }, [projectCode, tab, range.from, range.to]); // eslint-disable-line react-hooks/exhaustive-deps

  const data = useMemo(() => {
    const q = search.toLowerCase();
    return rows
      .filter((r) => !onlyOpen || !["SETTLED", "CANCELLED"].includes(r.status))
      .filter((r) => !onlyOverdue || r.overdue)
      .filter((r) => !q || `${r.loanNo} ${r.ginNo} ${r.lenderProjectCode} ${r.borrowerProjectCode} ${r.assets}`
        .toLowerCase().includes(q))
      .map((r, i) => ({
        ...r,
        sl: i + 1,
        party: tab === "lender" ? r.borrowerProjectCode : r.lenderProjectCode,
        issuedQ: loanQty(r, "issued"),
        outstandingQ: loanQty(r, "outstanding"),
        inTransitQ: r.inTransit ? loanQty(r, "inTransit") : "",
        returnedQ: r.returned ? loanQty(r, "returned") : "",
        lostQ: r.lost ? loanQty(r, "lost") : "",
      }));
  }, [rows, search, onlyOpen, onlyOverdue, tab]);

  if (!access.allowed) return <PageNotAvailable />;

  const loanColumns = [
    { header: "Sl. No", accessor: "sl", width: "60px" },
    { header: "Loan No", accessor: "loanNo", width: "100px" },
    { header: "GIN", accessor: "ginNo", width: "90px" },
    { header: tab === "lender" ? "Borrower" : "Lender", accessor: "party", width: "120px" },
    { header: "Assets", accessor: "assets" },
    { header: "Issued", accessor: "issuedQ", width: "125px", align: "right" },
    { header: "In Transit", accessor: "inTransitQ", width: "105px", align: "right" },
    { header: "Returned", accessor: "returnedQ", width: "105px", align: "right" },
    { header: "Lost", accessor: "lostQ", width: "80px", align: "right" },
    { header: "Outstanding", accessor: "outstandingQ", width: "125px", align: "right" },
    { header: "Issued On", accessor: "issueDate", width: "105px" },
    {
      header: "Due", accessor: "expectedReturnDate", width: "110px",
      render: (r) => (r.expectedReturnDate
        ? <span className={r.overdue ? "font-semibold text-red-600" : ""}>{r.expectedReturnDate}{r.overdue ? " · overdue" : ""}</span>
        : <span className="text-gray-400">open-ended</span>),
    },
    {
      header: "Status", accessor: "status", width: "140px",
      render: (r) => <Pill text={loanStatusText(r.status)} cls={LOAN_STATUS_STYLE[r.status]} />,
    },
  ];

  const statementColumns = [
    { header: "Direction", accessor: "direction", width: "95px", render: (r) => (r.direction === "LENT" ? "Lent" : "Borrowed") },
    { header: "Project", accessor: "counterparty", width: "110px" },
    { header: "Asset", accessor: "assetCode", width: "220px", render: (r) => `${r.assetCode} · ${r.assetName || ""}` },
    { header: "Loans", accessor: "loans" },
    { header: "Opening", accessor: "opening", width: "80px", align: "right", render: (r) => qty(r.opening) },
    { header: "Issued", accessor: "issued", width: "70px", align: "right", render: (r) => qty(r.issued) },
    { header: "Received", accessor: "received", width: "80px", align: "right", render: (r) => qty(r.received) },
    { header: "Returned", accessor: "returned", width: "80px", align: "right", render: (r) => qty(r.returned) },
    { header: "Lost", accessor: "lost", width: "60px", align: "right", render: (r) => qty(r.lost) },
    { header: "Closing", accessor: "closing", width: "80px", align: "right", render: (r) => <b>{qty(r.closing)}</b> },
  ];

  return (
    <HeaderWrapper header={<PageHeader actions={getPageActions({ router })} />}>
      <div className="space-y-3 p-3">
        <div className="flex flex-wrap items-center gap-1 border-b border-gray-200">
          {TABS.map((t) => (
            <button key={t.key} type="button"
              onClick={() => { if (t.key !== tab) { setLoading(true); setTab(t.key); } }}
              className={`-mb-px border-b-2 px-3 py-1.5 text-[13px] font-semibold ${
                tab === t.key ? "border-[#1e40af] text-[#1e40af]" : "border-transparent text-gray-600 hover:text-gray-900"}`}>
              {t.label}
            </button>
          ))}
          <div className="ml-auto flex gap-2 pb-1">
            <button type="button" onClick={() => router.push(AM_PATHS.RECEIPTS)}
              className="h-[30px] rounded border border-gray-300 bg-white px-3 text-[13px] font-semibold text-gray-700 hover:bg-gray-50">
              Pending receipts
            </button>
            <button type="button" onClick={() => router.push("/resource-management/material/gin/new")}
              className="h-[30px] rounded bg-[#1e40af] px-3 text-[13px] font-semibold text-white hover:bg-[#1e3a8a]">
              + Lend assets / items (GIN)
            </button>
          </div>
        </div>

        {tab === "statement" ? (
          <>
            <div className="flex flex-wrap items-center gap-2 text-[13px]">
              <label className="text-gray-600">From</label>
              <input type="date" className={inputBase} value={range.from}
                onChange={(e) => { setLoading(true); setRange((r) => ({ ...r, from: e.target.value })); }} />
              <label className="text-gray-600">To</label>
              <input type="date" className={inputBase} value={range.to}
                onChange={(e) => { setLoading(true); setRange((r) => ({ ...r, to: e.target.value })); }} />
              <span className="text-[12px] text-gray-500">
                Outstanding = received − returned − written off. Opening is the outstanding before “From”.
              </span>
            </div>
            {loading ? (
              <div className="flex h-[200px] items-center justify-center"><EdoxMark size={32} /></div>
            ) : (
              <DataTable columns={statementColumns} data={statement} showCreatedOn={false} />
            )}
          </>
        ) : (
          <>
            <SearchSection onSearch={({ search: s }) => setSearch(s || "")} />
            <div className="flex flex-wrap gap-4 text-[13px]">
              <label className="flex items-center gap-1">
                <input type="checkbox" checked={onlyOpen} onChange={(e) => setOnlyOpen(e.target.checked)} /> Open only
              </label>
              <label className="flex items-center gap-1">
                <input type="checkbox" checked={onlyOverdue} onChange={(e) => setOnlyOverdue(e.target.checked)} /> Overdue only
              </label>
            </div>
            {loading && projectCode ? (
              <div className="flex h-[240px] items-center justify-center"><EdoxMark size={32} /></div>
            ) : (
              <DataTable columns={loanColumns} data={data} clickAnyCell
                onRowClick={(r) => router.push(`${AM_PATHS.LOANS}/${r.id}`)} />
            )}
          </>
        )}
      </div>
    </HeaderWrapper>
  );
}
