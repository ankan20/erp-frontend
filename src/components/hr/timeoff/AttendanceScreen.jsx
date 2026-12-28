"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import { API_ENDPOINTS } from "@/config/api.config";
import {
  Btn, Field, FigureStrip, GridTable, HrDialog, Notice, PageLoader, Pill, ReadValue, Section, SelectInput, Tabs,
  TextArea, TextInput, fmtDate, fmtDateTime, hrCall,
} from "@/components/hr/common/HrKit";

const SitePointMap = dynamic(() => import("./SitePointMap"), { ssr: false, loading: () => <div className="h-[380px] border border-[#b5b5b5] bg-[#f7f7f7]" /> });

const A = API_ENDPOINTS.HR.ATTENDANCE;
const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// one colour per day code, in the ERP's muted palette
const CODE_STYLE = {
  P: "bg-[#eef6e9] text-[#2f6b1f]",
  HD: "bg-[#fdf6e3] text-[#7a5b00]",
  A: "bg-[#fbeaea] text-[#9c2b27]",
  WO: "bg-[#f2f2f2] text-gray-600",
  H: "bg-[#eef5fb] text-[#144664]",
  OT: "bg-[#e3f2f7] text-[#1f5f8b] font-semibold",
};
const codeStyle = (c) => CODE_STYLE[c] || (c ? "bg-[#f3eefb] text-[#5b3f8c]" : "");   // leave codes (CL, SL …)
const LEGEND = [["P", "Present"], ["HD", "Half day"], ["A", "Absent"], ["CL / SL …", "On leave"], ["WO", "Weekly off"], ["H", "Holiday"], ["OT", "Worked on off day / holiday"]];

const monthNow = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};
const time = (iso) => (iso ? new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "-");
const dayLabel = (t) => ({ Sunday: "Weekly off", National: "National holiday", Holiday: "Holiday", Working: "Working day" }[t] || t);

function distanceM(lat1, lng1, lat2, lng2) {
  const r = 6371000, rad = (x) => (x * Math.PI) / 180;
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return Math.round(2 * r * Math.asin(Math.sqrt(a)));
}

function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("This browser cannot share location"));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: Math.round(p.coords.accuracy || 0) }),
      (e) => reject(new Error(e.code === 1 ? "Location permission is blocked. Allow location for this site in the browser and try again."
        : "Could not get your location. Turn on location / GPS and try again.")),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  });
}

const mapLink = (lat, lng) => `https://www.google.com/maps?q=${lat},${lng}`;

/* ═══════════════════════════ page ═══════════════════════════ */
export default function AttendanceScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const tab = params.get("tab") || "mine";
  const setTab = (t) => router.replace(`?tab=${t}`, { scroll: false });
  const [month, setMonth] = useState(monthNow());
  const [me, setMe] = useState(null);

  const loadMe = useCallback(async () => {
    const r = await hrCall({ url: A.ME, method: "GET", params: { month } });
    if (r) setMe(r.data);
  }, [month]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load on month change
  useEffect(() => { loadMe(); }, [loadMe]);

  if (!me) return <HeaderWrapper><PageHeader /><PageLoader /></HeaderWrapper>;
  const tabs = [
    { value: "mine", label: "My Attendance" },
    me.can_view_all && { value: "register", label: "Register" },
    { value: "compoff", label: "Comp-off Claims" },
    me.can_manage && { value: "sites", label: "Sites" },
    me.can_manage && { value: "setup", label: "Employee Setup" },
    me.can_manage && { value: "phones", label: "Phones & Selfie" },
  ].filter(Boolean);

  return (
    <HeaderWrapper>
      <PageHeader />
      <div className="p-3 text-[13px]">
        <Tabs tabs={tabs} value={tab} onChange={setTab} />
        {tab === "mine" && <MyAttendance me={me} month={month} setMonth={setMonth} reload={loadMe} />}
        {tab === "register" && <Register canEdit={me.can_manage} />}
        {tab === "compoff" && <CompOffs />}
        {tab === "sites" && <Sites />}
        {tab === "setup" && <Setup />}
        {tab === "phones" && <Phones />}
      </div>
    </HeaderWrapper>
  );
}

/* ═══════════════════════════ my attendance ═══════════════════════════ */
function MyAttendance({ me, month, setMonth, reload }) {
  const [busy, setBusy] = useState(false);
  const [pos, setPos] = useState(null);
  const [blocked, setBlocked] = useState(null);

  if (!me.employee) {
    return <Notice tone="warn">Your login is not linked to an employee record, so you cannot mark attendance. Ask HR to link it on Attendance › Employee Setup.</Notice>;
  }
  const t = me.today_record;
  const appOnly = !!me.settings.device_lock;   // one phone per employee: the browser cannot mark
  const nextAction = !t?.check_in_at ? "in" : !t?.check_out_at ? "out" : null;

  const locate = async () => {
    try {
      const p = await getPosition();
      setPos(p);
      return p;
    } catch (e) {
      setBlocked(e.message);
      return null;
    }
  };

  const mark = async () => {
    setBusy(true);
    setBlocked(null);
    const p = await locate();
    if (p) {
      const r = await hrCall({ url: A.MARK, method: "POST", data: { action: nextAction, ...p } }, { success: true });
      if (r) reload();
    }
    setBusy(false);
  };

  const nearest = pos && me.sites.length
    ? me.sites.map((s) => ({ ...s, d: distanceM(pos.latitude, pos.longitude, s.latitude, s.longitude) })).sort((a, b) => a.d - b.d)
    : [];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 xl:grid-cols-[460px_1fr] gap-3 items-start">
        <Section title={`Today — ${fmtDate(me.today)}`} bodyClass="p-2 space-y-1.5">
          <Field label="Employee"><ReadValue>{me.employee.full_name} ({me.employee.emp_code})</ReadValue></Field>
          <Field label="Day"><ReadValue>{dayLabel(me.today_type)}</ReadValue></Field>
          <Field label="Checked in"><ReadValue>{t?.check_in_at ? `${time(t.check_in_at)} at ${t.check_in_site || "-"}${t.check_in_distance_m != null ? ` (${t.check_in_distance_m} m)` : ""}` : "Not yet"}</ReadValue></Field>
          <Field label="Checked out"><ReadValue>{t?.check_out_at ? `${time(t.check_out_at)} — ${t.work_hours} h` : "Not yet"}</ReadValue></Field>
          {t?.comp_off_status && (
            <Field label="Comp-off"><ReadValue>{t.comp_off_days} day(s) of {t.comp_off_leave} — {t.comp_off_status}</ReadValue></Field>
          )}
          {me.today_type !== "Working" && nextAction && (
            <Notice tone="info">Today is a {dayLabel(me.today_type).toLowerCase()}. Check in and check out to claim leave for the hours you work.</Notice>
          )}
          {appOnly && <Field label="My phone"><ReadValue>{me.phone ? me.phone.model || "Registered" : "Registered at your first check-in"}</ReadValue></Field>}
          {appOnly && nextAction && <Notice tone="info">Attendance is marked from the <b>Edox Flow</b> app on your phone.</Notice>}
          {me.sites.length === 0 && <Notice tone="warn">No attendance site is set up for you. Ask HR to add your site.</Notice>}
          {blocked && <Notice tone="error">{blocked}</Notice>}
          <div className="flex items-center gap-2 pt-1">
            {nextAction && appOnly ? null : nextAction ? (
              <Btn kind={nextAction === "in" ? "approve" : "submit"} loading={busy} onClick={mark} className="min-w-[160px]">
                {nextAction === "in" ? "Check In" : "Check Out"}
              </Btn>
            ) : <span className="font-semibold text-[#2f6b1f]">Done for today.</span>}
            <Btn kind="plain" onClick={locate}>Where am I?</Btn>
          </div>
          <p className="text-[11px] text-gray-600">Your location is read only when you press a button, and is saved with the check-in / check-out.</p>
        </Section>

        <Section title="My sites" bodyClass="p-2">
          <GridTable
            empty="No site"
            rows={nearest.length ? nearest : me.sites}
            columns={[
              { key: "name", header: "Site" },
              { key: "radius_m", header: "Boundary", width: 90, align: "right", render: (s) => `${s.radius_m} m` },
              { key: "d", header: "You are", width: 140, align: "right", render: (s) => (s.d == null ? "-" : (
                <span className={s.d <= s.radius_m ? "text-[#2f6b1f] font-semibold" : "text-[#9c2b27] font-semibold"}>
                  {s.d.toLocaleString("en-IN")} m {s.d <= s.radius_m ? "(inside)" : "(outside)"}
                </span>
              )) },
              { key: "map", header: "", width: 70, render: (s) => <a className="text-[#1f5f8b] underline" href={mapLink(s.latitude, s.longitude)} target="_blank" rel="noreferrer">Map</a> },
            ]}
          />
          {pos && <p className="text-[11px] text-gray-600 mt-1">Your location: {pos.latitude.toFixed(5)}, {pos.longitude.toFixed(5)} (accuracy about {pos.accuracy} m)</p>}
        </Section>
      </div>

      <MonthCalendar me={me} month={month} setMonth={setMonth} />
    </div>
  );
}

function MonthCalendar({ me, month, setMonth }) {
  const first = me.days[0] ? new Date(`${me.days[0].date}T00:00:00`) : null;
  const lead = first ? (first.getDay() + 6) % 7 : 0;
  const s = me.summary || {};
  return (
    <Section title="Month" right={<input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="h-[26px] border border-[#8f8f8f] rounded-sm px-1 bg-white text-[13px] normal-case font-normal" />}>
      <FigureStrip items={[
        { label: "Present", value: s.P || 0, tone: "text-[#2f6b1f]" },
        { label: "Half day", value: s.HD || 0 },
        { label: "Absent", value: s.A || 0, tone: s.A ? "text-[#9c2b27]" : undefined },
        { label: "On leave", value: s.L || 0 },
        { label: "Holidays", value: s.H || 0 },
        { label: "Weekly off", value: s.WO || 0 },
      ]} />
      <div className="grid grid-cols-7 border-l border-t border-[#b5b5b5]">
        {WEEK.map((w) => <div key={w} className="bg-[#d9d9d9] border-r border-b border-[#b5b5b5] px-2 py-1 font-semibold">{w}</div>)}
        {Array.from({ length: lead }).map((_, i) => <div key={`x${i}`} className="border-r border-b border-[#b5b5b5] bg-[#f7f7f7]" />)}
        {me.days.map((d) => {
          const r = d.record;
          return (
            <div key={d.date} className={`border-r border-b border-[#b5b5b5] min-h-[64px] px-1.5 py-1 ${d.date === me.today ? "outline outline-2 outline-[#4d8ea3] -outline-offset-2" : ""}`}>
              <div className="flex items-center justify-between">
                <span className="font-semibold">{Number(d.date.slice(8))}</span>
                {d.code && <span className={`px-1 rounded-sm text-[11px] ${codeStyle(d.code)}`}>{d.code}</span>}
              </div>
              {d.holiday && <div className="text-[11px] text-[#144664] truncate" title={d.holiday}>{d.holiday}</div>}
              {r?.check_in_at && <div className="text-[11px] text-gray-700">{time(r.check_in_at)} – {r.check_out_at ? time(r.check_out_at) : "…"}</div>}
              {r?.comp_off_status && <div className="text-[11px] text-[#1f5f8b]">Comp-off {r.comp_off_days} ({r.comp_off_status})</div>}
            </div>
          );
        })}
      </div>
      <Legend />
    </Section>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap gap-3 mt-2 text-[12px]">
      {LEGEND.map(([c, l]) => (
        <span key={c} className="flex items-center gap-1"><span className={`px-1 rounded-sm ${codeStyle(c.split(" ")[0] === "CL" ? "CL" : c)}`}>{c}</span>{l}</span>
      ))}
    </div>
  );
}

/* ═══════════════════════════ register ═══════════════════════════ */
function Register({ canEdit }) {
  const [month, setMonth] = useState(monthNow());
  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [edit, setEdit] = useState(null);
  const load = useCallback(async () => {
    const r = await hrCall({ url: A.REGISTER, method: "GET", params: { month } });
    setData(r?.data || null);
  }, [month]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load on month change
  useEffect(() => { load(); }, [load]);
  if (!data) return <PageLoader />;
  const rows = data.rows.filter((r) => !search || `${r.full_name} ${r.emp_code} ${r.department}`.toLowerCase().includes(search.toLowerCase()));
  const td = "border border-[#b5b5b5] px-1 py-0.5 text-center text-[11px]";
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <span className="font-semibold">Month</span>
        <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="h-[30px] border border-[#8f8f8f] rounded-sm px-1 bg-white" />
        <span className="text-gray-600">Absences count from {fmtDate(data.tracking_from)}.{canEdit ? " Click a day to enter or correct it." : ""}</span>
        <div className="ml-auto w-64"><TextInput value={search} onChange={setSearch} placeholder="Search employee" /></div>
      </div>
      <div className="overflow-auto border border-[#b5b5b5]">
        <table className="border-collapse text-[12px]">
          <thead className="bg-[#d9d9d9] sticky top-0">
            <tr>
              <th className="border border-[#b5b5b5] px-2 py-1 text-left min-w-[180px] sticky left-0 bg-[#d9d9d9]">Employee</th>
              {data.dates.map((d) => (
                <th key={d.date} title={d.holiday || dayLabel(d.day_type)} className={`border border-[#b5b5b5] px-1 py-0.5 w-[30px] ${d.day_type !== "Working" ? "bg-[#c9c9c9]" : ""}`}>
                  {Number(d.date.slice(8))}<div className="font-normal text-[10px]">{WEEK[(new Date(`${d.date}T00:00:00`).getDay() + 6) % 7][0]}</div>
                </th>
              ))}
              {["P", "HD", "A", "L", "OT"].map((k) => <th key={k} className="border border-[#b5b5b5] px-1.5">{k}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="border border-[#b5b5b5] px-2 py-0.5 sticky left-0 bg-white">
                  {r.full_name}<div className="text-[10px] text-gray-600">{r.emp_code} · {r.department || "-"}</div>
                </td>
                {data.dates.map((d) => {
                  const c = r.cells[d.date] || {};
                  return (
                    <td key={d.date}
                      title={[c.in && `In ${c.in}`, c.out && `Out ${c.out}`, c.hours != null && `${c.hours} h`, c.src === "HR" && "Entered by HR", c.remarks].filter(Boolean).join(" · ")}
                      onClick={() => canEdit && setEdit({ employee: r, date: d.date, cell: c })}
                      className={`${td} ${codeStyle(c.code)} ${canEdit ? "cursor-pointer hover:outline hover:outline-1 hover:outline-[#4d8ea3]" : ""}`}>
                      {c.code}
                    </td>
                  );
                })}
                {["P", "HD", "A", "L", "OT"].map((k) => <td key={k} className={`${td} font-semibold`}>{r.totals[k] || ""}</td>)}
              </tr>
            ))}
            {rows.length === 0 && <tr><td className="px-2 py-4 text-gray-600" colSpan={data.dates.length + 6}>No employees</td></tr>}
          </tbody>
        </table>
      </div>
      <Legend />
      {edit && <EditDay edit={edit} onClose={() => setEdit(null)} onDone={() => { setEdit(null); load(); }} />}
    </div>
  );
}

function EditDay({ edit, onClose, onDone }) {
  const c = edit.cell;
  const statusFromCode = { P: "Present", OT: "Present", HD: "Half Day", A: "Absent" }[c.code] || (c.code && !["WO", "H"].includes(c.code) ? "On Leave" : "Present");
  const [f, setF] = useState({ status: statusFromCode, check_in: c.in || "", check_out: c.out || "", remarks: "" });
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    const r = await hrCall({ url: A.RECORD, method: "PUT", data: { employee_id: edit.employee.id, att_date: edit.date, ...f } }, { success: true });
    setBusy(false);
    if (r) onDone();
  };
  return (
    <HrDialog open title={`${edit.employee.full_name} — ${fmtDate(edit.date)}`} onClose={onClose}
      footer={<><Btn kind="plain" onClick={onClose}>Cancel</Btn><Btn kind="submit" loading={busy} onClick={save} data-shortcut="submit">Save</Btn></>}>
      <Selfies inUrl={c.in_selfie} outUrl={c.out_selfie} />
      {c.src === "GPS" && <Notice tone="info">Marked by the employee with GPS. Your change is saved as an HR entry.</Notice>}
      <Field label="Status" required><SelectInput value={f.status} onChange={(v) => setF({ ...f, status: v })} options={["Present", "Half Day", "Absent", "On Leave", "Holiday", "Week Off"]} /></Field>
      <Field label="In time"><TextInput type="time" value={f.check_in} onChange={(v) => setF({ ...f, check_in: v })} /></Field>
      <Field label="Out time" hint="On a weekly off / holiday the hours decide the comp-off"><TextInput type="time" value={f.check_out} onChange={(v) => setF({ ...f, check_out: v })} /></Field>
      <Field label="Remarks" required><TextArea value={f.remarks} onChange={(v) => setF({ ...f, remarks: v })} placeholder="Why HR is entering / changing this day" /></Field>
    </HrDialog>
  );
}

function Selfies({ inUrl, outUrl }) {
  const shots = [["Check-in selfie", inUrl], ["Check-out selfie", outUrl]].filter(([, u]) => u);
  if (!shots.length) return null;
  return (
    <div className="flex gap-3 mb-1">
      {shots.map(([label, u]) => (
        <a key={label} href={u} target="_blank" rel="noreferrer" className="text-[11px] text-gray-600">
          {/* eslint-disable-next-line @next/next/no-img-element -- file server picture */}
          <img src={u} alt={label} className="h-[120px] w-[96px] object-cover border border-[#b5b5b5] rounded-sm" />
          {label}
        </a>
      ))}
    </div>
  );
}

/* ═══════════════════════════ comp-off claims ═══════════════════════════ */
function CompOffs() {
  const [status, setStatus] = useState("Pending");
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(null);
  const [f, setF] = useState({ days: "", remarks: "" });
  const load = useCallback(async () => {
    const r = await hrCall({ url: A.COMP_OFFS, method: "GET", params: { status } });
    setRows(r?.data || []);
  }, [status]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load on filter change
  useEffect(() => { load(); }, [load]);
  const decide = async (action) => {
    const r = await hrCall({ url: `${A.COMP_OFFS}/${open.id}/decide`, method: "POST", data: { action, ...f } }, { success: true });
    if (r) { setOpen(null); load(); }
  };
  return (
    <div>
      <div className="flex items-center gap-3 mb-2">
        {["Pending", "Approved", "Rejected", "All"].map((s) => (
          <label key={s} className="flex items-center gap-1 cursor-pointer">
            <input type="radio" name="co-status" checked={status === s} onChange={() => setStatus(s)} />{s}
          </label>
        ))}
        <span className="text-gray-600">Leave earned by working on a weekly off or holiday. The rules are on Leave › Settings.</span>
      </div>
      {!rows ? <PageLoader /> : (
        <GridTable
          empty="Nothing here"
          rows={rows}
          columns={[
            { key: "employee_name", header: "Employee", render: (a) => <>{a.employee_name} <span className="text-gray-600">({a.emp_code})</span></> },
            { key: "att_date", header: "Date", width: 110, render: (a) => fmtDate(a.att_date) },
            { key: "day_type", header: "Day", width: 120, render: (a) => dayLabel(a.day_type) },
            { key: "time", header: "In – Out", width: 130, render: (a) => `${time(a.check_in_at)} – ${time(a.check_out_at)}` },
            { key: "work_hours", header: "Hours", width: 60, align: "right" },
            { key: "comp_off_days", header: "Credit", width: 60, align: "right" },
            { key: "comp_off_leave", header: "Leave" },
            { key: "source", header: "Marked by", width: 85, render: (a) => (a.source === "HR" ? "HR" : "GPS") },
            { key: "comp_off_status", header: "Status", width: 90, render: (a) => <Pill value={a.comp_off_status} /> },
            { key: "act", header: "", width: 70, render: (a) => a.comp_off_status === "Pending" && <Btn size="sm" onClick={() => { setF({ days: a.comp_off_days, remarks: "" }); setOpen(a); }}>Decide</Btn> },
          ]}
        />
      )}
      <HrDialog open={!!open} title={`Comp-off — ${open?.employee_name || ""}`} onClose={() => setOpen(null)}
        footer={<><Btn kind="plain" onClick={() => setOpen(null)}>Close</Btn><Btn kind="danger" onClick={() => decide("reject")}>Reject</Btn><Btn kind="approve" onClick={() => decide("approve")}>Approve</Btn></>}>
        {open && <>
          <Field label="Worked"><ReadValue>{fmtDate(open.att_date)} ({dayLabel(open.day_type)}), {open.work_hours} h</ReadValue></Field>
          <Field label="Days to credit" hint="Change only if the hours do not tell the full story"><TextInput type="number" step="0.5" value={f.days} onChange={(v) => setF({ ...f, days: v })} /></Field>
          <Field label="Added to"><ReadValue>{open.comp_off_leave}</ReadValue></Field>
          <Field label="Remarks" hint="Required when rejecting"><TextArea value={f.remarks} onChange={(v) => setF({ ...f, remarks: v })} /></Field>
        </>}
      </HrDialog>
    </div>
  );
}

/* ═══════════════════════════ sites ═══════════════════════════ */
// a finished number inside its range, else null (the server also reads 22.57° N and the like)
const coord = (v, max) => {
  const s = String(v ?? "").trim();
  return /^[+-]?\d+(\.\d+)?$/.test(s) && Math.abs(Number(s)) <= max ? Number(s) : null;
};

function Sites() {
  const [rows, setRows] = useState(null);
  const [edit, setEdit] = useState(null);
  const [locating, setLocating] = useState(false);
  const [text, setText] = useState("");
  const [finding, setFinding] = useState(false);
  const [places, setPlaces] = useState([]);
  const load = useCallback(async () => {
    const r = await hrCall({ url: A.SITES, method: "GET" });
    setRows(r?.data || []);
  }, []);
   
  useEffect(() => { load(); }, [load]);
  const start = (site) => { setText(""); setPlaces([]); setEdit(site); };
  const point = (lat, lng, extra = {}) => setEdit((e) => e && ({ ...e, latitude: Number(lat).toFixed(7), longitude: Number(lng).toFixed(7), _err: null, _note: null, ...extra }));
  const choose = (p) => {
    setPlaces([]);
    // the address follows the search until HR types their own
    if (p.name) setEdit((e) => e && ({ ...e, address: !e.address || e.address === e._found ? p.name : e.address, _found: p.name }));
    point(p.latitude, p.longitude);
  };
  const find = async (what) => {
    if (!what.trim() || finding) return;
    setFinding(true);
    setPlaces([]);
    const r = await hrCall({ url: A.SITE_FIND, method: "POST", data: { text: what } });
    setFinding(false);
    if (!r) return;
    if (r.data.length === 1) choose(r.data[0]);
    else setPlaces(r.data);
  };
  // both numbers or a map link pasted into Latitude / Longitude: fill both boxes
  const pasted = (e) => {
    const t = e.clipboardData.getData("text").trim();
    if (coord(t, 180) != null || !/\d.*[\s,].*\d|https?:|goo\.gl/.test(t)) return;
    e.preventDefault();
    find(t);
  };
  const here = async () => {
    setLocating(true);
    try {
      const p = await getPosition();
      point(p.latitude, p.longitude, {
        _note: `Your device's location, accurate to about ${p.accuracy} m.${p.accuracy > 100 ? " That is not exact (common on a computer): drag the pin to the right spot." : ""}`,
      });
    } catch (err) {
      setEdit((e) => e && ({ ...e, _err: err.message }));
    }
    setLocating(false);
  };
  const save = async () => {
    const { _err, _note, _found, ...data } = edit;
    const r = await hrCall({ url: edit.id ? `${A.SITES}/${edit.id}` : A.SITES, method: edit.id ? "PUT" : "POST", data }, { success: true });
    if (r) { setEdit(null); load(); }
  };
  return (
    <Section title="Attendance sites" right={<Btn onClick={() => start({ name: "", address: "", latitude: "", longitude: "", radius_m: 200, is_active: true })}>Add Site</Btn>}>
      <Notice tone="info">Employees can check in only inside a site boundary. You can set a site from anywhere: search the place, paste a Google Maps link, or click it on the map. At the site itself, press <b>Use my location</b>.</Notice>
      <div className="mt-2">
        {!rows ? <PageLoader /> : (
          <GridTable
            empty="No sites yet"
            rows={rows}
            onRowClick={(s) => start({ ...s })}
            columns={[
              { key: "name", header: "Site" },
              { key: "address", header: "Address", render: (s) => s.address || "-" },
              { key: "pt", header: "Point", width: 200, render: (s) => <a className="text-[#1f5f8b] underline" onClick={(e) => e.stopPropagation()} href={mapLink(s.latitude, s.longitude)} target="_blank" rel="noreferrer">{s.latitude.toFixed(5)}, {s.longitude.toFixed(5)}</a> },
              { key: "radius_m", header: "Boundary", width: 90, align: "right", render: (s) => `${s.radius_m} m` },
              { key: "member_count", header: "Employees", width: 90, align: "right", render: (s) => s.member_count || "All" },
              { key: "is_active", header: "Status", width: 85, render: (s) => <Pill value={s.is_active ? "Active" : "Inactive"} /> },
            ]}
          />
        )}
      </div>
      <p className="text-[11px] text-gray-600 mt-1">&quot;All&quot; = no employee is tied to the site; employees without a site of their own can use every active site.</p>
      <HrDialog open={!!edit} title={edit?.id ? `Edit ${edit.name}` : "Add site"} onClose={() => setEdit(null)} width={680}
        footer={<><Btn kind="plain" onClick={() => setEdit(null)}>Cancel</Btn><Btn kind="submit" onClick={save} data-shortcut="submit">Save Site</Btn></>}>
        {edit && <>
          <Field label="Site name" required><TextInput value={edit.name} onChange={(v) => setEdit({ ...edit, name: v })} /></Field>
          <Field label="Address"><TextInput value={edit.address || ""} onChange={(v) => setEdit({ ...edit, address: v })} /></Field>
          <Field label="Find location" hint="Address or landmark, a Google Maps link, or coordinates like 22.5726, 88.3639">
            <TextInput value={text} onChange={setText} placeholder="Search or paste here"
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); find(text); } }} />
            <Btn kind="plain" loading={finding} onClick={() => find(text)}>Find</Btn>
          </Field>
          {places.length > 0 && (
            <div className="ml-[152px] border border-[#b5b5b5] divide-y divide-[#e2e2e2] max-h-[140px] overflow-auto">
              {places.map((p) => (
                <button key={`${p.latitude},${p.longitude}`} type="button" onClick={() => choose(p)}
                  className="block w-full text-left px-2 py-1 text-[12px] hover:bg-[#eef5fb]">{p.name}</button>
              ))}
            </div>
          )}
          <SitePointMap lat={coord(edit.latitude, 90)} lng={coord(edit.longitude, 180)} radius={edit.radius_m} onPick={point} />
          <p className="text-[11px] text-gray-500">Click the map or drag the pin to the exact spot. The circle is the boundary.</p>
          <Field label="Latitude" required><TextInput value={edit.latitude} onPaste={pasted} onChange={(v) => setEdit({ ...edit, latitude: v })} /></Field>
          <Field label="Longitude" required><TextInput value={edit.longitude} onPaste={pasted} onChange={(v) => setEdit({ ...edit, longitude: v })} /></Field>
          <div className="pl-[152px] flex items-center gap-2">
            <Btn kind="plain" loading={locating} onClick={here}>Use my location</Btn>
            {edit.latitude && edit.longitude && <a className="text-[#1f5f8b] underline" href={mapLink(edit.latitude, edit.longitude)} target="_blank" rel="noreferrer">Check on map</a>}
          </div>
          {edit._err && <Notice tone="error">{edit._err}</Notice>}
          {edit._note && <Notice tone="info">{edit._note}</Notice>}
          <Field label="Boundary (m)" required hint="20 to 5,000 m around the point. 100–300 m suits most sites."><TextInput type="number" value={edit.radius_m} onChange={(v) => setEdit({ ...edit, radius_m: v })} /></Field>
          <label className="flex items-center gap-2 pl-[152px]"><input type="checkbox" checked={!!edit.is_active} onChange={(e) => setEdit({ ...edit, is_active: e.target.checked })} />Active</label>
        </>}
      </HrDialog>
    </Section>
  );
}

/* ═══════════════════════════ employee setup ═══════════════════════════ */
function Setup() {
  const [data, setData] = useState(null);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [edit, setEdit] = useState(null);
  const load = useCallback(async () => {
    const [a, b] = await Promise.all([
      hrCall({ url: A.SETUP, method: "GET" }),
      hrCall({ url: API_ENDPOINTS.HR.LEAVE.USERS, method: "GET" }),
    ]);
    if (a) setData(a.data);
    if (b) setUsers(b.data || []);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load on open
  useEffect(() => { load(); }, [load]);
  const siteName = useMemo(() => Object.fromEntries((data?.sites || []).map((s) => [s.id, s.name])), [data]);
  if (!data) return <PageLoader />;
  const userOpts = users.map((u) => ({ value: u.id, label: `${u.username}${u.emp_code ? ` (${u.emp_code})` : ""}` }));
  const rows = data.rows.filter((r) => !search || `${r.full_name} ${r.emp_code}`.toLowerCase().includes(search.toLowerCase()));
  const save = async () => {
    const r = await hrCall({ url: `${A.SETUP}/${edit.id}`, method: "PUT", data: {
      user_id: edit.user_id || null, reporting_manager_id: edit.reporting_manager_id || null, site_ids: edit.site_ids,
    } }, { success: true });
    if (r) { setEdit(null); load(); }
  };
  const unlinked = data.rows.filter((r) => !r.login).length;
  return (
    <div>
      {unlinked > 0 && <Notice tone="warn">{unlinked} employee(s) have no ERP login linked, so they cannot mark attendance or apply for leave themselves.</Notice>}
      <div className="flex items-center gap-2 my-2">
        <span className="text-gray-600">A login is found by the same employee code automatically; link it here when the codes differ.</span>
        <div className="ml-auto w-64"><TextInput value={search} onChange={setSearch} placeholder="Search employee" /></div>
      </div>
      <GridTable
        rows={rows}
        onRowClick={(r) => setEdit({ id: r.id, name: r.full_name, user_id: r.user_id || r.login?.id || "", reporting_manager_id: r.reporting_manager_id || "", site_ids: r.site_ids })}
        columns={[
          { key: "emp_code", header: "Code", width: 100 },
          { key: "full_name", header: "Employee" },
          { key: "department", header: "Department", render: (r) => r.department || "-" },
          { key: "login", header: "ERP login", render: (r) => (r.login ? <>{r.login.username}{r.login_by === "code" && <span className="text-gray-600"> (same code)</span>}</> : <span className="text-[#9c2b27]">Not linked</span>) },
          { key: "manager", header: "Reporting manager (approves leave)", render: (r) => r.manager || "-" },
          { key: "sites", header: "Sites", render: (r) => (r.site_ids.length ? r.site_ids.map((id) => siteName[id]).filter(Boolean).join(", ") : "Any active site") },
          { key: "act", header: "", width: 60, render: () => <Btn size="sm" kind="plain">Edit</Btn> },
        ]}
      />
      <HrDialog open={!!edit} title={edit?.name} onClose={() => setEdit(null)} width={560}
        footer={<><Btn kind="plain" onClick={() => setEdit(null)}>Cancel</Btn><Btn kind="submit" onClick={save} data-shortcut="submit">Save</Btn></>}>
        {edit && <>
          <Field label="ERP login"><SelectInput value={edit.user_id} onChange={(v) => setEdit({ ...edit, user_id: v })} options={userOpts} placeholder="Not linked" /></Field>
          <Field label="Reporting manager"><SelectInput value={edit.reporting_manager_id} onChange={(v) => setEdit({ ...edit, reporting_manager_id: v })} options={userOpts} placeholder="None" /></Field>
          <Field label="Sites" hint="None ticked = any active site">
            <div className="flex flex-col gap-1 py-1">
              {data.sites.length === 0 && <span className="text-gray-600">No sites yet — add one on the Sites tab.</span>}
              {data.sites.map((s) => (
                <label key={s.id} className="flex items-center gap-2">
                  <input type="checkbox" checked={edit.site_ids.includes(s.id)}
                    onChange={(e) => setEdit({ ...edit, site_ids: e.target.checked ? [...edit.site_ids, s.id] : edit.site_ids.filter((x) => x !== s.id) })} />
                  {s.name} <span className="text-gray-600">({s.radius_m} m)</span>
                </label>
              ))}
            </div>
          </Field>
        </>}
      </HrDialog>
    </div>
  );
}

/* ═══════════════════════════ phones & selfie ═══════════════════════════ */
const SELFIE = [{ value: "off", label: "Off" }, { value: "optional", label: "Optional (employee may skip)" }, { value: "required", label: "Required" }];

function Phones() {
  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(null);      // { kind: "decide" | "remove", row }
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const r = await hrCall({ url: A.PHONES, method: "GET" });
    if (r) setData(r.data);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load on open
  useEffect(() => { load(); }, [load]);
  if (!data) return <PageLoader />;

  const send = async (opts) => {
    setBusy(true);
    const r = await hrCall(opts, { success: true });
    setBusy(false);
    if (r) { setOpen(null); load(); }
  };
  const rule = (d) => send({ url: A.RULES, method: "PUT", data: d });
  const ask = (kind, row) => { setRemarks(""); setOpen({ kind, row }); };
  const decide = (action) => send({ url: `${A.PHONES}/${open.row.id}/decide`, method: "POST", data: { action, remarks } });
  const person = (r) => <>{r.employee_name} <span className="text-gray-600">({r.emp_code})</span></>;
  const rows = data.active.filter((r) => !search || `${r.employee_name} ${r.emp_code} ${r.model}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-3">
      <Section title="Rules" bodyClass="p-2 space-y-1.5">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={data.rules.device_lock} disabled={busy} onChange={(e) => rule({ device_lock: e.target.checked })} />
          Attendance only from the Edox Flow app, one phone for each employee
        </label>
        <p className="text-[11px] text-gray-600">The first phone an employee checks in from is registered to them. Nobody else can mark attendance from it, also after the app is deleted and installed again. When this is off, attendance can also be marked from the website and from any phone.</p>
        <Field label="Selfie"><SelectInput value={data.rules.selfie} disabled={busy} onChange={(v) => v && rule({ selfie: v })} options={SELFIE} /></Field>
      </Section>

      <Section title={`Requests to change phone (${data.pending.length})`}>
        <GridTable
          empty="No requests"
          rows={data.pending}
          columns={[
            { key: "employee_name", header: "Employee", render: person },
            { key: "current_model", header: "Phone now", render: (r) => r.current_model || "-" },
            { key: "model", header: "New phone", render: (r) => r.model || "-" },
            { key: "reason", header: "Reason" },
            { key: "act", header: "", width: 70, render: (r) => <Btn size="sm" onClick={() => ask("decide", r)}>Decide</Btn> },
          ]}
        />
      </Section>

      <Section title={`Registered phones (${data.active.length})`} right={<div className="w-64 normal-case font-normal"><TextInput value={search} onChange={setSearch} placeholder="Search employee or phone" /></div>}>
        <GridTable
          empty="No phones yet. A phone is registered at the first check-in."
          rows={rows}
          columns={[
            { key: "employee_name", header: "Employee", render: person },
            { key: "model", header: "Phone", render: (r) => r.model || "-" },
            { key: "last_used_at", header: "Last used", width: 170, render: (r) => fmtDateTime(r.last_used_at) },
            { key: "decided_by", header: "Approved by", width: 150, render: (r) => r.decided_by || "First check-in" },
            { key: "act", header: "", width: 80, render: (r) => <Btn size="sm" kind="plain" onClick={() => ask("remove", r)}>Remove</Btn> },
          ]}
        />
      </Section>

      <HrDialog open={!!open} title={open?.kind === "remove" ? "Remove phone" : "Change phone"} onClose={() => setOpen(null)}
        footer={open?.kind === "remove"
          ? <><Btn kind="plain" onClick={() => setOpen(null)}>Cancel</Btn><Btn kind="danger" loading={busy} onClick={() => send({ url: `${A.PHONES}/${open.row.id}/remove`, method: "POST", data: { remarks } })}>Remove</Btn></>
          : <><Btn kind="plain" onClick={() => setOpen(null)}>Close</Btn><Btn kind="danger" loading={busy} onClick={() => decide("reject")}>Reject</Btn><Btn kind="approve" loading={busy} onClick={() => decide("approve")}>Approve</Btn></>}>
        {open && <>
          <Field label="Employee"><ReadValue>{person(open.row)}</ReadValue></Field>
          {open.kind === "decide" ? <>
            <Field label="Phone now"><ReadValue>{open.row.current_model || "-"}</ReadValue></Field>
            <Field label="New phone"><ReadValue>{open.row.model || "-"}</ReadValue></Field>
            <Field label="Reason"><ReadValue>{open.row.reason}</ReadValue></Field>
            <Notice tone="info">After approval only the new phone works.</Notice>
          </> : <>
            <Field label="Phone"><ReadValue>{open.row.model || "-"}</ReadValue></Field>
            <Notice tone="warn">The next phone this employee checks in from will be registered without asking you.</Notice>
          </>}
          <Field label="Remarks" hint={open.kind === "decide" ? "Required when rejecting" : undefined}><TextArea value={remarks} onChange={setRemarks} /></Field>
        </>}
      </HrDialog>
    </div>
  );
}
