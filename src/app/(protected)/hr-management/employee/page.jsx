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
import { hasPayroll, isHrLogin } from "@/lib/hrLogin";

const E = API_ENDPOINTS.HR.EMPLOYEE;

export default function EmployeeMasterPage() {
  const router = useRouter();
  const hr = isHrLogin();
  const access = getPageAccess({ pageCode: "employee_management", pageType: "LIST" });
  const pageActions = getPageActions({ router });
  const [employees, setEmployees] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("Active");
  const [dept, setDept] = useState("");
  const [search, setSearch] = useState({ search: "", from: "", to: "" });

  const load = useCallback(async () => {
    const [l, s] = await Promise.all([
      hrCall({ url: E.LIST, method: "GET" }),
      hrCall({ url: E.SUMMARY, method: "GET" }),
    ]);
    setEmployees(l?.data || []);
    setSummary(s?.data || null);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!access.allowed) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [access.allowed, load]);

  const departments = useMemo(() => [...new Set(employees.map((e) => e.department).filter(Boolean))].sort(), [employees]);
  const statusOf = (e) => e.employee_status || "Active";
  const count = (st) => employees.filter((e) => statusOf(e) === st).length;

  const rows = useMemo(() => {
    let r = employees;
    if (tab !== "all") r = r.filter((e) => statusOf(e) === tab);
    if (dept) r = r.filter((e) => e.department === dept);
    const q = search.search?.toLowerCase();
    if (q) r = r.filter((e) => [e.emp_code, e.full_name, e.designation, e.department, e.work_location, e.reporting_manager].some((v) => String(v || "").toLowerCase().includes(q)));
    if (search.from) r = r.filter((e) => e.date_of_joining && e.date_of_joining >= search.from);
    if (search.to) r = r.filter((e) => e.date_of_joining && e.date_of_joining <= search.to);
    return r.map((e, i) => ({
      ...e,
      sl: i + 1,
      joining: fmtDate(e.date_of_joining),
      ctc: e.ctc_annual ? fmtMoney(e.ctc_annual) : "-",
      employee_status: statusOf(e),
    }));
  }, [employees, tab, dept, search]);

  if (!access.allowed) return <PageNotAvailable />;
  if (loading) return <PageLoader />;

  const columns = [
    { header: "Sl. no", accessor: "sl" },
    { header: "Emp Code", accessor: "emp_code" },
    { header: "Name", accessor: "full_name" },
    { header: "Designation", accessor: "designation" },
    { header: "Department", accessor: "department" },
    { header: "Type", accessor: "employment_type" },
    { header: "Joining", accessor: "joining" },
    { header: "Location", accessor: "work_location" },
    { header: "Reporting To", accessor: "reporting_manager" },
    ...(hasPayroll() ? [{ header: "Annual CTC", accessor: "ctc", align: "right" }] : []),
    { header: "Employee Status", accessor: "employee_status", render: (r) => <Pill value={r.employee_status} /> },
  ];

  return (
    <HeaderWrapper header={<PageHeader actions={pageActions} />}>
      <div className="p-3">
        <FigureStrip
          items={[
            { label: "Head count", value: count("Active") + count("On Notice"), sub: `${employees.length} records in all`, onClick: () => setTab("Active"), active: tab === "Active" },
            { label: "On notice", value: count("On Notice"), tone: count("On Notice") ? "text-amber-700" : undefined, onClick: () => setTab("On Notice"), active: tab === "On Notice" },
            { label: "Left", value: count("Inactive"), onClick: () => setTab("Inactive"), active: tab === "Inactive" },
            { label: "Joined this month", value: summary?.joined_this_month ?? 0 },
            { label: "Probation ends in 30 days", value: summary?.probation_due_30d ?? 0, tone: summary?.probation_due_30d ? "text-amber-700" : undefined, sub: "confirm or extend" },
          ]}
        />
        <div className="flex items-end gap-3">
          <div className="flex-1">
            <Tabs
              value={tab}
              onChange={setTab}
              tabs={[
                { value: "Active", label: "Active", count: count("Active") },
                { value: "On Notice", label: "On Notice", count: count("On Notice") },
                { value: "Inactive", label: "Left", count: count("Inactive") },
                { value: "all", label: "All", count: employees.length },
              ]}
            />
          </div>
          <div className="mb-3 flex items-center gap-2">
            <span className="px-3 py-0.5 bg-[#7fc3d4] border border-[#5aafc2] text-sm rounded-sm whitespace-nowrap">Department</span>
            <select value={dept} onChange={(e) => setDept(e.target.value)} className="h-6.5 border border-[#8f8f8f] px-1 text-sm rounded-sm bg-white min-w-[160px]">
              <option value="">All departments</option>
              {departments.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
        </div>
        <SearchSection
          onSearch={setSearch}
          showDateRange
          actions={access.canAdd && hr ? [{ label: "+ New Employee", onClick: () => router.push("/hr-management/employee/new") }] : []}
        />
        <DataTable columns={columns} data={rows} onRowClick={hr ? (r) => router.push(`/hr-management/employee/${r.id}`) : undefined} />
        {!hr && <p className="text-[12px] text-gray-600 mt-1">This is the staff directory. Personal and salary details open only in an HR login.</p>}
        <p className="text-[11px] text-gray-500 mt-1">From / To filter on the date of joining.</p>
      </div>
    </HeaderWrapper>
  );
}
