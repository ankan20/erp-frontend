"use client";

import { useCallback, useEffect, useState } from "react";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import { API_ENDPOINTS } from "@/config/api.config";
import { hasPayroll } from "@/lib/hrLogin";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { getPageActions } from "@/components/common/PageActionButtons";
import {
  Btn, Field, FigureStrip, GridTable, HrDialog, Notice, PageLoader, Pill, ReadValue, Section, SelectInput, TextInput,
  fmtMoney, hrCall,
} from "@/components/hr/common/HrKit";

const P = API_ENDPOINTS.HR.PAYROLL;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const YEARS = (() => {
  const y = new Date().getFullYear();
  return [y - 2, y - 1, y, y + 1].map(String);
})();

function PayrollPage() {
  const now = new Date();
  const [month, setMonth] = useState(String(now.getMonth() + 1));
  const [year, setYear] = useState(String(now.getFullYear()));
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [entries, setEntries] = useState([]);
  const [summary, setSummary] = useState({});
  const [deptData, setDeptData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [slip, setSlip] = useState(null);
  const [runOpen, setRunOpen] = useState(false);
  const [useAtt, setUseAtt] = useState(true);
  const [running, setRunning] = useState(false);

  const fetchPayroll = useCallback(async () => {
    setLoading(true);
    const params = { month, year, status: statusFilter, search };
    const [a, b] = await Promise.all([
      hrCall({ url: P.LIST, method: "GET", params }),
      hrCall({ url: P.DEPARTMENT_SUMMARY, method: "GET", params: { month, year } }),
    ]);
    setEntries(a?.data?.entries || []);
    setSummary(a?.data?.summary || {});
    setDeptData(b?.data || []);
    setLoading(false);
  }, [month, year, statusFilter, search]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- load on filter change
  useEffect(() => { fetchPayroll(); }, [fetchPayroll]);

  const actions = getPageActions([{ label: "Run Payroll", onClick: () => setRunOpen(true), variant: "primary" }]);

  const openSlip = async (row) => {
    const r = await hrCall({ url: `${P.PAYSLIP}${row.id}`, method: "GET" });
    if (r?.data) setSlip(r.data);
  };
  const runPayroll = async () => {
    setRunning(true);
    const r = await hrCall({ url: P.RUN, method: "POST", data: { month: Number(month), year: Number(year), use_attendance: useAtt } }, { success: "Payroll run created" });
    setRunning(false);
    if (r) { setRunOpen(false); fetchPayroll(); }
  };
  const setStatus = async (status) => {
    const r = await hrCall({ url: `${P.UPDATE_STATUS}${slip.id}/status`, method: "PUT", data: { status } }, { success: `Marked ${status}` });
    if (r) { setSlip({ ...slip, status }); fetchPayroll(); }
  };
  const lopTotal = entries.reduce((s, e) => s + (e.lop || 0), 0);

  return (
    <HeaderWrapper>
      <PageHeader actions={actions} />
      <div className="p-3 text-[13px] space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">Month</span>
          <div className="w-24"><SelectInput value={month} onChange={setMonth} placeholder="Month" options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))} /></div>
          <div className="w-24"><SelectInput value={year} onChange={setYear} placeholder="Year" options={YEARS} /></div>
          <div className="w-32"><SelectInput value={statusFilter} onChange={setStatusFilter} placeholder="All status" options={["Paid", "Pending", "On Hold"]} /></div>
          <div className="w-64 ml-auto"><TextInput value={search} onChange={setSearch} placeholder="Search employee" /></div>
        </div>

        <FigureStrip items={[
          { label: "Employees", value: summary.employee_count ?? 0 },
          { label: "Gross payroll", value: fmtMoney(summary.gross_total || 0) },
          { label: "Deductions", value: fmtMoney(summary.deductions_total || 0), sub: "PF, ESI, PT, TDS" },
          { label: "Net pay", value: fmtMoney(summary.net_total || 0), tone: "text-[#2f6b1f]" },
          { label: "Loss of pay", value: fmtMoney(lopTotal), sub: "from attendance and unpaid leave" },
          { label: "Not paid yet", value: summary.pending_count ?? 0, tone: summary.pending_count ? "text-[#7a5b00]" : undefined },
        ]} />

        {loading ? <PageLoader /> : (
          <div className="grid grid-cols-1 xl:grid-cols-[1fr_300px] gap-3 items-start">
            <Section title={`Salary register — ${MONTHS[Number(month) - 1]} ${year}`}>
              <GridTable
                empty="No payroll for this month. Use Run Payroll."
                rows={entries}
                onRowClick={openSlip}
                columns={[
                  { key: "emp_code", header: "Code", width: 95 },
                  { key: "name", header: "Employee" },
                  { key: "dept", header: "Department", render: (e) => e.dept || "-" },
                  { key: "days", header: "Paid days", width: 85, align: "right", render: (e) => `${e.days_worked} / ${e.working_days}` },
                  { key: "gross", header: "Gross", width: 110, align: "right", render: (e) => fmtMoney(e.gross) },
                  { key: "lop", header: "Loss of pay", width: 100, align: "right", render: (e) => (e.lop ? fmtMoney(e.lop) : "-") },
                  { key: "total_deductions", header: "Deductions", width: 105, align: "right", render: (e) => fmtMoney(e.total_deductions) },
                  { key: "net_pay", header: "Net pay", width: 110, align: "right", render: (e) => <b>{fmtMoney(e.net_pay)}</b> },
                  { key: "status", header: "Status", width: 85, render: (e) => <Pill value={e.status} /> },
                ]}
              />
            </Section>
            <Section title="Department-wise gross">
              <GridTable
                empty="-"
                rowKey="department"
                rows={deptData}
                columns={[
                  { key: "department", header: "Department", render: (d) => d.department || "-" },
                  { key: "count", header: "Staff", width: 50, align: "right" },
                  { key: "gross", header: "Gross", width: 110, align: "right", render: (d) => fmtMoney(d.gross) },
                ]}
              />
            </Section>
          </div>
        )}
      </div>

      <HrDialog open={runOpen} title={`Run payroll — ${MONTHS[Number(month) - 1]} ${year}`} onClose={() => setRunOpen(false)}
        footer={<><Btn kind="plain" onClick={() => setRunOpen(false)}>Cancel</Btn><Btn kind="submit" loading={running} onClick={runPayroll} data-shortcut="submit">Run Payroll</Btn></>}>
        <p>Salary lines are made for every active employee and every employee serving notice, from the salary on their employee record.</p>
        <label className="flex items-start gap-2">
          <input type="checkbox" className="mt-1" checked={useAtt} onChange={(e) => setUseAtt(e.target.checked)} />
          <span>
            Take <b>loss of pay</b> from Attendance and Leave: absent working days, half days, unpaid leave and days before joining are not paid.
            <span className="block text-gray-600">Untick to pay the full month to everyone.</span>
          </span>
        </label>
        <Notice tone="info">Finish the month&apos;s attendance corrections and leave approvals first: the run uses what is there now.</Notice>
      </HrDialog>

      <HrDialog open={!!slip} title={`Payslip — ${slip?.name || ""}`} onClose={() => setSlip(null)} width={700}
        footer={slip && <>
          <Btn kind="plain" onClick={() => setSlip(null)}>Close</Btn>
          {slip.status !== "On Hold" && slip.status !== "Paid" && <Btn kind="draft" onClick={() => setStatus("On Hold")}>Hold</Btn>}
          {slip.status !== "Paid" && <Btn kind="approve" onClick={() => setStatus("Paid")}>Mark Paid</Btn>}
          {slip.status === "Paid" && <Btn kind="plain" onClick={() => setStatus("Pending")}>Mark Not Paid</Btn>}
        </>}>
        {slip && <>
          <div className="grid grid-cols-2 gap-1.5">
            <Field label="Employee"><ReadValue>{slip.name} ({slip.emp_code})</ReadValue></Field>
            <Field label="Period"><ReadValue>{MONTHS[(slip.month || 1) - 1]} {slip.year}</ReadValue></Field>
            <Field label="Department"><ReadValue>{slip.dept}</ReadValue></Field>
            <Field label="Designation"><ReadValue>{slip.designation}</ReadValue></Field>
            <Field label="Paid days"><ReadValue>{slip.days_worked} / {slip.working_days}</ReadValue></Field>
            <Field label="Status"><ReadValue><Pill value={slip.status} /></ReadValue></Field>
          </div>
          <div className="grid grid-cols-2 gap-3 mt-2">
            <GridTable rowKey="k" rows={[["Basic", "basic"], ["HRA", "hra"], ["Special allowance", "special_allowance"], ["Other allowances", "other_allowances"], ["Bonus", "bonus"]].map(([l, k]) => ({ k, l, v: slip[k] }))}
              columns={[{ key: "l", header: "Earnings" }, { key: "v", header: "Amount", align: "right", width: 120, render: (r) => fmtMoney(r.v) }]}
              footer={<tfoot><tr className="bg-[#f7f7f7] font-semibold"><td className="border border-[#b5b5b5] px-2 py-1">Gross</td><td className="border border-[#b5b5b5] px-2 py-1 text-right">{fmtMoney(slip.gross)}</td></tr></tfoot>} />
            <GridTable rowKey="k" rows={[["Provident fund", "pf"], ["ESI", "esi"], ["Professional tax", "pt"], ["TDS", "tds"]].map(([l, k]) => ({ k, l, v: slip[k] }))}
              columns={[{ key: "l", header: "Deductions" }, { key: "v", header: "Amount", align: "right", width: 120, render: (r) => fmtMoney(r.v) }]}
              footer={<tfoot><tr className="bg-[#f7f7f7] font-semibold"><td className="border border-[#b5b5b5] px-2 py-1">Total</td><td className="border border-[#b5b5b5] px-2 py-1 text-right">{fmtMoney(slip.total_deductions)}</td></tr></tfoot>} />
          </div>
          {slip.lop > 0 && <Notice tone="warn">Loss of pay {fmtMoney(slip.lop)} is already taken off the earnings above ({slip.working_days - slip.days_worked} day(s) not paid).</Notice>}
          <div className="border border-[#6a9a4b] bg-[#eef6e9] px-3 py-2 flex justify-between font-semibold text-[15px]">
            <span>Net pay</span><span>{fmtMoney(slip.net_pay)}</span>
          </div>
        </>}
      </HrDialog>
    </HeaderWrapper>
  );
}

// salary pages: only an HR login with the Payroll tick
export default function Page() {
  return hasPayroll() ? <PayrollPage /> : <PageNotAvailable />;
}
