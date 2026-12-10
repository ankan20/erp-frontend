"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import { getPageActions } from "@/components/common/PageActionButtons";
import SearchSection from "@/components/common/SearchSection";
import DataTable from "@/components/common/DataTable";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { getPageAccess } from "@/helper/getPageAccess";
import { API_ENDPOINTS } from "@/config/api.config";
import { FigureStrip, PageLoader, Pill, Tabs, fmtDate, fmtMoney, hrCall } from "@/components/hr/common/HrKit";

const X = API_ENDPOINTS.HR.EXIT;

export default function FnfListPage() {
  const router = useRouter();
  const access = getPageAccess({ pageCode: "employee_fnf", pageType: "LIST" });
  const pageActions = getPageActions({ router });
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("open");
  const [search, setSearch] = useState({ search: "", from: "", to: "" });

  const load = useCallback(async () => {
    const r = await hrCall({ url: X.LIST, method: "GET" });
    setList(r?.data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!access.allowed) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [access.allowed, load]);

  const by = (s) => list.filter((x) => x.status === s).length;
  const notice = list.filter((x) => x.serving_notice).length;

  const rows = useMemo(() => {
    let r = list;
    if (tab === "open") r = r.filter((x) => ["Draft", "Submitted", "Approved"].includes(x.status));
    else if (tab === "notice") r = r.filter((x) => x.serving_notice);
    else if (tab !== "all") r = r.filter((x) => x.status === tab);
    const q = search.search?.toLowerCase();
    if (q) r = r.filter((x) => [x.exit_no, x.emp_code, x.full_name, x.designation, x.exit_type].some((v) => String(v || "").toLowerCase().includes(q)));
    if (search.from) r = r.filter((x) => x.last_working_day && x.last_working_day >= search.from);
    if (search.to) r = r.filter((x) => x.last_working_day && x.last_working_day <= search.to);
    return r.map((x, i) => ({
      ...x,
      sl: i + 1,
      resigned: fmtDate(x.resignation_date),
      lwd: fmtDate(x.last_working_day),
      clearanceText: `${x.clearance_done}/${x.clearance_total}`,
      net: x.net_payable === null || x.net_payable === undefined ? "-" : fmtMoney(x.net_payable),
    }));
  }, [list, tab, search]);

  if (!access.allowed) return <PageNotAvailable />;
  if (loading) return <PageLoader />;

  const columns = [
    { header: "Sl. no", accessor: "sl" },
    { header: "Exit No", accessor: "exit_no" },
    { header: "Emp Code", accessor: "emp_code" },
    { header: "Name", accessor: "full_name" },
    { header: "Designation", accessor: "designation" },
    { header: "Exit Type", accessor: "exit_type" },
    { header: "Resigned On", accessor: "resigned" },
    { header: "Last Working Day", accessor: "lwd" },
    {
      header: "Clearance", accessor: "clearanceText", align: "center",
      render: (r) => <span className={r.clearance_done < r.clearance_total ? "text-amber-700 font-semibold" : "text-green-700"}>{r.clearanceText}</span>,
    },
    { header: "Net Payable", accessor: "net", align: "right", render: (r) => <span className={r.net_payable < 0 ? "text-red-600" : ""}>{r.net}</span> },
    { header: "Settlement Status", accessor: "status", render: (r) => <Pill value={r.status} label={r.status === "Submitted" ? "Pending approval" : r.status} /> },
  ];

  return (
    <HeaderWrapper header={<PageHeader actions={pageActions} />}>
      <div className="p-3">
        <FigureStrip
          items={[
            { label: "Serving notice", value: notice, sub: "last day still ahead", onClick: () => setTab("notice"), active: tab === "notice" },
            { label: "Draft", value: by("Draft"), sub: "clearance / settlement in work", onClick: () => setTab("Draft"), active: tab === "Draft" },
            { label: "Pending approval", value: by("Submitted"), tone: by("Submitted") ? "text-amber-700" : undefined, onClick: () => setTab("Submitted"), active: tab === "Submitted" },
            { label: "Approved — to pay", value: by("Approved"), tone: by("Approved") ? "text-blue-700" : undefined, onClick: () => setTab("Approved"), active: tab === "Approved" },
            { label: "Paid", value: by("Paid"), tone: "text-green-700", onClick: () => setTab("Paid"), active: tab === "Paid" },
          ]}
        />
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "open", label: "Open", count: by("Draft") + by("Submitted") + by("Approved") },
            { value: "Submitted", label: "Pending Approval", count: by("Submitted") },
            { value: "Paid", label: "Paid", count: by("Paid") },
            { value: "Cancelled", label: "Cancelled", count: by("Cancelled") },
            { value: "all", label: "All", count: list.length },
          ]}
        />
        <SearchSection
          onSearch={setSearch}
          showDateRange
          actions={access.canAdd ? [{ label: "+ New Exit", onClick: () => router.push("/hr-management/employee/fnf/new") }] : []}
        />
        <DataTable columns={columns} data={rows} onRowClick={(r) => router.push(`/hr-management/employee/fnf/${r.id}`)} />
        <p className="text-[11px] text-gray-500 mt-1">From / To filter on the last working day.</p>
      </div>
    </HeaderWrapper>
  );
}
