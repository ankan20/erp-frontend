"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { FileSpreadsheet, FileText } from "lucide-react";
import { toast } from "sonner";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import { API_ENDPOINTS } from "@/config/api.config";
import MediaImage, { mediaUrl } from "@/components/common/MediaImage";
import {
  Btn, Field, FigureStrip, GridTable, HrDialog, Notice, PageLoader, Pill, ReadValue, Section, SelectInput, Tabs,
  TextArea, TextInput, fmtDate, fmtDateTime, hrCall,
} from "@/components/hr/common/HrKit";

import { downloadRegisterExcel, downloadRegisterPdf } from "./registerExport";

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

const MARKS = [["Lt", "Came late"], ["Er", "Left early"]];     // under the day's code, when attendance follows the office timing
const marksOf = (c) => [c.late > 0 && "Lt", c.early > 0 && "Er"].filter(Boolean).join(" ");
const span = (m) => [m >= 60 && `${Math.floor(m / 60)} h`, m % 60 && `${m % 60} min`].filter(Boolean).join(" ");
/** "Late 25 min · Left 1 h early" of a day, or "" */
const timingText = (late, early) => [late > 0 && `Late ${span(late)}`, early > 0 && `Left ${span(early)} early`].filter(Boolean).join(" · ");
const clock12 = (hm) => new Date(`2000-01-01T${hm}:00`).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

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

const todayIso = () => {
  const d = new Date();
  return `${monthNow()}-${String(d.getDate()).padStart(2, "0")}`;
};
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
    me.can_view_all && { value: "daily", label: "Daily & Selfies" },
    me.can_view_all && { value: "warnings", label: "Location Warnings", count: me.open_warnings || null },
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
        {tab === "register" && <Register canEdit={me.can_manage} onChanged={loadMe} />}
        {tab === "daily" && <Daily canSettle={me.can_manage} onChanged={loadMe} />}
        {tab === "warnings" && <Warnings onChanged={loadMe} />}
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
          {me.office && <Field label="Office timing"><ReadValue>{clock12(me.office.start)} to {clock12(me.office.end)}{me.office.breakStart ? `, lunch ${clock12(me.office.breakStart)} to ${clock12(me.office.breakEnd)}` : ""}</ReadValue></Field>}
          <Field label="Checked in"><ReadValue>{t?.check_in_at ? `${time(t.check_in_at)} at ${t.check_in_site || t.check_in_place || (t.site_warning ? "a place outside our sites" : "-")}${t.check_in_distance_m != null ? ` (${t.check_in_distance_m} m)` : ""}` : "Not yet"}</ReadValue></Field>
          <Field label="Checked out"><ReadValue>{t?.check_out_at ? `${time(t.check_out_at)} — ${t.work_hours} h` : "Not yet"}</ReadValue></Field>
          {timingText(t?.late_minutes, t?.early_minutes) && <Field label="Late / early"><ReadValue><span className="text-[#b45f06]">{timingText(t.late_minutes, t.early_minutes)}</span></ReadValue></Field>}
          {t?.comp_off_status && (
            <Field label="Comp-off"><ReadValue>{t.comp_off_days} day(s) of {t.comp_off_leave} — {t.comp_off_status}</ReadValue></Field>
          )}
          {me.today_type !== "Working" && nextAction && (
            <Notice tone="info">Today is a {dayLabel(me.today_type).toLowerCase()}. Check in and check out to claim leave for the hours you work.</Notice>
          )}
          {appOnly && <Field label="My phone"><ReadValue>{me.phone ? me.phone.model || "Registered" : "Registered at your first check-in"}</ReadValue></Field>}
          {appOnly && nextAction && <Notice tone="info">Attendance is marked from the <b>Edox Flow</b> app on your phone.</Notice>}
          {me.sites.length === 0 && <Notice tone="info">You have no site of your own. You can still mark attendance: if the place is not one of our sites, your location is saved and HR checks it.</Notice>}
          <WarningNote r={t} />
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
            empty="No site of your own"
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
  const [open, setOpen] = useState(null);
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
        ...(s.late || s.early || me.office ? [{ label: "Came late", value: s.late || 0 }, { label: "Left early", value: s.early || 0 }] : []),
      ]} />
      <div className="grid grid-cols-7 border-l border-t border-[#b5b5b5]">
        {WEEK.map((w) => <div key={w} className="bg-[#d9d9d9] border-r border-b border-[#b5b5b5] px-2 py-1 font-semibold">{w}</div>)}
        {Array.from({ length: lead }).map((_, i) => <div key={`x${i}`} className="border-r border-b border-[#b5b5b5] bg-[#f7f7f7]" />)}
        {me.days.map((d) => {
          const r = d.record;
          return (
            <div key={d.date} onClick={r ? () => setOpen(d) : undefined} title={r ? "Click to see the details and selfies" : undefined}
              className={`border-r border-b border-[#b5b5b5] min-h-[64px] px-1.5 py-1 ${r ? "cursor-pointer hover:bg-[#f2f8fb]" : ""} ${d.date === me.today ? "outline outline-2 outline-[#4d8ea3] -outline-offset-2" : ""}`}>
              <div className="flex items-center justify-between">
                <span className="font-semibold">{Number(d.date.slice(8))}</span>
                {d.code && <span className={`px-1 rounded-sm text-[11px] ${codeStyle(d.code)}`}>{d.code}</span>}
              </div>
              {d.holiday && <div className="text-[11px] text-[#144664] truncate" title={d.holiday}>{d.holiday}</div>}
              {r?.check_in_at && <div className="text-[11px] text-gray-700">{time(r.check_in_at)} – {r.check_out_at ? time(r.check_out_at) : "…"}</div>}
              {timingText(r?.late_minutes, r?.early_minutes) && <div className="text-[11px] text-[#b45f06]">{timingText(r.late_minutes, r.early_minutes)}</div>}
              {r?.site_warning === "Open" && <div className="text-[11px] text-[#9a5b00]">⚠ HR to check place</div>}
              {r?.comp_off_status && <div className="text-[11px] text-[#1f5f8b]">Comp-off {r.comp_off_days} ({r.comp_off_status})</div>}
            </div>
          );
        })}
      </div>
      <Legend />
      <HrDialog open={!!open} title={open ? `My attendance — ${fmtDate(open.date)}` : ""} onClose={() => setOpen(null)}
        footer={<Btn kind="plain" onClick={() => setOpen(null)}>Close</Btn>}>
        {open && <DayDetails r={open.record} />}
      </HrDialog>
    </Section>
  );
}

/* One attendance day in full: times, place and selfies. Used for my own day and by HR. */
function DayDetails({ r }) {
  return (
    <>
      <Selfies inUrl={r.check_in_selfie} outUrl={r.check_out_selfie} />
      <Field label="Status"><ReadValue>{r.status}{r.source === "HR" ? " (entered by HR)" : ""}</ReadValue></Field>
      <Field label="Check in"><Mark r={r} way="in" /></Field>
      <Field label="Check out"><Mark r={r} way="out" /></Field>
      <Field label="Hours"><ReadValue>{r.work_hours != null ? `${r.work_hours} h${r.lunch_minutes ? ` (lunch ${span(r.lunch_minutes)} not counted)` : ""}` : "-"}</ReadValue></Field>
      {timingText(r.late_minutes, r.early_minutes) && <Field label="Late / early"><ReadValue><span className="text-[#b45f06]">{timingText(r.late_minutes, r.early_minutes)}</span></ReadValue></Field>}
      {r.remarks && <Field label="Remarks"><ReadValue>{r.remarks}</ReadValue></Field>}
      <WarningNote r={r} />
    </>
  );
}

/* Time and place of a check-in or check-out: the site, or the address, point and map outside every site. */
function Mark({ r, way }) {
  const at = r[`check_${way}_at`];
  if (!at) return <span className="text-gray-500 py-1">Not marked</span>;
  const site = r[`check_${way}_site`], lat = r[`check_${way}_lat`], lng = r[`check_${way}_lng`];
  const acc = r[`check_${way}_accuracy`], place = r[`check_${way}_place`], far = r[`check_${way}_distance_m`];
  return (
    <div className="py-0.5 leading-snug">
      <span className="font-semibold">{time(at)}</span>
      {site ? <> · {site}{far != null ? ` (${far} m)` : ""}</> : lat != null && r.site_warning && (
        <span className="text-[#9a5b00]"> · Outside every site</span>
      )}
      {!site && lat != null && <div className="text-[12px]">{place || "Address not found"}</div>}
      {lat != null && (
        <div className="text-[11px] text-gray-600">
          <a className="text-[#1f5f8b] underline" onClick={(e) => e.stopPropagation()} href={mapLink(lat, lng)} target="_blank" rel="noreferrer">{lat.toFixed(5)}, {lng.toFixed(5)}</a>
          {acc ? ` · accurate to ${acc} m` : ""}
        </div>
      )}
    </div>
  );
}

function WarningNote({ r }) {
  if (!r?.site_warning) return null;
  if (r.site_warning === "Open") {
    return <Notice tone="warn">⚠ Marked outside every site. The attendance is counted; HR has still to settle this warning.</Notice>;
  }
  return <Notice tone="ok">Outside every site: settled{r.site_warning_by ? ` by ${r.site_warning_by}` : ""}{r.site_warning_at ? `, ${fmtDateTime(r.site_warning_at)}` : ""}. Reason: {r.site_warning_reason}</Notice>;
}

function Legend({ marks }) {
  return (
    <div className="flex flex-wrap gap-3 mt-2 text-[12px]">
      {LEGEND.map(([c, l]) => (
        <span key={c} className="flex items-center gap-1"><span className={`px-1 rounded-sm ${codeStyle(c.split(" ")[0] === "CL" ? "CL" : c)}`}>{c}</span>{l}</span>
      ))}
      {marks && MARKS.map(([c, l]) => <span key={c} className="flex items-center gap-1"><span className="text-[#b45f06] text-[10px] font-semibold">{c}</span>{l}</span>)}
    </div>
  );
}

/* ═══════════════════════════ register ═══════════════════════════ */
function Register({ canEdit, onChanged }) {
  const [month, setMonth] = useState(monthNow());
  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [edit, setEdit] = useState(null);
  const [saving, setSaving] = useState(null);      // "excel" | "pdf" while that file is made
  const load = useCallback(async () => {
    const r = await hrCall({ url: A.REGISTER, method: "GET", params: { month } });
    setData(r?.data || null);
  }, [month]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load on month change
  useEffect(() => { load(); }, [load]);
  if (!data) return <PageLoader />;
  const rows = data.rows.filter((r) => !search || `${r.full_name} ${r.emp_code} ${r.department}`.toLowerCase().includes(search.toLowerCase()));
  const td = "border border-[#b5b5b5] px-1 py-0.5 text-center text-[11px]";
  const totals = [...["P", "HD", "A", "L", "OT"].map((k) => [k, k]), ...(data.timing ? [["Late", "late"], ["Early", "early"]] : [])];
  const download = async (kind) => {
    setSaving(kind);
    try {
      await (kind === "excel" ? downloadRegisterExcel : downloadRegisterPdf)({
        data, rows, codeStyle, legend: LEGEND, totals, marks: data.timing ? MARKS : [], marksOf,
        note: `Absences count from ${fmtDate(data.tracking_from)}. ⚠ = marked outside every site, HR to settle.${search ? ` Search: ${search}` : ""}`,
      });
    } catch {
      toast.error("The file could not be made. Please try again.");
    }
    setSaving(null);
  };
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <span className="font-semibold">Month</span>
        <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="h-[30px] border border-[#8f8f8f] rounded-sm px-1 bg-white" />
        <span className="text-gray-600">Absences count from {fmtDate(data.tracking_from)}.{canEdit ? " Click a day to enter or correct it." : ""} ⚠ = marked outside every site, HR to settle.</span>
        <div className="ml-auto flex items-center gap-2">
          <Btn kind="plain" loading={saving === "excel"} disabled={!!saving || !rows.length} onClick={() => download("excel")} title="Download the register shown here as Excel"><FileSpreadsheet className="h-4 w-4 text-[#2f6b1f]" />Excel</Btn>
          <Btn kind="plain" loading={saving === "pdf"} disabled={!!saving || !rows.length} onClick={() => download("pdf")} title="Download the register shown here as PDF"><FileText className="h-4 w-4 text-[#9c2b27]" />PDF</Btn>
          <div className="w-64"><TextInput value={search} onChange={setSearch} placeholder="Search employee" /></div>
        </div>
      </div>
      <div className="overflow-auto border border-[#b5b5b5]">
        <table className="border-collapse text-[12px]">
          <thead className="bg-[#d9d9d9] sticky top-0">
            <tr>
              <th className="border border-[#b5b5b5] px-2 py-1 text-left min-w-[180px] sticky left-0 z-[2] bg-[#d9d9d9]">Employee</th>
              {data.dates.map((d) => (
                <th key={d.date} title={d.holiday || dayLabel(d.day_type)} className={`border border-[#b5b5b5] px-1 py-0.5 w-[30px] ${d.day_type !== "Working" ? "bg-[#c9c9c9]" : ""}`}>
                  {Number(d.date.slice(8))}<div className="font-normal text-[10px]">{WEEK[(new Date(`${d.date}T00:00:00`).getDay() + 6) % 7][0]}</div>
                </th>
              ))}
              {totals.map(([h]) => <th key={h} className="border border-[#b5b5b5] px-1.5">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="border border-[#b5b5b5] px-2 py-0.5 sticky left-0 z-[1] bg-white">
                  {r.full_name}<div className="text-[10px] text-gray-600">{r.emp_code} · {r.department || "-"}</div>
                </td>
                {data.dates.map((d) => {
                  const c = r.cells[d.date] || {};
                  return (
                    <td key={d.date}
                      title={[c.in && `In ${c.in}`, c.out && `Out ${c.out}`, c.hours != null && `${c.hours} h${c.lunch ? " without lunch" : ""}`, timingText(c.late, c.early), c.src === "HR" && "Entered by HR", c.warning === "Open" && "Outside every site: HR to settle", c.remarks].filter(Boolean).join(" · ")}
                      onClick={() => canEdit && setEdit({ employee: r, date: d.date, cell: c })}
                      className={`${td} ${codeStyle(c.code)} ${canEdit ? "cursor-pointer hover:outline hover:outline-1 hover:outline-[#4d8ea3]" : ""}`}>
                      {c.code}{c.warning === "Open" && <span className="text-[#b45f06]" aria-label="Location warning">⚠</span>}
                      {marksOf(c) && <div className="text-[9px] leading-none font-semibold text-[#b45f06]">{marksOf(c)}</div>}
                    </td>
                  );
                })}
                {totals.map(([h, k]) => <td key={h} className={`${td} font-semibold`}>{r.totals[k] || ""}</td>)}
              </tr>
            ))}
            {rows.length === 0 && <tr><td className="px-2 py-4 text-gray-600" colSpan={data.dates.length + 1 + totals.length}>No employees</td></tr>}
          </tbody>
        </table>
      </div>
      <Legend marks={data.timing} />
      {edit && <EditDay edit={edit} onClose={() => setEdit(null)} onDone={() => { setEdit(null); load(); onChanged(); }} />}
    </div>
  );
}

/* ═══════════════════════════ daily list with selfies ═══════════════════════════ */
function Daily({ canSettle, onChanged }) {
  const asked = useSearchParams().get("date"); // from the calendar on the HR dashboard
  const [day, setDay] = useState(/^\d{4}-\d{2}-\d{2}$/.test(asked || "") && asked <= todayIso() ? asked : todayIso());
  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [show, setShow] = useState("marked");
  const [open, setOpen] = useState(null);
  const load = useCallback(async () => {
    const r = await hrCall({ url: A.DAY, method: "GET", params: { date: day } });
    setData(r?.data || null);
  }, [day]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load on day change
  useEffect(() => { load(); }, [load]);
  if (!data) return <PageLoader />;
  const is = {
    marked: (r) => !!r.record,
    warning: (r) => r.record?.site_warning === "Open",
    late: (r) => r.record?.late_minutes > 0,
    early: (r) => r.record?.early_minutes > 0,
    missing: (r) => !r.record && !r.leave,
    all: () => true,
  };
  const n = (k) => data.rows.filter(is[k]).length;
  const rows = data.rows.filter(is[show]).filter((r) => !search || `${r.full_name} ${r.emp_code} ${r.department}`.toLowerCase().includes(search.toLowerCase()));
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <span className="font-semibold">Date</span>
        <input type="date" value={day} max={todayIso()} onChange={(e) => e.target.value && setDay(e.target.value)} className="h-[30px] border border-[#8f8f8f] rounded-sm px-1 bg-white" />
        <div className="w-56">
          <SelectInput value={show === "all" ? "" : show} onChange={(v) => setShow(v || "all")} placeholder={`Everyone (${n("all")})`} options={[
            { value: "marked", label: `Marked (${n("marked")})` },
            { value: "warning", label: `Location warnings (${n("warning")})` },
            { value: "late", label: `Came late (${n("late")})` },
            { value: "early", label: `Left early (${n("early")})` },
            { value: "missing", label: `Not marked (${n("missing")})` },
          ]} />
        </div>
        <span className="text-gray-600">{dayLabel(data.day_type)}</span>
        <div className="ml-auto w-64"><TextInput value={search} onChange={setSearch} placeholder="Search employee" /></div>
      </div>
      <GridTable
        empty="Nobody to show"
        rows={rows}
        onRowClick={(r) => r.record && setOpen(r.record)}
        columns={[
          { key: "full_name", header: "Employee", width: 190, render: (r) => <>{r.full_name}<div className="text-[11px] text-gray-600">{r.emp_code} · {r.department || "-"}</div></> },
          { key: "status", header: "Status", width: 120, render: (r) => (r.record?.status && <>{r.record.status}<div className="text-[11px] text-[#b45f06]">{timingText(r.record.late_minutes, r.record.early_minutes)}</div></>) || (r.leave ? `Leave (${r.leave})` : <span className="text-gray-500">Not marked</span>) },
          { key: "ip", header: "In selfie", width: 76, render: (r) => <Thumb url={r.record?.check_in_selfie} label="Check-in selfie" /> },
          { key: "in", header: "Check in", render: (r) => (r.record ? <Mark r={r.record} way="in" /> : "-") },
          { key: "op", header: "Out selfie", width: 76, render: (r) => <Thumb url={r.record?.check_out_selfie} label="Check-out selfie" /> },
          { key: "out", header: "Check out", render: (r) => (r.record ? <Mark r={r.record} way="out" /> : "-") },
          { key: "h", header: "Hours", width: 60, align: "right", render: (r) => r.record?.work_hours ?? "-" },
          { key: "w", header: "Location", width: 110, render: (r) => <WarningPill r={r.record} /> },
        ]}
      />
      {open && <WarningDialog r={open} canSettle={canSettle} onClose={() => setOpen(null)} onDone={() => { setOpen(null); load(); onChanged(); }} />}
    </div>
  );
}

function Thumb({ url, label }) {
  if (!url) return <span className="text-gray-400">-</span>;
  return (
    <a href={mediaUrl(url)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} title={`${label}: open full size`}>
      <MediaImage src={url} alt={label} className="h-[60px] w-[48px] object-cover border border-[#b5b5b5] rounded-sm" />
    </a>
  );
}

function WarningPill({ r }) {
  if (!r?.site_warning) return <span className="text-gray-400">-</span>;
  return r.site_warning === "Open"
    ? <span className="inline-block px-1.5 py-0.5 rounded-sm bg-[#fdf6e3] border border-[#d9a441] text-[#7a5b00] text-[12px] font-semibold whitespace-nowrap">⚠ To settle</span>
    : <span className="text-[#2f6b1f]" title={r.site_warning_reason}>Settled</span>;
}

/* ═══════════════════════════ location warnings ═══════════════════════════ */
function Warnings({ onChanged }) {
  const [status, setStatus] = useState("Open");
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(null);
  const load = useCallback(async () => {
    const r = await hrCall({ url: A.WARNINGS, method: "GET", params: { status } });
    setData(r?.data || { rows: [] });
  }, [status]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load on status change
  useEffect(() => { load(); }, [load]);
  if (!data) return <PageLoader />;
  return (
    <div>
      <Notice tone="info">People without a site of their own can mark attendance from anywhere. A place outside every site is counted and listed here until HR settles it with a reason.</Notice>
      <div className="w-48 my-2"><SelectInput value={status === "Open" ? "" : status} onChange={(v) => setStatus(v || "Open")} placeholder="To settle" options={["Settled"]} /></div>
      <GridTable
        empty={status === "Open" ? "No warnings to settle" : "Nothing settled yet"}
        rows={data.rows}
        onRowClick={setOpen}
        columns={[
          { key: "att_date", header: "Date", width: 100, render: (r) => fmtDate(r.att_date) },
          { key: "employee_name", header: "Employee", width: 180, render: (r) => <>{r.employee_name}<div className="text-[11px] text-gray-600">{r.emp_code} · {r.department || "-"}</div></> },
          { key: "ip", header: "Selfie", width: 64, render: (r) => <Thumb url={r.check_in_selfie || r.check_out_selfie} label="Selfie" /> },
          { key: "in", header: "Check in", render: (r) => <Mark r={r} way="in" /> },
          { key: "out", header: "Check out", render: (r) => <Mark r={r} way="out" /> },
          ...(status === "Settled" ? [{ key: "why", header: "Reason", render: (r) => <>{r.site_warning_reason}<div className="text-[11px] text-gray-600">{r.site_warning_by} · {fmtDateTime(r.site_warning_at)}</div></> }] : []),
          { key: "act", header: "", width: 80, render: () => <Btn size="sm" kind="plain">{data.can_manage && status === "Open" ? "Settle" : "View"}</Btn> },
        ]}
      />
      {open && <WarningDialog r={open} canSettle={data.can_manage} onClose={() => setOpen(null)} onDone={() => { setOpen(null); load(); onChanged(); }} />}
    </div>
  );
}

/* A day in full; with an open warning HR writes the reason and settles it here. */
function WarningDialog({ r, canSettle, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const ask = canSettle && r.site_warning === "Open";
  const save = async () => {
    setBusy(true);
    const ok = await hrCall({ url: `${A.WARNINGS}/${r.id}/decide`, method: "POST", data: { reason } }, { success: true });
    setBusy(false);
    if (ok) onDone();
  };
  return (
    <HrDialog open title={`${r.employee_name} — ${fmtDate(r.att_date)}`} onClose={onClose} width={600}
      footer={<><Btn kind="plain" onClick={onClose}>Close</Btn>{ask && <Btn kind="submit" loading={busy} disabled={!reason.trim()} onClick={save} data-shortcut="submit">Settle Warning</Btn>}</>}>
      <DayDetails r={r} />
      {ask && <Field label="Reason" required hint="To change the day itself (for example to Absent), use the Register"><TextArea value={reason} onChange={setReason} placeholder="Why this place is accepted" /></Field>}
    </HrDialog>
  );
}

function EditDay({ edit, onClose, onDone }) {
  const c = edit.cell;
  const statusFromCode = { P: "Present", OT: "Present", HD: "Half Day", A: "Absent" }[c.code] || (c.code && !["WO", "H"].includes(c.code) ? "On Leave" : "Present");
  const [f, setF] = useState({ status: c.status || statusFromCode, check_in: c.in || "", check_out: c.out || "", remarks: "" });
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
      {c.warning === "Open" && <Notice tone="warn">⚠ Marked outside every site. Saving here also settles the warning, with your remarks as the reason. To settle it without changing the day, use Location Warnings.</Notice>}
      <Field label="Status" required hint="Saved exactly as you choose, whatever the hours are"><SelectInput value={f.status} onChange={(v) => setF({ ...f, status: v })} options={["Present", "Half Day", "Absent", "On Leave", "Holiday", "Week Off"]} /></Field>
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
        <a key={label} href={mediaUrl(u)} target="_blank" rel="noreferrer" title="Open full size" className="text-[11px] text-gray-600">
          <MediaImage src={u} alt={label} className="h-[120px] w-[96px] object-cover border border-[#b5b5b5] rounded-sm" />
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
  const [projects, setProjects] = useState([]);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const r = await hrCall({ url: A.SITES, method: "GET" });
    setRows(r?.data || []);
  }, []);
  useEffect(() => { hrCall({ url: A.SITE_PROJECTS, method: "GET" }).then((r) => setProjects(r?.data || [])); }, []);
   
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
  const pickProject = (id) => {
    const p = projects.find((x) => String(x.id) === String(id));
    setEdit((e) => ({ ...e, project_id: id || null }));
    // a new site starts at the location saved on the project
    if (p?.latitude != null && p.longitude != null && !edit.latitude && !edit.longitude) {
      point(p.latitude, p.longitude, { _note: "Taken from the location saved on the project. Check the pin." });
    }
  };
  const remove = async () => {
    setBusy(true);
    const r = await hrCall({ url: `${A.SITES}/${removing.id}`, method: "DELETE" }, { success: true });
    setBusy(false);
    if (r) { setRemoving(null); setEdit(null); load(); }
  };
  const save = async () => {
    const { _err, _note, _found, ...data } = edit;
    const r = await hrCall({ url: edit.id ? `${A.SITES}/${edit.id}` : A.SITES, method: edit.id ? "PUT" : "POST", data }, { success: true });
    if (r) { setEdit(null); load(); }
  };
  return (
    <Section title="Attendance sites" right={<Btn onClick={() => start({ name: "", project_id: null, address: "", latitude: "", longitude: "", radius_m: 200, is_active: true })}>Add Site</Btn>}>
      <Notice tone="info">Employees check in at the sites of their projects, and at sites with no project (open to all). You can set a site from anywhere: search the place, paste a Google Maps link, or click it on the map. At the site itself, press <b>Use my location</b>.</Notice>
      <div className="mt-2">
        {!rows ? <PageLoader /> : (
          <GridTable
            empty="No sites yet"
            rows={rows}
            onRowClick={(s) => start({ ...s })}
            columns={[
              { key: "name", header: "Site" },
              { key: "project", header: "Project", render: (s) => (s.project_id ? <>{s.project_code}<div className="text-[11px] text-gray-600">{s.project_name}</div></> : <span className="text-gray-600">All staff (no project)</span>) },
              { key: "address", header: "Address", render: (s) => s.address || "-" },
              { key: "pt", header: "Point", width: 200, render: (s) => <a className="text-[#1f5f8b] underline" onClick={(e) => e.stopPropagation()} href={mapLink(s.latitude, s.longitude)} target="_blank" rel="noreferrer">{s.latitude.toFixed(5)}, {s.longitude.toFixed(5)}</a> },
              { key: "radius_m", header: "Boundary", width: 90, align: "right", render: (s) => `${s.radius_m} m` },
              { key: "member_count", header: "Extra people", width: 100, align: "right", render: (s) => s.member_count || "-" },
              { key: "is_active", header: "Status", width: 85, render: (s) => <Pill value={s.is_active ? "Active" : "Inactive"} /> },
              { key: "del", header: "", width: 70, render: (s) => <Btn size="sm" kind="danger" onClick={(e) => { e.stopPropagation(); setRemoving(s); }}>Delete</Btn> },
            ]}
          />
        )}
      </div>
      <p className="text-[11px] text-gray-600 mt-1">Extra people = given this site by HR on Employee Setup, besides the people of its project.</p>
      <HrDialog open={!!removing} title={`Delete ${removing?.name || ""}?`} onClose={() => setRemoving(null)} width={460}
        footer={<><Btn kind="plain" onClick={() => setRemoving(null)}>Cancel</Btn><Btn kind="danger" loading={busy} onClick={remove}>Delete Site</Btn></>}>
        <p>Nobody can check in at this site any more, and this cannot be undone. Attendance already marked here stays and keeps the site name.</p>
        <p className="mt-2 text-gray-600">People left without any site can still mark attendance, with a warning for HR. To close a site only for some time, edit it and untick Active.</p>
      </HrDialog>
      <HrDialog open={!!edit} title={edit?.id ? `Edit ${edit.name}` : "Add site"} onClose={() => setEdit(null)} width={680}
        footer={<><Btn kind="plain" onClick={() => setEdit(null)}>Cancel</Btn><Btn kind="submit" onClick={save} data-shortcut="submit">Save Site</Btn></>}>
        {edit && <>
          <Field label="Site name" required><TextInput value={edit.name} onChange={(v) => setEdit({ ...edit, name: v })} /></Field>
          <Field label="Project" hint="People with a role in this project check in here"><SelectInput value={edit.project_id} onChange={pickProject} placeholder="All staff (no project)" options={projects.map((p) => ({ value: p.id, label: `${p.code} — ${p.name || ""}` }))} /></Field>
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
  const [onlyLost, setOnlyLost] = useState(false);
  const siteName = useMemo(() => Object.fromEntries((data?.sites || []).map((s) => [s.id, s.name])), [data]);
  if (!data) return <PageLoader />;
  const userOpts = users.map((u) => ({ value: u.id, label: `${u.username}${u.emp_code ? ` (${u.emp_code})` : ""}` }));
  const lost = data.rows.filter((r) => r.no_site && r.login);
  const rows = (onlyLost ? lost : data.rows).filter((r) => !search || `${r.full_name} ${r.emp_code}`.toLowerCase().includes(search.toLowerCase()));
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
      {lost.length > 0 && <Notice tone="warn">{lost.length} employee(s) have no site: no project with a site, and none given here. They can mark attendance from anywhere, with a warning for HR.
        <button type="button" className="ml-2 text-[#1f5f8b] underline" onClick={() => setOnlyLost(!onlyLost)}>{onlyLost ? "Show everyone" : "Show them"}</button></Notice>}
      <div className="flex items-center gap-2 my-2">
        <span className="text-gray-600">A login is found by the same employee code automatically; link it here when the codes differ.</span>
        <div className="ml-auto w-64"><TextInput value={search} onChange={setSearch} placeholder="Search employee" /></div>
      </div>
      <GridTable
        rows={rows}
        onRowClick={(r) => setEdit({ id: r.id, name: r.full_name, user_id: r.user_id || r.login?.id || "", reporting_manager_id: r.reporting_manager_id || "", site_ids: r.site_ids, project_site_ids: r.project_site_ids })}
        columns={[
          { key: "emp_code", header: "Code", width: 100 },
          { key: "full_name", header: "Employee" },
          { key: "department", header: "Department", render: (r) => r.department || "-" },
          { key: "login", header: "ERP login", render: (r) => (r.login ? <>{r.login.username}{r.login_by === "code" && <span className="text-gray-600"> (same code)</span>}</> : <span className="text-[#9c2b27]">Not linked</span>) },
          { key: "manager", header: "Reporting manager (approves leave)", render: (r) => r.manager || "-" },
          { key: "projects", header: "Projects", render: (r) => r.projects.join(", ") || "-" },
          { key: "sites", header: "Sites", render: (r) => [...new Set([...r.project_site_ids, ...r.site_ids])].map((id) => siteName[id]).filter(Boolean).join(", ") || <span className="text-[#9a5b00]">No site</span> },
          { key: "act", header: "", width: 60, render: () => <Btn size="sm" kind="plain">Edit</Btn> },
        ]}
      />
      <HrDialog open={!!edit} title={edit?.name} onClose={() => setEdit(null)} width={560}
        footer={<><Btn kind="plain" onClick={() => setEdit(null)}>Cancel</Btn><Btn kind="submit" onClick={save} data-shortcut="submit">Save</Btn></>}>
        {edit && <>
          <Field label="ERP login"><SelectInput value={edit.user_id} onChange={(v) => setEdit({ ...edit, user_id: v })} options={userOpts} placeholder="Not linked" /></Field>
          <Field label="Reporting manager"><SelectInput value={edit.reporting_manager_id} onChange={(v) => setEdit({ ...edit, reporting_manager_id: v })} options={userOpts} placeholder="None" /></Field>
          <Field label="Extra sites" hint="Sites of the person's projects are already open to them">
            <div className="flex flex-col gap-1 py-1">
              {data.sites.length === 0 && <span className="text-gray-600">No sites yet — add one on the Sites tab.</span>}
              {data.sites.map((s) => (
                <label key={s.id} className="flex items-center gap-2">
                  <input type="checkbox" checked={edit.site_ids.includes(s.id) || edit.project_site_ids.includes(s.id)} disabled={edit.project_site_ids.includes(s.id)}
                    onChange={(e) => setEdit({ ...edit, site_ids: e.target.checked ? [...edit.site_ids, s.id] : edit.site_ids.filter((x) => x !== s.id) })} />
                  {s.name} <span className="text-gray-600">({s.project_code || "all staff"}{edit.project_site_ids.includes(s.id) ? ", from their project" : ""})</span>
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
