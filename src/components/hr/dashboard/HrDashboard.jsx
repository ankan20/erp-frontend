"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import { API_ENDPOINTS } from "@/config/api.config";
import {
  Btn, Field, FigureStrip, GridTable, HrDialog, Notice, PageLoader, Pill, ReadValue, Section, SelectInput, Tabs,
  TextInput, fmtDate, fmtMoney, hrCall,
} from "@/components/hr/common/HrKit";
import { hasPayroll } from "@/lib/hrLogin";
import HrCalendar from "./HrCalendar";

const D = API_ENDPOINTS.HR.DASHBOARD;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const time = (iso) => (iso ? new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "-");
const dayLabel = (t) => ({ Sunday: "Weekly off", National: "National holiday", Holiday: "Holiday", Working: "Working day" }[t] || t);
const LETTER_LABEL = { offer: "Offer letter", appointment: "Appointment letter", relieving: "Relieving letter", experience: "Experience letter" };

export default function HrDashboard() {
  const router = useRouter();
  const params = useSearchParams();
  const view = params.get("view") || "";
  const project = params.get("project") || "";
  const dept = params.get("department") || "";
  const [data, setData] = useState(null);

  const setParam = (k, v) => {
    const p = new URLSearchParams(params.toString());
    if (v) p.set(k, v); else p.delete(k);
    router.replace(`?${p.toString()}`, { scroll: false });
  };

  const load = useCallback(async () => {
    const r = await hrCall({ url: D.HOME, method: "GET", params: { view, project_id: project, department: dept } });
    setData(r?.data || { mode: "self" });
  }, [view, project, dept]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load on filter change
  useEffect(() => { load(); }, [load]);

  if (!data) return <HeaderWrapper><PageHeader /><PageLoader /></HeaderWrapper>;
  return (
    <HeaderWrapper>
      <PageHeader />
      <div className="p-3 text-[13px] space-y-3">
        {data.can_hr && (
          <Tabs
            value={data.mode === "hr" ? "hr" : "self"}
            onChange={(v) => setParam("view", v === "hr" ? "" : "self")}
            tabs={[{ value: "hr", label: "All Employees" }, { value: "self", label: "My HR" }]}
          />
        )}
        {data.mode === "hr"
          ? <HrView d={data} project={project} dept={dept} setParam={setParam} />
          : <SelfView d={data} />}
      </div>
    </HeaderWrapper>
  );
}

/* WhatsApp birthday wish: sent by itself at 9 AM; the button is for a day it was missed. wished 1 = already sent. */
function BirthdayWish({ row }) {
  const [sent, setSent] = useState(null);
  const [busy, setBusy] = useState(false);
  const { wished, wish_status: status } = sent || row;
  if (wished) return <Pill value="Done" label={{ delivered: "Wish delivered", read: "Wish read" }[status] || "Wish already sent"} />;
  const send = async (e) => {
    e.stopPropagation(); // the row opens the employee
    setBusy(true);
    const r = await hrCall({ url: D.BIRTHDAY_WISH(row.id), method: "POST" }, { success: true });
    if (r?.data) setSent(r.data);
    setBusy(false);
  };
  return <Btn size="sm" loading={busy} onClick={send}>Send wish</Btn>;
}

/* ═══════════════════════════ HR view ═══════════════════════════ */
function HrView({ d, project, dept, setParam }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const f = d.figures;
  const go = (path) => router.push(path);
  const working = d.day_type === "Working";

  const people = useMemo(() => d.people.filter((p) => (!status || p.today === status)
    && (!search || `${p.full_name} ${p.emp_code} ${p.designation || ""}`.toLowerCase().includes(search.toLowerCase()))),
  [d.people, status, search]);

  const projectOpts = [
    ...d.projects.map((p) => ({ value: String(p.id), label: `${p.code || ""} ${p.name ? `— ${p.name}` : ""} (${p.count})`.trim() })),
    { value: "none", label: `No project (${d.no_project_count})` },
  ];
  const pend = d.pending;
  const waiting = [
    { k: "leave", label: "Leave requests", n: pend.leave, path: "/hr-management/admin/leave?tab=all" },
    { k: "co", label: "Comp-off claims", n: pend.comp_off, path: "/hr-management/admin/attendance?tab=compoff" },
    { k: "onb", label: "Onboarding not finished", n: pend.onboarding, path: "/hr-management/employee/onboarding" },
    { k: "exit", label: "Exits / settlements open", n: pend.exits, path: "/hr-management/employee/fnf" },
  ];

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">Project</span>
        <div className="w-72"><SelectInput value={project} onChange={(v) => setParam("project", v)} placeholder="All projects" options={projectOpts} /></div>
        <span className="font-semibold ml-2">Department</span>
        <div className="w-52"><SelectInput value={dept} onChange={(v) => setParam("department", v)} placeholder="All departments" options={d.departments} /></div>
        <span className="ml-auto text-gray-600">{fmtDate(d.today)} · {dayLabel(d.day_type)}</span>
      </div>
      <p className="text-[11px] text-gray-600 -mt-2">Project comes from the project roles of each employee&apos;s ERP login.</p>

      <FigureStrip items={[
        { label: "Employees", value: f.headcount, sub: f.on_notice ? `${f.on_notice} on notice` : undefined, onClick: () => setStatus("") , active: !status },
        { label: "Present today", value: f.present, tone: "text-[#2f6b1f]", onClick: () => setStatus("Present"), active: status === "Present" },
        { label: "On leave today", value: f.on_leave, onClick: () => setStatus("On leave"), active: status === "On leave" },
        working && { label: "Not marked yet", value: f.not_marked, tone: f.not_marked ? "text-[#7a5b00]" : undefined, onClick: () => setStatus("Not marked"), active: status === "Not marked" },
        { label: "Joined this month", value: f.joined_this_month },
        { label: "No ERP login", value: f.without_login, tone: f.without_login ? "text-[#9c2b27]" : undefined, sub: "can't use self-service", onClick: () => go("/hr-management/admin/attendance?tab=setup") },
      ].filter(Boolean)} />

      <HrCalendar project={project} dept={dept} people={d.people} />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-3 items-start">
        <Section title="Waiting for action" bodyClass="">
          <GridTable rowKey="k" rows={waiting} onRowClick={(w) => go(w.path)} columns={[
            { key: "label", header: "Item" },
            { key: "n", header: "Count", width: 70, align: "right", render: (w) => <b className={w.n ? "text-[#7a5b00]" : "text-gray-500"}>{w.n}</b> },
          ]} />
        </Section>
        {hasPayroll() && <Section title="Payroll" bodyClass="p-2 space-y-1">
          {d.payroll ? <>
            <Field label="Month"><ReadValue>{MONTHS[d.payroll.month - 1]} {d.payroll.year}</ReadValue></Field>
            <Field label="Employees"><ReadValue>{d.payroll.employees}</ReadValue></Field>
            <Field label="Net pay"><ReadValue>{fmtMoney(d.payroll.net)}</ReadValue></Field>
            <Field label="Paid / not paid"><ReadValue>{d.payroll.paid} / {d.payroll.pending}</ReadValue></Field>
          </> : <p className="text-gray-600">No payroll run yet.</p>}
          <Btn size="sm" kind="plain" onClick={() => go("/hr-management/admin/payroll")}>Open Payroll</Btn>
        </Section>}
        {hasPayroll() && <Section title="Statutory (whole company)" bodyClass="p-2 space-y-1">
          {d.statutory ? <>
            <Field label="Still to pay"><ReadValue>{fmtMoney(d.statutory.due)}</ReadValue></Field>
            <Field label="Overdue"><ReadValue><span className={d.statutory.overdue ? "text-[#9c2b27] font-semibold" : ""}>{d.statutory.overdue}</span></ReadValue></Field>
            <Field label="Paid late (year)"><ReadValue>{d.statutory.late}</ReadValue></Field>
          </> : <p className="text-gray-600">No access to Statutory Compliance.</p>}
          {d.statutory && <Btn size="sm" kind="plain" onClick={() => go("/hr-management/admin/statutory-compliance")}>Open Statutory</Btn>}
        </Section>}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 items-start">
        <Section title="Today by department" bodyClass="">
          <GridTable rowKey="department" rows={d.departments_today} empty="No employees" onRowClick={(r) => r.department !== "-" && setParam("department", r.department)} columns={[
            { key: "department", header: "Department" },
            { key: "headcount", header: "Staff", width: 70, align: "right" },
            { key: "present", header: "Present", width: 80, align: "right" },
            { key: "on_leave", header: "On leave", width: 80, align: "right" },
          ]} />
        </Section>
        <Section title="Present today by site" bodyClass="">
          <GridTable rowKey="site" rows={d.by_site} empty="Nobody checked in yet" columns={[
            { key: "site", header: "Site" },
            { key: "count", header: "Present", width: 80, align: "right" },
          ]} />
        </Section>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 items-start">
        <Section title="On leave this week" bodyClass="">
          <GridTable rows={d.on_leave_week} empty="Nobody" columns={[
            { key: "employee_name", header: "Employee" },
            { key: "department", header: "Department", render: (r) => r.department || "-" },
            { key: "leave_type_name", header: "Leave", render: (r) => r.leave_name || r.leave_code || "-" },
            { key: "dates", header: "Dates", width: 190, render: (r) => `${fmtDate(r.from_date)} – ${fmtDate(r.to_date)}` },
          ]} />
        </Section>
        <Section title="Coming up (30 days)" bodyClass="">
          <GridTable rowKey="_k" empty="Nothing coming up" onRowClick={(r) => r.id && go(`/hr-management/employee/${r.id}`)}
            rows={[
              ...d.probation.map((p) => ({ ...p, _k: `p${p.id}`, what: p.overdue ? "Probation ended — confirm" : "Probation ends" })),
              ...d.birthdays.map((p) => ({ ...p, _k: `b${p.id}`, what: "Birthday" })),
              ...d.anniversaries.map((p) => ({ ...p, _k: `a${p.id}`, what: `${p.years} year(s) with us` })),
              ...d.holidays.map((h) => ({ ...h, _k: `h${h.date}`, full_name: h.name, what: `Holiday (${h.type})` })),
            ].sort((a, b) => a.date.localeCompare(b.date))}
            columns={[
              { key: "date", header: "Date", width: 110, render: (r) => fmtDate(r.date) },
              { key: "what", header: "What", width: 200, render: (r) => <span className={r.overdue ? "text-[#9c2b27] font-semibold" : ""}>{r.what}</span> },
              { key: "full_name", header: "Who" },
              { key: "wish", header: "WhatsApp wish", width: 130, align: "center",
                render: (r) => (r.what === "Birthday" && r.date === d.today ? <BirthdayWish row={r} /> : "") },
            ]} />
        </Section>
      </div>

      <Section title={`Employees (${people.length})`}
        right={<div className="flex items-center gap-2 normal-case font-normal">
          {status && <Btn size="sm" kind="plain" onClick={() => setStatus("")}>Show all</Btn>}
          <div className="w-60"><TextInput value={search} onChange={setSearch} placeholder="Search employee" /></div>
        </div>}
        bodyClass="">
        <GridTable rows={people} empty="No employees" onRowClick={(p) => go(`/hr-management/employee/${p.id}`)} columns={[
          { key: "emp_code", header: "Code", width: 95 },
          { key: "full_name", header: "Employee" },
          { key: "designation", header: "Designation", render: (p) => p.designation || "-" },
          { key: "department", header: "Department", render: (p) => p.department || "-" },
          { key: "projects", header: "Projects", render: (p) => p.projects.join(", ") || "-" },
          { key: "today", header: "Today", width: 110, render: (p) => <Pill value={p.today === "-" ? null : p.today} label={p.leave ? `Leave: ${p.leave}` : undefined} /> },
          { key: "time", header: "In – Out", width: 130, render: (p) => (p.check_in ? `${time(p.check_in)} – ${p.check_out ? time(p.check_out) : "…"}` : "-") },
          { key: "site", header: "Site", render: (p) => p.site || "-" },
        ]} />
      </Section>
    </>
  );
}

/* ═══════════════════════════ my view ═══════════════════════════ */
function SelfView({ d }) {
  const router = useRouter();
  const [slip, setSlip] = useState(null);
  const go = (path) => router.push(path);
  const e = d.employee;

  if (!e) {
    return (
      <>
        <Notice tone="warn">
          Your login ({d.user?.username}) is not linked to an employee record, so attendance, leave and payslips are not available.
          Ask HR to link it on the employee&apos;s page or on Attendance › Employee Setup.
        </Notice>
        <Holidays rows={d.holidays} />
      </>
    );
  }
  const t = d.today_record;
  const ms = d.month_summary || {};
  const openSlip = async (p) => {
    const r = await hrCall({ url: `${D.MY_PAYSLIP}${p.id}`, method: "GET" });
    if (r?.data) setSlip(r.data);
  };
  const approvals = (d.approvals?.leave || 0) + (d.approvals?.comp_off || 0);

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-[#d0d0d0] pb-2">
        <span className="text-[16px] font-semibold">{e.full_name}</span>
        <span className="text-gray-700">{e.emp_code}</span>
        <Pill value={e.employee_status} />
        <span className="text-gray-700">{[e.designation, e.department, e.work_location].filter(Boolean).join(" · ")}</span>
        <span className="text-gray-700">Joined {fmtDate(e.date_of_joining)}</span>
        <span className="text-gray-700">Reports to {e.manager || "-"}</span>
        {e.projects?.length > 0 && <span className="text-gray-700">Projects: {e.projects.map((p) => p.code || p.name).join(", ")}</span>}
      </div>

      {approvals > 0 && (
        <Notice tone="warn">
          Waiting for you:{" "}
          {d.approvals.leave > 0 && <a className="text-[#1f5f8b] underline cursor-pointer" onClick={() => go("/hr-management/admin/leave?tab=approvals")}>{d.approvals.leave} leave request(s)</a>}
          {d.approvals.leave > 0 && d.approvals.comp_off > 0 && ", "}
          {d.approvals.comp_off > 0 && <a className="text-[#1f5f8b] underline cursor-pointer" onClick={() => go("/hr-management/admin/attendance?tab=compoff")}>{d.approvals.comp_off} comp-off claim(s)</a>}
        </Notice>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-[420px_1fr] gap-3 items-start">
        <Section title={`Today — ${fmtDate(d.today)}`} bodyClass="p-2 space-y-1.5">
          <Field label="Day"><ReadValue>{dayLabel(d.day_type)}</ReadValue></Field>
          <Field label="Checked in"><ReadValue>{t?.check_in_at ? `${time(t.check_in_at)}${t.check_in_site ? ` at ${t.check_in_site}` : ""}` : "Not yet"}</ReadValue></Field>
          <Field label="Checked out"><ReadValue>{t?.check_out_at ? `${time(t.check_out_at)} — ${t.work_hours} h` : "Not yet"}</ReadValue></Field>
          <div className="flex gap-2 pt-1">
            <Btn kind={!t?.check_in_at ? "approve" : "submit"} onClick={() => go("/hr-management/admin/attendance")}>
              {!t?.check_in_at ? "Check In" : !t?.check_out_at ? "Check Out" : "My Attendance"}
            </Btn>
            <Btn kind="plain" onClick={() => go("/hr-management/admin/leave")}>Apply Leave</Btn>
          </div>
          {d.sites === 0 && <p className="text-[11px] text-[#9c2b27]">No attendance site is set up for you yet.</p>}
        </Section>
        <div className="space-y-3">
          <Section title="Leave balance" bodyClass="p-2">
            <FigureStrip items={(d.balances || []).map((b) => ({
              label: b.name, value: b.available ?? b.balance,
              sub: b.pending ? `${b.pending} waiting` : (b.comp_off ? `${b.comp_off} earned` : `of ${b.credited}`),
              onClick: () => go("/hr-management/admin/leave"),
            }))} />
          </Section>
          <Section title="This month" bodyClass="p-2">
            <FigureStrip items={[
              { label: "Present", value: ms.P || 0, tone: "text-[#2f6b1f]" },
              { label: "Half day", value: ms.HD || 0 },
              { label: "Absent", value: ms.A || 0, tone: ms.A ? "text-[#9c2b27]" : undefined },
              { label: "On leave", value: ms.L || 0 },
              { label: "Holidays", value: ms.H || 0 },
            ].map((x) => ({ ...x, onClick: () => go("/hr-management/admin/attendance") }))} />
          </Section>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 items-start">
        <Section title="My leave requests" right={<Btn size="sm" onClick={() => go("/hr-management/admin/leave")}>+ Apply Leave</Btn>} bodyClass="">
          <GridTable rows={d.requests || []} empty="No requests yet" onRowClick={() => go("/hr-management/admin/leave")} columns={[
            { key: "request_no", header: "Request", width: 120 },
            { key: "leave_type_name", header: "Leave", render: (r) => r.leave_name || r.leave_code || "-" },
            { key: "dates", header: "Dates", render: (r) => `${fmtDate(r.from_date)}${r.to_date !== r.from_date ? ` – ${fmtDate(r.to_date)}` : ""}` },
            { key: "days", header: "Days", width: 55, align: "right" },
            { key: "status", header: "Status", width: 90, render: (r) => <Pill value={r.status} /> },
          ]} />
        </Section>
        <Section title="My payslips" bodyClass="">
          <GridTable rows={d.payslips || []} empty="No payslip yet" onRowClick={openSlip} columns={[
            { key: "m", header: "Month", render: (p) => `${MONTHS[p.month - 1]} ${p.year}` },
            { key: "gross", header: "Gross", align: "right", render: (p) => fmtMoney(p.gross) },
            { key: "deductions", header: "Deductions", align: "right", render: (p) => fmtMoney(p.deductions + (p.lop || 0)) },
            { key: "net_pay", header: "Net pay", align: "right", render: (p) => <b>{fmtMoney(p.net_pay)}</b> },
            { key: "status", header: "Status", width: 85, render: (p) => <Pill value={p.status} /> },
          ]} />
        </Section>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 items-start">
        <Section title="My letters" bodyClass="">
          <GridTable rows={d.letters || []} empty="No letters" onRowClick={(l) => window.open(`/print/hr-letter/${l.print_uuid}`, "_blank")} columns={[
            { key: "letter_type", header: "Letter", render: (l) => LETTER_LABEL[l.letter_type] || l.letter_type },
            { key: "ref_no", header: "Ref" },
            { key: "letter_date", header: "Date", width: 110, render: (l) => fmtDate(l.letter_date) },
            { key: "status", header: "Status", width: 90, render: (l) => <Pill value={l.status} /> },
          ]} />
        </Section>
        <Holidays rows={d.holidays} />
      </div>

      {d.team?.length > 0 && (
        <Section title={`My team today (${d.team.length})`} bodyClass="">
          <GridTable rows={d.team} columns={[
            { key: "emp_code", header: "Code", width: 95 },
            { key: "full_name", header: "Employee" },
            { key: "designation", header: "Designation", render: (p) => p.designation || "-" },
            { key: "today", header: "Today", width: 110, render: (p) => <Pill value={p.today} /> },
            { key: "check_in", header: "In", width: 90, render: (p) => time(p.check_in) },
          ]} />
        </Section>
      )}

      <HrDialog open={!!slip} title={slip ? `Payslip — ${MONTHS[(slip.month || 1) - 1]} ${slip.year}` : ""} onClose={() => setSlip(null)} width={640}>
        {slip && <>
          <Field label="Paid days"><ReadValue>{slip.days_worked} / {slip.working_days}</ReadValue></Field>
          <div className="grid grid-cols-2 gap-3 mt-2">
            <GridTable rowKey="k" rows={[["Basic", "basic"], ["HRA", "hra"], ["Special allowance", "special_allowance"], ["Other allowances", "other_allowances"], ["Bonus", "bonus"], ["Gross", "gross"]].map(([l, k]) => ({ k, l, v: slip[k] }))}
              columns={[{ key: "l", header: "Earnings" }, { key: "v", header: "Amount", align: "right", width: 110, render: (r) => (r.k === "gross" ? <b>{fmtMoney(r.v)}</b> : fmtMoney(r.v)) }]} />
            <GridTable rowKey="k" rows={[["Provident fund", "pf"], ["ESI", "esi"], ["Professional tax", "pt"], ["TDS", "tds"], ["Total", "total_deductions"]].map(([l, k]) => ({ k, l, v: slip[k] }))}
              columns={[{ key: "l", header: "Deductions" }, { key: "v", header: "Amount", align: "right", width: 110, render: (r) => (r.k === "total_deductions" ? <b>{fmtMoney(r.v)}</b> : fmtMoney(r.v)) }]} />
          </div>
          {slip.lop > 0 && <Notice tone="warn">Loss of pay {fmtMoney(slip.lop)} is already taken off the earnings.</Notice>}
          <div className="border border-[#6a9a4b] bg-[#eef6e9] px-3 py-2 flex justify-between font-semibold text-[15px]">
            <span>Net pay</span><span>{fmtMoney(slip.net_pay)}</span>
          </div>
        </>}
      </HrDialog>
    </>
  );
}

function Holidays({ rows }) {
  return (
    <Section title="Upcoming holidays" bodyClass="">
      <GridTable rowKey="date" rows={rows || []} empty="None" columns={[
        { key: "date", header: "Date", width: 110, render: (h) => fmtDate(h.date) },
        { key: "name", header: "Holiday" },
        { key: "type", header: "Type", width: 100 },
      ]} />
    </Section>
  );
}
