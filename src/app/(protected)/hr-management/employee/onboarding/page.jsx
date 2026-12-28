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
import { isHrLogin } from "@/lib/hrLogin";
import { Btn, Field, FigureStrip, GridTable, HrDialog, PageLoader, Pill, Section, SelectInput, Tabs, TextInput, fmtDate, hrCall } from "@/components/hr/common/HrKit";

const O = API_ENDPOINTS.HR.ONBOARDING;

function Progress({ done, total, pct }) {
  return (
    <div className="flex items-center gap-2 min-w-[140px]">
      <div className="flex-1 h-2 bg-[#e3e3e3] border border-[#c8c8c8]">
        <div className="h-full bg-[#7fc3d4]" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-[12px] whitespace-nowrap">{done}/{total}</span>
    </div>
  );
}

export default function OnboardingPage() {
  const router = useRouter();
  const [hr] = useState(isHrLogin); // others tick off the tasks that are theirs; HR starts and joins
  const access = getPageAccess({ pageCode: "onboarding", pageType: "LIST" });
  const pageActions = getPageActions({ router });
  const [list, setList] = useState([]);
  const [waiting, setWaiting] = useState([]);
  const [ready, setReady] = useState([]); // appointment letter accepted, not joined yet
  const [join, setJoin] = useState(null); // {row, date}
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("open");
  const [search, setSearch] = useState("");
  const [startOpen, setStartOpen] = useState(false);
  const [startId, setStartId] = useState("");
  const [starting, setStarting] = useState(false);

  const load = useCallback(async () => {
    const [l, w, r] = await Promise.all([
      hrCall({ url: O.LIST, method: "GET" }),
      hr ? hrCall({ url: O.PENDING_START, method: "GET" }) : null,
      hr ? hrCall({ url: O.READY_TO_JOIN, method: "GET" }) : null,
    ]);
    setList(l?.data || []);
    setWaiting(w?.data || []);
    setReady(r?.data || []);
    setLoading(false);
  }, [hr]);

  useEffect(() => {
    if (!access.allowed) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [access.allowed, load]);

  const start = async (empId) => {
    setStarting(true);
    const r = await hrCall({ url: `${O.INIT}${empId}/init`, method: "POST", data: {} }, { success: "Onboarding checklist started" });
    setStarting(false);
    if (r) router.push(`/hr-management/employee/onboarding/${empId}`);
  };

  const markJoined = async () => {
    setStarting(true);
    const r = await hrCall({ url: `${O.JOIN}${join.row.candidate_id}`, method: "POST", data: { date_of_joining: join.date } }, { success: true });
    setStarting(false);
    if (r?.data?.employee_id) router.push(`/hr-management/employee/onboarding/${r.data.employee_id}`);
  };

  const by = (s) => list.filter((r) => r.onboarding_status === s).length;
  const rows = useMemo(() => {
    let r = list;
    if (tab === "open") r = r.filter((x) => x.onboarding_status !== "Completed");
    else if (tab !== "waiting") r = r.filter((x) => x.onboarding_status === tab);
    const q = search.toLowerCase();
    if (q) r = r.filter((x) => [x.emp_code, x.full_name, x.designation, x.department].some((v) => String(v || "").toLowerCase().includes(q)));
    return r.map((x, i) => ({
      ...x,
      sl: i + 1,
      joining: fmtDate(x.date_of_joining),
      nextDue: x.next_due ? fmtDate(x.next_due) : "-",
    }));
  }, [list, tab, search]);

  if (!access.allowed) return <PageNotAvailable />;
  if (loading) return <PageLoader />;

  const columns = [
    { header: "Sl. no", accessor: "sl" },
    { header: "Emp Code", accessor: "emp_code" },
    { header: "Name", accessor: "full_name" },
    { header: "Designation", accessor: "designation" },
    { header: "Department", accessor: "department" },
    { header: "Joining", accessor: "joining" },
    { header: "Tasks Done", accessor: "progress_pct", render: (r) => <Progress done={r.done_tasks} total={r.total_tasks} pct={r.progress_pct} /> },
    { header: "Overdue", accessor: "overdue_tasks", align: "center", render: (r) => r.overdue_tasks ? <span className="text-red-600 font-semibold">{r.overdue_tasks}</span> : "0" },
    { header: "Next Due", accessor: "nextDue" },
    { header: "Onboarding Status", accessor: "onboarding_status", render: (r) => <Pill value={r.onboarding_status} /> },
  ];

  return (
    <HeaderWrapper header={<PageHeader actions={pageActions} />}>
      <div className="p-3">
        <FigureStrip
          items={[
            hr && { label: "Waiting to start", value: waiting.length, sub: "joined, no checklist", tone: waiting.length ? "text-amber-700" : undefined, onClick: () => setTab("waiting"), active: tab === "waiting" },
            { label: "Not started", value: by("Not Started"), onClick: () => setTab("Not Started"), active: tab === "Not Started" },
            { label: "In progress", value: by("In Progress"), onClick: () => setTab("In Progress"), active: tab === "In Progress" },
            { label: "Overdue", value: by("Overdue"), tone: by("Overdue") ? "text-red-600" : undefined, sub: "a task is past its due date", onClick: () => setTab("Overdue"), active: tab === "Overdue" },
            { label: "Completed", value: by("Completed"), tone: "text-green-700", onClick: () => setTab("Completed"), active: tab === "Completed" },
          ].filter(Boolean)}
        />
        {ready.length > 0 && (
          <div className="mb-3">
            <Section title={`Ready to join (${ready.length})`}>
              <GridTable
                rowKey="candidate_id"
                columns={[
                  { key: "full_name", header: "Name" },
                  { key: "designation", header: "Designation", render: (r) => r.designation || "-" },
                  { key: "department", header: "Department", render: (r) => r.department || "-" },
                  { key: "date_of_joining", header: "Joining", render: (r) => fmtDate(r.date_of_joining) },
                  { key: "ref_no", header: "Appointment Letter", render: (r) => (
                    <>
                      <button type="button" className="text-[#1f5f8b] underline cursor-pointer" onClick={() => router.push(`/hr-management/employee/appointment-letter/${r.letter_id}`)}>{r.ref_no}</button> accepted
                    </>
                  ) },
                  { key: "act", header: "", width: 240, align: "center", render: (r) => (
                    r.blocked ? <span className="text-[12px] text-[#9c2b27]">{r.blocked}</span>
                      : access.canAdd ? <Btn size="sm" disabled={starting} onClick={() => setJoin({ row: r, date: r.date_of_joining || "" })}>Mark Joined</Btn> : "-"
                  ) },
                ]}
                rows={ready}
              />
            </Section>
          </div>
        )}
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "open", label: "Open", count: list.length - by("Completed") },
            hr && { value: "waiting", label: "Waiting to Start", count: waiting.length },
            { value: "Overdue", label: "Overdue", count: by("Overdue") },
            { value: "Completed", label: "Completed", count: by("Completed") },
          ].filter(Boolean)}
        />

        {tab === "waiting" ? (
          <GridTable
            empty="Every active employee has an onboarding checklist."
            columns={[
              { key: "sl", header: "Sl. no", width: 60, render: (_, i) => i + 1 },
              { key: "emp_code", header: "Emp Code" },
              { key: "full_name", header: "Name" },
              { key: "designation", header: "Designation" },
              { key: "department", header: "Department" },
              { key: "date_of_joining", header: "Joining", render: (r) => fmtDate(r.date_of_joining) },
              {
                key: "act", header: "", width: 150, align: "center",
                render: (r) => access.canAdd ? <Btn size="sm" disabled={starting} onClick={() => start(r.id)}>Start checklist</Btn> : "-",
              },
            ]}
            rows={waiting}
          />
        ) : (
          <>
            <SearchSection
              onSearch={({ search: s }) => setSearch(s || "")}
              actions={access.canAdd && hr ? [{ label: "+ Start Onboarding", onClick: () => setStartOpen(true) }] : []}
            />
            <DataTable columns={columns} data={rows} onRowClick={(r) => router.push(`/hr-management/employee/onboarding/${r.id}`)} />
          </>
        )}
      </div>

      <HrDialog
        open={!!join}
        onClose={() => setJoin(null)}
        title="Mark as joined"
        footer={
          <>
            <Btn kind="plain" onClick={() => setJoin(null)}>Close</Btn>
            <Btn kind="submit" loading={starting} disabled={!join?.date} onClick={markJoined} data-shortcut="submit">Mark Joined</Btn>
          </>
        }
      >
        <p className="text-[13px]">
          This makes the employee record of <b>{join?.row.full_name}</b> and starts the onboarding checklist. In Recruitment they move to <b>Joined</b>, which can&apos;t be undone.
        </p>
        <Field label="Date of joining" required>
          <TextInput type="date" value={join?.date || ""} onChange={(v) => setJoin((j) => ({ ...j, date: v }))} />
        </Field>
      </HrDialog>

      <HrDialog
        open={startOpen}
        onClose={() => setStartOpen(false)}
        title="Start onboarding"
        footer={
          <>
            <Btn kind="plain" onClick={() => setStartOpen(false)}>Close</Btn>
            <Btn kind="submit" loading={starting} disabled={!startId} onClick={() => start(startId)} data-shortcut="submit">Start checklist</Btn>
          </>
        }
      >
        <p className="text-[12px] text-gray-600">
          Candidates who accept the appointment letter show under <b>Ready to join</b>. Use this for employees added directly in Employee Master.
          Due dates are set from the date of joining and can be changed task by task.
        </p>
        <Field label="Employee" required>
          <SelectInput
            value={startId}
            onChange={setStartId}
            placeholder={waiting.length ? "Select employee" : "No employee is waiting"}
            options={waiting.map((e) => ({ value: e.id, label: `${e.full_name} (${e.emp_code})${e.designation ? ` — ${e.designation}` : ""}` }))}
          />
        </Field>
      </HrDialog>
    </HeaderWrapper>
  );
}
