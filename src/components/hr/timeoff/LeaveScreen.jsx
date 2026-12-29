"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import { API_ENDPOINTS } from "@/config/api.config";
import {
  Btn, Field, FigureStrip, GridTable, HrDialog, Notice, PageLoader, Pill, ReadValue, Section, SelectInput, Tabs,
  TextArea, TextInput, fmtDate, fmtDateTime, hrCall, today,
} from "@/components/hr/common/HrKit";

const L = API_ENDPOINTS.HR.LEAVE;
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HOLIDAY_TYPES = ["National", "Festival", "Company", "Optional"];
const YEARS = (() => {
  const y = new Date().getFullYear();
  return [y - 1, y, y + 1].map(String);
})();

const dates = (r) => (r.from_date === r.to_date ? fmtDate(r.from_date) : `${fmtDate(r.from_date)} to ${fmtDate(r.to_date)}`)
  + (r.half_day ? ` (${r.half_day})` : "");

function useEmployees(enabled) {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    if (!enabled) return;
    hrCall({ url: API_ENDPOINTS.HR.EMPLOYEE.LIST, method: "GET" }).then((r) => {
      const list = Array.isArray(r?.data) ? r.data : r?.data?.employees || [];
      setRows(list.filter((e) => e.employee_status !== "Inactive"));
    });
  }, [enabled]);
  return rows;
}

/* ═══════════════════════════ page ═══════════════════════════ */
export default function LeaveScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const tab = params.get("tab") || "mine";
  const setTab = (t) => router.replace(`?tab=${t}`, { scroll: false });
  const [me, setMe] = useState(null);

  const loadMe = useCallback(async () => {
    const r = await hrCall({ url: L.ME, method: "GET" });
    if (r) setMe(r.data);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load on open
  useEffect(() => { loadMe(); }, [loadMe]);

  if (!me) {
    return <HeaderWrapper><PageHeader /><PageLoader /></HeaderWrapper>;
  }
  const tabs = [
    { value: "mine", label: "My Leave" },
    (me.approvals_waiting > 0 || me.can_view_all) && { value: "approvals", label: "Approvals", count: me.approvals_waiting },
    me.can_view_all && { value: "all", label: "All Requests" },
    me.can_view_all && { value: "balances", label: "Balances" },
    { value: "holidays", label: "Holidays" },
    me.can_manage && { value: "settings", label: "Settings" },
  ].filter(Boolean);

  return (
    <HeaderWrapper>
      <PageHeader />
      <div className="p-3 text-[13px]">
        <Tabs tabs={tabs} value={tab} onChange={setTab} />
        {tab === "mine" && <MyLeave me={me} reload={loadMe} />}
        {tab === "approvals" && <Approvals reload={loadMe} />}
        {tab === "all" && <AllRequests me={me} />}
        {tab === "balances" && <Balances me={me} />}
        {tab === "holidays" && <Holidays me={me} />}
        {tab === "settings" && me.can_manage && <Settings />}
      </div>
    </HeaderWrapper>
  );
}

/* ═══════════════════════════ my leave ═══════════════════════════ */
const EMPTY = { leave_type_id: "", from_date: "", to_date: "", half_day: "", reason: "", contact_during_leave: "", employee_id: "" };

function ApplyForm({ me, onDone }) {
  const [f, setF] = useState(EMPTY);
  const [err, setErr] = useState({});
  const [pvRaw, setPv] = useState(null);
  const [saving, setSaving] = useState(false);
  const employees = useEmployees(me.can_manage);
  const set = (k) => (v) => setF((p) => ({ ...p, [k]: v, ...(k === "from_date" && (!p.to_date || p.to_date < v) ? { to_date: v } : {}) }));
  const type = me.types.find((t) => String(t.id) === String(f.leave_type_id));
  const bal = (me.balances || []).find((b) => String(b.id) === String(f.leave_type_id));
  const single = f.from_date && f.from_date === f.to_date;

  const datesOk = !!(f.from_date && f.to_date && f.to_date >= f.from_date);
  const pv = datesOk ? pvRaw : null;
  useEffect(() => {
    if (!datesOk) return undefined;
    const t = setTimeout(async () => {
      const r = await hrCall({ url: L.PREVIEW, method: "GET", params: { from_date: f.from_date, to_date: f.to_date, half_day: single ? f.half_day : "" } });
      setPv(r?.data || null);
    }, 250);
    return () => clearTimeout(t);
  }, [datesOk, f.from_date, f.to_date, f.half_day, single]);

  const submit = async () => {
    const e = {};
    if (!f.leave_type_id) e.leave_type_id = 1;
    if (!f.from_date) e.from_date = 1;
    if (!f.to_date) e.to_date = 1;
    if (!f.reason.trim()) e.reason = 1;
    setErr(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    const r = await hrCall({ url: L.REQUESTS, method: "POST", data: { ...f, half_day: single ? f.half_day : "" } }, { success: true });
    setSaving(false);
    if (r) { setF(EMPTY); setPv(null); onDone(); }
  };

  return (
    <Section title="Apply for leave" bodyClass="p-2 space-y-1.5">
      {me.can_manage && (
        <Field label="For employee" hint="HR only: leave it blank to apply for yourself">
          <SelectInput value={f.employee_id} onChange={set("employee_id")} placeholder="Myself"
            options={employees.map((e) => ({ value: e.id, label: `${e.full_name} (${e.emp_code})` }))} />
        </Field>
      )}
      <Field label="Leave type" required>
        <SelectInput value={f.leave_type_id} onChange={set("leave_type_id")} error={err.leave_type_id}
          options={me.types.map((t) => {
            const b = (me.balances || []).find((x) => x.id === t.id);
            return { value: t.id, label: `${t.name}${t.allow_negative ? "" : b ? ` — ${b.available} available` : ""}` };
          })} />
      </Field>
      <Field label="From" required><TextInput type="date" value={f.from_date} onChange={set("from_date")} error={err.from_date} /></Field>
      <Field label="To" required><TextInput type="date" value={f.to_date} onChange={set("to_date")} error={err.to_date} min={f.from_date} /></Field>
      {single && type?.allow_half_day && (
        <Field label="Half day">
          <SelectInput value={f.half_day} onChange={set("half_day")} placeholder="Full day" options={["First half", "Second half"]} />
        </Field>
      )}
      <Field label="Days">
        <ReadValue>
          {pv ? (
            <span>
              <b>{pv.days}</b> working day{pv.days === 1 ? "" : "s"}
              {pv.skipped?.length > 0 && <span className="text-gray-600"> (not counted: {pv.skipped.map((s) => `${fmtDate(s.date)} ${s.why}`).join(", ")})</span>}
            </span>
          ) : "-"}
        </ReadValue>
      </Field>
      <Field label="Reason" required><TextArea value={f.reason} onChange={set("reason")} rows={2} /></Field>
      {err.reason && <div className="text-[11px] text-red-600 pl-[152px]">Reason is required</div>}
      <Field label="Contact on leave"><TextInput value={f.contact_during_leave} onChange={set("contact_during_leave")} placeholder="Phone (optional)" /></Field>
      {bal && pv && !type?.allow_negative && pv.days > bal.available && (
        <Notice tone="error">Only {bal.available} day(s) of {bal.name} available. Pick fewer days or another leave type.</Notice>
      )}
      <div className="flex items-center gap-2 pt-1">
        <span className="text-[12px] text-gray-600">
          {f.employee_id ? "Goes to the employee's reporting manager and the leave approvers."
            : me.approvers?.length ? <>Goes to: <b>{me.approvers.join(", ")}</b> (ERP bell and email)</> : "No approver is set for you — HR will decide."}
        </span>
        <Btn kind="submit" className="ml-auto" loading={saving} onClick={submit} data-shortcut="submit">Send Request</Btn>
      </div>
    </Section>
  );
}

function MyLeave({ me, reload }) {
  const [withdraw, setWithdraw] = useState(null);
  if (!me.employee && !me.can_manage) {
    return <Notice tone="warn">Your login is not linked to an employee record, so there is no leave balance to show. Ask HR to link it on Attendance › Employee Setup.</Notice>;
  }
  const doWithdraw = async () => {
    const r = await hrCall({ url: `${L.REQUESTS}/${withdraw.id}/cancel`, method: "POST", data: {} }, { success: true });
    if (r) { setWithdraw(null); reload(); }
  };
  return (
    <div className="space-y-3">
      {me.employee ? (
        <>
          <div className="text-[13px]">
            <b>{me.employee.full_name}</b> ({me.employee.emp_code}) · {me.employee.designation || "-"} · {me.employee.department || "-"} · Year {me.year}
          </div>
          <FigureStrip items={(me.balances || []).filter((b) => !b.allow_negative || b.taken).map((b) => ({
            label: b.name, value: b.balance,
            sub: [b.pending ? `${b.pending} waiting` : null, b.taken ? `${b.taken} taken` : null, b.comp_off ? `${b.comp_off} earned` : null].filter(Boolean).join(", ") || `of ${b.credited}`,
            tone: b.balance <= 0 ? "text-[#9c2b27]" : undefined,
          }))} />
        </>
      ) : (
        <Notice tone="warn">Your login is not linked to an employee record. You can still apply on behalf of an employee below.</Notice>
      )}
      <div className="grid grid-cols-1 xl:grid-cols-[520px_1fr] gap-3 items-start">
        <ApplyForm me={me} onDone={reload} />
        <div className="space-y-3">
          <Section title="My requests">
            <GridTable
              empty="No leave requests yet"
              rows={me.requests || []}
              columns={[
                { key: "request_no", header: "Request", width: 130 },
                { key: "leave_name", header: "Leave" },
                { key: "dates", header: "Dates", render: dates },
                { key: "days", header: "Days", align: "right", width: 55 },
                { key: "status", header: "Status", width: 95, render: (r) => <Pill value={r.status} /> },
                { key: "decision_remarks", header: "Remarks", render: (r) => r.decision_remarks || (r.status === "Pending" ? "Waiting for approval" : "-") },
                { key: "act", header: "", width: 85, render: (r) => r.status === "Pending" && <Btn size="sm" kind="plain" onClick={() => setWithdraw(r)}>Withdraw</Btn> },
              ]}
            />
          </Section>
          <Section title="Leave earned for working on weekly off / holidays">
            <GridTable
              empty="None yet. Check in and out on a Sunday or holiday to earn comp-off."
              rows={me.comp_offs || []}
              columns={[
                { key: "att_date", header: "Date", width: 110, render: (a) => fmtDate(a.att_date) },
                { key: "day_type", header: "Day", width: 100, render: (a) => (a.day_type === "Sunday" ? "Weekly off" : a.day_type === "National" ? "National holiday" : "Holiday") },
                { key: "work_hours", header: "Hours", align: "right", width: 60 },
                { key: "comp_off_days", header: "Credit", align: "right", width: 60 },
                { key: "comp_off_leave", header: "Added to" },
                { key: "comp_off_status", header: "Status", width: 95, render: (a) => <Pill value={a.comp_off_status} /> },
              ]}
            />
          </Section>
          <Section title="Upcoming holidays">
            <GridTable
              empty="No holidays entered"
              rows={me.upcoming_holidays || []}
              columns={[
                { key: "holiday_date", header: "Date", width: 120, render: (h) => fmtDate(h.holiday_date) },
                { key: "name", header: "Holiday" },
                { key: "holiday_type", header: "Type", width: 100 },
              ]}
            />
          </Section>
        </div>
      </div>
      <HrDialog open={!!withdraw} title={`Withdraw ${withdraw?.request_no || ""}`} onClose={() => setWithdraw(null)}
        footer={<><Btn kind="plain" onClick={() => setWithdraw(null)}>Keep</Btn><Btn kind="danger" onClick={doWithdraw}>Withdraw Request</Btn></>}>
        <p>Withdraw your {withdraw?.leave_name} request for {withdraw && dates(withdraw)}? The approvers will be told.</p>
      </HrDialog>
    </div>
  );
}

/* ═══════════════════════════ approvals ═══════════════════════════ */
function DecideDialog({ req, onClose, onDone }) {
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);
  if (!req) return null;
  const go = async (action) => {
    setBusy(true);
    const r = await hrCall({ url: `${L.REQUESTS}/${req.id}/decide`, method: "POST", data: { action, remarks } }, { success: true });
    setBusy(false);
    if (r) { setRemarks(""); onDone(); }
  };
  return (
    <HrDialog open title={`${req.request_no} — ${req.employee_name}`} onClose={onClose} width={560}
      footer={<>
        <Btn kind="plain" onClick={onClose}>Close</Btn>
        <Btn kind="danger" loading={busy} onClick={() => go("reject")}>Reject</Btn>
        <Btn kind="approve" loading={busy} onClick={() => go("approve")}>Approve</Btn>
      </>}>
      <Field label="Employee"><ReadValue>{req.employee_name} ({req.emp_code}) · {req.department || "-"}</ReadValue></Field>
      <Field label="Leave"><ReadValue>{req.leave_name}</ReadValue></Field>
      <Field label="Dates"><ReadValue>{dates(req)} · <b>{req.days} day(s)</b></ReadValue></Field>
      <Field label="Reason"><ReadValue>{req.reason}</ReadValue></Field>
      {req.contact_during_leave && <Field label="Contact"><ReadValue>{req.contact_during_leave}</ReadValue></Field>}
      <Field label="Remarks" hint="Required when rejecting"><TextArea value={remarks} onChange={setRemarks} /></Field>
    </HrDialog>
  );
}

function Approvals({ reload }) {
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(null);
  const load = useCallback(async () => {
    const r = await hrCall({ url: L.REQUESTS, method: "GET", params: { scope: "approvals" } });
    setRows(r?.data || []);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load on open
  useEffect(() => { load(); }, [load]);
  if (!rows) return <PageLoader />;
  return (
    <Section title="Waiting for your decision">
      <GridTable
        empty="Nothing waiting for you"
        rows={rows}
        onRowClick={setOpen}
        columns={[
          { key: "request_no", header: "Request", width: 130 },
          { key: "employee_name", header: "Employee", render: (r) => <>{r.employee_name} <span className="text-gray-600">({r.emp_code})</span></> },
          { key: "leave_name", header: "Leave" },
          { key: "dates", header: "Dates", render: dates },
          { key: "days", header: "Days", align: "right", width: 55 },
          { key: "reason", header: "Reason" },
          { key: "createdTs", header: "Applied", width: 150, render: (r) => fmtDateTime(r.createdTs) },
          { key: "act", header: "", width: 70, render: (r) => <Btn size="sm" onClick={(e) => { e.stopPropagation(); setOpen(r); }}>Open</Btn> },
        ]}
      />
      <DecideDialog req={open} onClose={() => setOpen(null)} onDone={() => { setOpen(null); load(); reload(); }} />
    </Section>
  );
}

/* ═══════════════════════════ all requests ═══════════════════════════ */
function AllRequests({ me }) {
  const [status, setStatus] = useState("");
  const [rows, setRows] = useState(null);
  const [search, setSearch] = useState("");
  const [cancel, setCancel] = useState(null);
  const [remarks, setRemarks] = useState("");
  const load = useCallback(async () => {
    const r = await hrCall({ url: L.REQUESTS, method: "GET", params: { scope: "all", status } });
    setRows(r?.data || []);
  }, [status]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load on filter change
  useEffect(() => { load(); }, [load]);
  const shown = (rows || []).filter((r) => !search || `${r.employee_name} ${r.emp_code} ${r.request_no}`.toLowerCase().includes(search.toLowerCase()));
  const doCancel = async () => {
    const r = await hrCall({ url: `${L.REQUESTS}/${cancel.id}/cancel`, method: "POST", data: { remarks } }, { success: true });
    if (r) { setCancel(null); setRemarks(""); load(); }
  };
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-2">
        {["", "Pending", "Approved", "Rejected", "Cancelled"].map((s) => (
          <label key={s || "all"} className="flex items-center gap-1 cursor-pointer">
            <input type="radio" name="lr-status" checked={status === s} onChange={() => setStatus(s)} />{s || "All"}
          </label>
        ))}
        <div className="ml-auto w-64"><TextInput value={search} onChange={setSearch} placeholder="Search employee or request no" /></div>
      </div>
      {!rows ? <PageLoader /> : (
        <GridTable
          empty="No requests"
          rows={shown}
          columns={[
            { key: "request_no", header: "Request", width: 130 },
            { key: "employee_name", header: "Employee", render: (r) => <>{r.employee_name} <span className="text-gray-600">({r.emp_code})</span></> },
            { key: "department", header: "Department", render: (r) => r.department || "-" },
            { key: "leave_name", header: "Leave" },
            { key: "dates", header: "Dates", render: dates },
            { key: "days", header: "Days", align: "right", width: 55 },
            { key: "status", header: "Status", width: 95, render: (r) => <Pill value={r.status} /> },
            { key: "decided_by_name", header: "Decided by", render: (r) => r.decided_by_name ? <>{r.decided_by_name}<div className="text-[11px] text-gray-600">{r.decision_remarks}</div></> : "-" },
            { key: "createdTs", header: "Created On", width: 150, render: (r) => fmtDateTime(r.createdTs) },
            { key: "act", header: "", width: 75, render: (r) => me.can_manage && ["Pending", "Approved"].includes(r.status) && (
              <Btn size="sm" kind="danger" onClick={() => setCancel(r)}>Cancel</Btn>
            ) },
          ]}
        />
      )}
      <HrDialog open={!!cancel} title={`Cancel ${cancel?.request_no || ""}`} onClose={() => setCancel(null)}
        footer={<><Btn kind="plain" onClick={() => setCancel(null)}>Close</Btn><Btn kind="danger" onClick={doCancel}>Cancel Leave</Btn></>}>
        {cancel?.status === "Approved" && <Notice tone="info">{cancel.days} day(s) go back to the employee&apos;s {cancel.leave_name} balance.</Notice>}
        <Field label="Reason" required><TextArea value={remarks} onChange={setRemarks} /></Field>
      </HrDialog>
    </div>
  );
}

/* ═══════════════════════════ balances ═══════════════════════════ */
function Balances({ me }) {
  const [year, setYear] = useState(String(me.year));
  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [emp, setEmp] = useState(null);
  const load = useCallback(async () => {
    const r = await hrCall({ url: L.BALANCES, method: "GET", params: { year } });
    setData(r?.data || { rows: [], types: [] });
  }, [year]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load on year change
  useEffect(() => { load(); }, [load]);
  if (!data) return <PageLoader />;
  const rows = data.rows.filter((r) => !search || `${r.full_name} ${r.emp_code} ${r.department}`.toLowerCase().includes(search.toLowerCase()));
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <span className="font-semibold">Year</span>
        <div className="w-28"><SelectInput value={year} onChange={setYear} options={YEARS} placeholder="Year" /></div>
        <span className="text-gray-600">Balance shown; waiting-for-approval days in brackets. Click a row for the full history{me.can_manage ? " and to change a balance" : ""}.</span>
        <div className="ml-auto w-64"><TextInput value={search} onChange={setSearch} placeholder="Search employee" /></div>
      </div>
      <GridTable
        empty="No employees"
        rows={rows}
        onRowClick={setEmp}
        columns={[
          { key: "emp_code", header: "Code", width: 100 },
          { key: "full_name", header: "Employee" },
          { key: "department", header: "Department", render: (r) => r.department || "-" },
          ...data.types.map((t) => ({
            key: `t${t.id}`, header: t.code, align: "right", width: 80,
            render: (r) => {
              const b = r.balances[String(t.id)] || {};
              return <span className={b.balance < 0 ? "text-[#9c2b27] font-semibold" : ""}>{b.balance}{b.pending ? <span className="text-gray-600"> ({b.pending})</span> : null}</span>;
            },
          })),
        ]}
      />
      {emp && <LedgerDialog emp={emp} year={year} types={data.types} canEdit={me.can_manage} onClose={() => setEmp(null)} onChanged={load} />}
    </div>
  );
}

function LedgerDialog({ emp, year, types, canEdit, onClose, onChanged }) {
  const [rows, setRows] = useState(null);
  const [f, setF] = useState({ leave_type_id: "", days: "", entry_type: "Adjustment", remarks: "" });
  const load = useCallback(async () => {
    const r = await hrCall({ url: L.LEDGER, method: "GET", params: { employee_id: emp.id, year } });
    setRows(r?.data || []);
  }, [emp.id, year]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load on open
  useEffect(() => { load(); }, [load]);
  const save = async () => {
    const r = await hrCall({ url: L.ADJUST, method: "POST", data: { ...f, employee_id: emp.id, year } }, { success: true });
    if (r) { setF({ leave_type_id: "", days: "", entry_type: "Adjustment", remarks: "" }); load(); onChanged(); }
  };
  return (
    <HrDialog open title={`${emp.full_name} (${emp.emp_code}) — leave history ${year}`} onClose={onClose} width={820}>
      {!rows ? <PageLoader /> : (
        <GridTable
          empty="No entries"
          rows={rows}
          columns={[
            { key: "entry_date", header: "Date", width: 110, render: (r) => fmtDate(r.entry_date) },
            { key: "leave_code", header: "Leave", width: 70 },
            { key: "entry_type", header: "Entry", width: 100 },
            { key: "days", header: "Days", align: "right", width: 70, render: (r) => <span className={r.days < 0 ? "text-[#9c2b27]" : "text-[#2f6b1f]"}>{r.days > 0 ? "+" : ""}{r.days}</span> },
            { key: "remarks", header: "Details", render: (r) => r.remarks || "-" },
          ]}
        />
      )}
      {canEdit && (
        <Section title="Change balance" bodyClass="p-2 space-y-1.5">
          <Field label="Leave type" required>
            <SelectInput value={f.leave_type_id} onChange={(v) => setF({ ...f, leave_type_id: v })} options={types.map((t) => ({ value: t.id, label: t.name }))} />
          </Field>
          <Field label="Entry" required>
            <SelectInput value={f.entry_type} onChange={(v) => setF({ ...f, entry_type: v })} options={["Opening", "Adjustment"]} />
          </Field>
          <Field label="Days" required hint="Use a minus figure to take days away, e.g. -1"><TextInput type="number" step="0.5" value={f.days} onChange={(v) => setF({ ...f, days: v })} /></Field>
          <Field label="Remarks" required><TextInput value={f.remarks} onChange={(v) => setF({ ...f, remarks: v })} placeholder="Why the balance changes" /></Field>
          <div className="flex justify-end"><Btn kind="submit" onClick={save}>Save Change</Btn></div>
        </Section>
      )}
    </HrDialog>
  );
}

/* ═══════════════════════════ holidays ═══════════════════════════ */
function Holidays({ me }) {
  const [year, setYear] = useState(String(me.year));
  const [rows, setRows] = useState(null);
  const [edit, setEdit] = useState(null);
  const load = useCallback(async () => {
    const r = await hrCall({ url: L.HOLIDAYS, method: "GET", params: { year } });
    setRows(r?.data || []);
  }, [year]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load on year change
  useEffect(() => { load(); }, [load]);
  const save = async () => {
    const r = await hrCall({ url: edit.id ? `${L.HOLIDAYS}/${edit.id}` : L.HOLIDAYS, method: edit.id ? "PUT" : "POST", data: edit }, { success: true });
    if (r) { setEdit(null); load(); }
  };
  const remove = async (h) => {
    const r = await hrCall({ url: `${L.HOLIDAYS}/${h.id}`, method: "DELETE" }, { success: true });
    if (r) load();
  };
  return (
    <Section
      title={`Holiday list ${year}`}
      right={<>
        <div className="w-28"><SelectInput value={year} onChange={setYear} options={YEARS} placeholder="Year" /></div>
        {me.can_manage && <Btn onClick={() => setEdit({ holiday_date: "", name: "", holiday_type: "Festival" })}>Add Holiday</Btn>}
      </>}
    >
      <Notice tone="info">
        Working on a holiday earns leave: a <b>National</b> holiday follows the national-holiday rule, the other types follow the holiday rule (Leave › Settings).
      </Notice>
      <div className="mt-2">
        {!rows ? <PageLoader /> : (
          <GridTable
            empty="No holidays for this year"
            rows={rows}
            columns={[
              { key: "holiday_date", header: "Date", width: 120, render: (h) => fmtDate(h.holiday_date) },
              { key: "day", header: "Day", width: 70, render: (h) => WEEKDAYS[(new Date(`${h.holiday_date}T00:00:00`).getDay() + 6) % 7] },
              { key: "name", header: "Holiday" },
              { key: "holiday_type", header: "Type", width: 100 },
              { key: "act", header: "", width: 130, render: (h) => me.can_manage && (
                <div className="flex gap-1">
                  <Btn size="sm" kind="plain" onClick={() => setEdit({ ...h })}>Edit</Btn>
                  <Btn size="sm" kind="danger" onClick={() => remove(h)}>Remove</Btn>
                </div>
              ) },
            ]}
          />
        )}
      </div>
      <HrDialog open={!!edit} title={edit?.id ? "Edit holiday" : "Add holiday"} onClose={() => setEdit(null)}
        footer={<><Btn kind="plain" onClick={() => setEdit(null)}>Cancel</Btn><Btn kind="submit" onClick={save} data-shortcut="submit">Save</Btn></>}>
        {edit && <>
          <Field label="Date" required><TextInput type="date" value={edit.holiday_date} onChange={(v) => setEdit({ ...edit, holiday_date: v })} /></Field>
          <Field label="Name" required><TextInput value={edit.name} onChange={(v) => setEdit({ ...edit, name: v })} /></Field>
          <Field label="Type" required><SelectInput value={edit.holiday_type} onChange={(v) => setEdit({ ...edit, holiday_type: v })} options={HOLIDAY_TYPES} /></Field>
        </>}
      </HrDialog>
    </Section>
  );
}

/* ═══════════════════════════ settings ═══════════════════════════ */
const RULES = [
  ["sunday", "Weekly off (Sunday)"],
  ["national", "National holiday"],
  ["holiday", "Other holiday (festival / company)"],
];

function TimePair({ a, b, onA, onB }) {
  return (
    <div className="flex items-center gap-2 w-full">
      <TextInput type="time" value={a || ""} onChange={onA} /><span>to</span><TextInput type="time" value={b || ""} onChange={onB} />
    </div>
  );
}

/* What the numbers mean for an ordinary day, so HR sees the effect before saving. */
function TimingNote({ office, rules }) {
  const min = (t) => (t ? Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) : 0);
  const text = (m) => [m >= 60 && `${Math.floor(m / 60)} h`, m % 60 && `${m % 60} min`].filter(Boolean).join(" ") || "0 min";
  const day = min(office.end) - min(office.start) - (min(office.breakEnd) - min(office.breakStart));
  const full = Math.round(Number(rules.full_day_hours) * 60), half = Number(rules.half_day_hours), grace = Number(rules.grace_minutes) || 0;
  if (!(day > 0) || !(full > 0)) return null;
  if (full > day) return <Notice tone="error">The office day is {text(day)} without lunch. Full day hours cannot be more than that, or everybody would get a half day.</Notice>;
  const spare = Math.max(day - full, grace);
  return (
    <Notice tone="info">
      Office day: <b>{text(day)}</b> without lunch. Somebody who comes more than {text(spare)} late and leaves at the normal time gets a <b>Half Day</b>
      {" "}(lower Full day hours to allow more). Less than {half} h is <b>Absent</b>. {rules.timing_from ? "" : "Not used in attendance until you give a date."}
    </Notice>
  );
}

function Settings() {
  const [s, setS] = useState(null);
  const [types, setTypes] = useState([]);
  const [users, setUsers] = useState([]);
  const [saving, setSaving] = useState(false);
  const [typeEdit, setTypeEdit] = useState(null);
  const [addUser, setAddUser] = useState("");

  const load = useCallback(async () => {
    const [a, b, c] = await Promise.all([
      hrCall({ url: L.SETTINGS, method: "GET" }),
      hrCall({ url: L.TYPES, method: "GET" }),
      hrCall({ url: L.USERS, method: "GET" }),
    ]);
    if (a) setS(a.data);
    if (b) setTypes(b.data || []);
    if (c) setUsers(c.data || []);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load on open
  useEffect(() => { load(); }, [load]);

  const userName = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u.username])), [users]);
  if (!s) return <PageLoader />;
  const rule = (k, field, v) => setS((p) => ({ ...p, comp_off: { ...p.comp_off, rules: { ...p.comp_off.rules, [k]: { ...p.comp_off.rules[k], [field]: v } } } }));
  const att = (field, v) => setS((p) => ({ ...p, attendance: { ...p.attendance, [field]: v } }));
  const office = (field, v) => setS((p) => ({ ...p, office: { ...p.office, [field]: v } }));
  const save = async () => {
    setSaving(true);
    const r = await hrCall({ url: L.SETTINGS, method: "PUT", data: {
      week_off_days: s.week_off_days, approver_user_ids: s.approver_user_ids, email_notify: s.email_notify,
      comp_off: s.comp_off, attendance: s.attendance, office: s.office,
    } }, { success: "Settings saved" });
    setSaving(false);
    if (r) setS(r.data);
  };
  const saveType = async () => {
    const r = await hrCall({ url: typeEdit.id ? `${L.TYPES}/${typeEdit.id}` : L.TYPES, method: typeEdit.id ? "PUT" : "POST", data: typeEdit }, { success: true });
    if (r) { setTypeEdit(null); load(); }
  };
  const activeTypes = types.filter((t) => t.is_active);
  const num = "w-20 h-[26px] border border-[#8f8f8f] rounded-sm px-1 text-right";

  return (
    <div className="space-y-3">
      <Section title="Leave earned for working on a weekly off or holiday (comp-off)">
        <Notice tone="info">
          When an employee checks in and out on one of these days (or HR enters the attendance), the hours decide the credit.
          {s.comp_off.auto_approve ? " Credits are added straight away." : " The reporting manager / leave approvers approve it first."}
        </Notice>
        <table className="w-full border-collapse mt-2">
          <thead className="bg-[#d9d9d9]">
            <tr>
              {["Day worked", "On", "Leave that goes up", "Full day: hours at least", "Full day: days credited", "Half day: hours at least", "Half day: days credited"].map((h) => (
                <th key={h} className="border border-[#b5b5b5] px-2 py-1 text-left font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {RULES.map(([k, label]) => {
              const r = s.comp_off.rules[k];
              return (
                <tr key={k}>
                  <td className="border border-[#b5b5b5] px-2 py-1 font-semibold">{label}</td>
                  <td className="border border-[#b5b5b5] px-2 py-1 text-center"><input type="checkbox" checked={!!r.enabled} onChange={(e) => rule(k, "enabled", e.target.checked)} /></td>
                  <td className="border border-[#b5b5b5] px-2 py-1">
                    <select value={r.leave_type_id || ""} onChange={(e) => rule(k, "leave_type_id", e.target.value ? Number(e.target.value) : null)} className="h-[26px] border border-[#8f8f8f] rounded-sm px-1 w-full bg-white">
                      {activeTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                  </td>
                  {["full_day_hours", "full_day_credit", "half_day_hours", "half_day_credit"].map((f) => (
                    <td key={f} className="border border-[#b5b5b5] px-2 py-1">
                      <input type="number" min="0" step={f.endsWith("credit") ? "0.5" : "1"} value={r[f]} onChange={(e) => rule(k, f, e.target.value)} className={num} />
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
        <label className="flex items-center gap-2 mt-2">
          <input type="checkbox" checked={!!s.comp_off.auto_approve} onChange={(e) => setS({ ...s, comp_off: { ...s.comp_off, auto_approve: e.target.checked } })} />
          Add the credit straight away (no approval)
        </label>
      </Section>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 items-start">
        <Section title="Who approves leave" bodyClass="p-2 space-y-2">
          <p>Every request goes to the employee&apos;s <b>reporting manager</b> (set on Attendance › Employee Setup) and to these people:</p>
          <div className="flex flex-wrap gap-1.5">
            {(s.approver_user_ids || []).length === 0 && <span className="text-gray-600">Nobody added.</span>}
            {(s.approver_user_ids || []).map((id) => (
              <span key={id} className="inline-flex items-center gap-1 border border-[#6d9dc5] bg-[#e8f2ff] rounded-sm px-1.5 py-px">
                {userName[id] || `User ${id}`}
                <button className="text-[#9c2b27]" onClick={() => setS({ ...s, approver_user_ids: s.approver_user_ids.filter((x) => x !== id) })} aria-label="Remove">x</button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <div className="flex-1"><SelectInput value={addUser} onChange={setAddUser} placeholder="Pick a user"
              options={users.filter((u) => !(s.approver_user_ids || []).includes(u.id)).map((u) => ({ value: u.id, label: `${u.username}${u.emp_code ? ` (${u.emp_code})` : ""}` }))} /></div>
            <Btn kind="plain" disabled={!addUser} onClick={() => { setS({ ...s, approver_user_ids: [...(s.approver_user_ids || []), Number(addUser)] }); setAddUser(""); }}>Add</Btn>
          </div>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={!!s.email_notify} onChange={(e) => setS({ ...s, email_notify: e.target.checked })} />
            Also send an email (the ERP bell always shows it)
          </label>
        </Section>

        <Section title="Working week and attendance" bodyClass="p-2 space-y-1.5">
          <Field label="Weekly off">
            <div className="flex flex-wrap gap-3">
              {WEEKDAYS.map((d, i) => (
                <label key={d} className="flex items-center gap-1">
                  <input type="checkbox" checked={(s.week_off_days || []).includes(i)}
                    onChange={(e) => setS({ ...s, week_off_days: e.target.checked ? [...(s.week_off_days || []), i] : s.week_off_days.filter((x) => x !== i) })} />{d}
                </label>
              ))}
            </div>
          </Field>
          <Field label="Count absent from" hint="Unmarked working days before this date are not absent (blank = first attendance marked)">
            <TextInput type="date" value={s.attendance.tracking_from || ""} onChange={(v) => att("tracking_from", v)} />
          </Field>
        </Section>

        <Section title="Office timing and working hours" bodyClass="p-2 space-y-1.5">
          <p className="text-gray-600">One timing for the whole company. The task clock uses it straight away; attendance uses it from the date below.</p>
          <Field label="Office time" required><TimePair a={s.office.start} b={s.office.end} onA={(v) => office("start", v)} onB={(v) => office("end", v)} /></Field>
          <Field label="Lunch" hint="Not counted in the hours. Leave both empty for no lunch break."><TimePair a={s.office.breakStart} b={s.office.breakEnd} onA={(v) => office("breakStart", v)} onB={(v) => office("breakEnd", v)} /></Field>
          <Field label="Attendance from" hint="From this date lunch is taken off and late, early and Absent are marked. Blank = attendance does not follow the office timing. Days already marked do not change.">
            <TextInput type="date" value={s.attendance.timing_from || ""} onChange={(v) => att("timing_from", v)} />
          </Field>
          <Field label="Allowed minutes" hint="Late or early is marked only when it is more than this"><TextInput type="number" min="0" max="120" value={s.attendance.grace_minutes} onChange={(v) => att("grace_minutes", v)} /></Field>
          <Field label="Full day hours"><TextInput type="number" step="0.25" value={s.attendance.full_day_hours} onChange={(v) => att("full_day_hours", v)} /></Field>
          <Field label="Half day hours"><TextInput type="number" step="0.25" value={s.attendance.half_day_hours} onChange={(v) => att("half_day_hours", v)} /></Field>
          <TimingNote office={s.office} rules={s.attendance} />
        </Section>
      </div>

      <div className="flex justify-end"><Btn kind="submit" loading={saving} onClick={save} data-shortcut="submit">Save Settings</Btn></div>

      <Section title="Leave types" right={<Btn onClick={() => setTypeEdit({ code: "", name: "", annual_quota: 0, carry_forward: false, allow_half_day: true, allow_negative: false, is_paid: true, is_active: true })}>Add Leave Type</Btn>}>
        <GridTable
          rows={types}
          onRowClick={(t) => setTypeEdit({ ...t })}
          columns={[
            { key: "code", header: "Code", width: 70 },
            { key: "name", header: "Name" },
            { key: "annual_quota", header: "Days a year", align: "right", width: 100 },
            { key: "carry_forward", header: "Carry forward", width: 110, render: (t) => (t.carry_forward ? "Yes" : "No") },
            { key: "allow_half_day", header: "Half day", width: 80, render: (t) => (t.allow_half_day ? "Yes" : "No") },
            { key: "is_paid", header: "Paid", width: 70, render: (t) => (t.is_paid ? "Yes" : "No (loss of pay)") },
            { key: "allow_negative", header: "No balance needed", width: 140, render: (t) => (t.allow_negative ? "Yes" : "No") },
            { key: "is_active", header: "Status", width: 85, render: (t) => <Pill value={t.is_active ? "Active" : "Inactive"} /> },
          ]}
        />
      </Section>
      <HrDialog open={!!typeEdit} title={typeEdit?.id ? `Edit ${typeEdit.name}` : "Add leave type"} onClose={() => setTypeEdit(null)}
        footer={<><Btn kind="plain" onClick={() => setTypeEdit(null)}>Cancel</Btn><Btn kind="submit" onClick={saveType} data-shortcut="submit">Save</Btn></>}>
        {typeEdit && <>
          <Field label="Code" required><TextInput value={typeEdit.code} onChange={(v) => setTypeEdit({ ...typeEdit, code: v.toUpperCase() })} /></Field>
          <Field label="Name" required><TextInput value={typeEdit.name} onChange={(v) => setTypeEdit({ ...typeEdit, name: v })} /></Field>
          <Field label="Days a year" hint="Credited every January (part of the year for new joiners)"><TextInput type="number" value={typeEdit.annual_quota} onChange={(v) => setTypeEdit({ ...typeEdit, annual_quota: v })} /></Field>
          {[["carry_forward", "Unused days carry to next year"], ["allow_half_day", "Can be taken for half a day"], ["is_paid", "Paid leave (untick for loss of pay)"], ["allow_negative", "No balance needed"], ["is_active", "Active"]].map(([k, l]) => (
            <label key={k} className="flex items-center gap-2 pl-[152px]">
              <input type="checkbox" checked={!!typeEdit[k]} onChange={(e) => setTypeEdit({ ...typeEdit, [k]: e.target.checked })} />{l}
            </label>
          ))}
        </>}
      </HrDialog>
    </div>
  );
}

export { useEmployees, YEARS };
