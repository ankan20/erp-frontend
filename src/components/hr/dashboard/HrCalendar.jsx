"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import MediaImage, { mediaUrl } from "@/components/common/MediaImage";
import { API_ENDPOINTS } from "@/config/api.config";
import { Btn, GridTable, HrDialog, PageLoader, Pill, Section, SelectInput, TextInput, fmtDate, hrCall } from "@/components/hr/common/HrKit";

const D = API_ENDPOINTS.HR.DASHBOARD;
const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const STATE = { present: "Present", half: "Half day", absent: "Absent", leave: "On leave", unmarked: "Not marked" };
const TONE = {
  present: "bg-[#eef6e9] text-[#2f6b1f]", half: "bg-[#fdf6e3] text-[#7a5b00]", absent: "bg-[#fbeaea] text-[#9c2b27]",
  leave: "bg-[#f3eefb] text-[#5b3f8c]", unmarked: "bg-[#f2f2f2] text-gray-600",
};
// what the ticks above the calendar show or hide
const GROUPS = [
  { key: "attendance", label: "Attendance and leave" },
  { key: "interview", label: "Interviews", kinds: ["interview"] },
  { key: "dates", label: "Joining, probation, last day", kinds: ["joining", "probation", "exit", "deadline"] },
  { key: "wishes", label: "Birthdays, anniversaries", kinds: ["birthday", "anniversary"] },
];
const EVENT_TONE = {
  interview: "border-[#1f5f8b] bg-[#eef5fb] text-[#144664]", exit: "border-[#9c2b27] bg-[#fbeaea] text-[#9c2b27]",
  probation: "border-[#d9a441] bg-[#fdf6e3] text-[#7a5b00]", deadline: "border-[#d9a441] bg-[#fdf6e3] text-[#7a5b00]",
  joining: "border-[#6a9a4b] bg-[#eef6e9] text-[#2f6b1f]",
};
const eventTone = (e) => EVENT_TONE[e.kind] || "border-[#8f8f8f] bg-[#f7f7f7] text-gray-700";
const isOff = (e) => ["Cancelled", "No Show"].includes(e.status);

const pad = (n) => String(n).padStart(2, "0");
const monthOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const moved = (month, by) => { const [y, m] = month.split("-").map(Number); return monthOf(new Date(y, m - 1 + by, 1)); };
const monthTitle = (month) => new Date(`${month}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
const clock = (iso) => (iso ? new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "");
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Month calendar for HR: attendance of everybody or one person, interviews and HR dates. A day opens in full. */
export default function HrCalendar({ project, dept, people }) {
  const [month, setMonth] = useState(() => monthOf(new Date()));
  const [person, setPerson] = useState("");
  const [data, setData] = useState(null);
  const [show, setShow] = useState(() => Object.fromEntries(GROUPS.map((g) => [g.key, true])));
  const [open, setOpen] = useState(null);

  // somebody the project / department filter has just left out is no longer picked
  const picked = people.some((p) => String(p.id) === String(person)) ? person : "";
  const filter = useMemo(() => ({ project_id: project, department: dept, employee_id: picked }), [project, dept, picked]);
  useEffect(() => {
    let live = true; // the answer for an earlier month or filter must not replace a newer one
    hrCall({ url: D.CALENDAR, method: "GET", params: { month, ...filter } }).then((r) => { if (live) setData(r?.data || { days: [] }); });
    return () => { live = false; };
  }, [month, filter]);

  const visible = (e) => { const g = GROUPS.find((x) => x.kinds?.includes(e.kind)); return !g || show[g.key]; };
  const lead = data?.days?.[0] ? (new Date(`${data.days[0].date}T00:00:00`).getDay() + 6) % 7 : 0;

  return (
    <Section title="Calendar" right={
      <div className="flex items-center gap-1 normal-case font-normal">
        <button type="button" aria-label="Previous month" className="p-1 hover:bg-white/70 rounded-sm cursor-pointer" onClick={() => setMonth(moved(month, -1))}><ChevronLeft size={16} /></button>
        <span className="font-semibold text-[13px] min-w-[125px] text-center">{monthTitle(month)}</span>
        <button type="button" aria-label="Next month" className="p-1 hover:bg-white/70 rounded-sm cursor-pointer" onClick={() => setMonth(moved(month, 1))}><ChevronRight size={16} /></button>
        <Btn size="sm" kind="plain" onClick={() => setMonth(monthOf(new Date()))}>Today</Btn>
      </div>}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mb-2">
        <div className="w-72">
          <SelectInput value={picked} onChange={setPerson} placeholder={`All employees (${people.length})`}
            options={people.map((p) => ({ value: p.id, label: `${p.full_name} (${p.emp_code})` }))} />
        </div>
        {GROUPS.map((g) => (
          <label key={g.key} className="flex items-center gap-1 cursor-pointer">
            <input type="checkbox" checked={show[g.key]} onChange={(e) => setShow({ ...show, [g.key]: e.target.checked })} />{g.label}
          </label>
        ))}
      </div>
      {!data ? <PageLoader /> : (
        <div className="overflow-x-auto">
          <div className="grid grid-cols-7 min-w-[840px] border-l border-t border-[#b5b5b5]">
            {WEEK.map((w) => <div key={w} className="bg-[#d9d9d9] border-r border-b border-[#b5b5b5] px-2 py-1 font-semibold">{w}</div>)}
            {Array.from({ length: lead }).map((_, i) => <div key={`x${i}`} className="border-r border-b border-[#b5b5b5] bg-[#f7f7f7]" />)}
            {data.days.map((d) => (
              <DayCell key={d.date} d={d} today={d.date === data.today} attendance={show.attendance}
                events={d.events.filter(visible)} onOpen={() => setOpen(d.date)} />
            ))}
          </div>
        </div>
      )}
      <p className="text-[11px] text-gray-600 mt-1">
        Click a day for names, times and details. {picked ? "Interviews show when all employees are selected." : "Interviews follow the department of the vacancy, not the project."}
      </p>
      {open && <DayDialog key={open} date={open} filter={filter} onClose={() => setOpen(null)} />}
    </Section>
  );
}

function DayCell({ d, today, attendance, events, onOpen }) {
  const off = d.day_type !== "Working";
  const chip = (k, n, text) => n > 0 && <span key={k} className={`px-1 rounded-sm ${TONE[k]}`}>{n} {text}</span>;
  const mine = d.mine;
  return (
    <button type="button" onClick={onOpen} aria-label={`Open ${fmtDate(d.date)}`}
      className={`text-left align-top border-r border-b border-[#b5b5b5] min-h-[98px] px-1.5 py-1 flex flex-col gap-0.5 cursor-pointer hover:bg-[#f2f8fb] ${off ? "bg-[#f7f7f7]" : ""} ${today ? "outline outline-2 outline-[#4d8ea3] -outline-offset-2" : ""}`}>
      <span className="flex items-center gap-1 w-full">
        <span className="font-semibold">{Number(d.date.slice(8))}</span>
        {d.holiday ? <span className="text-[11px] text-[#144664] truncate" title={d.holiday}>{d.holiday}</span>
          : off && <span className="text-[11px] text-gray-500">Weekly off</span>}
        {attendance && d.warnings > 0 && <span className="ml-auto text-[11px] text-[#9a5b00]" title={`${plural(d.warnings, "location warning")} to settle`}>⚠{d.warnings}</span>}
      </span>
      {attendance && (mine ? mine.state && (
        <span className="flex flex-wrap items-center gap-1 text-[11px]">
          <span className={`px-1 rounded-sm ${TONE[mine.state]}`}>{mine.state === "leave" && mine.leave ? mine.leave : STATE[mine.state]}</span>
          {mine.check_in && <span className="text-gray-700">{clock(mine.check_in)} – {mine.check_out ? clock(mine.check_out) : "…"}</span>}
        </span>
      ) : (
        <span className="flex flex-wrap gap-0.5 text-[11px] leading-tight">
          {chip("present", d.present, "present")}{chip("half", d.half, "half day")}{chip("absent", d.absent, "absent")}
          {chip("leave", d.leave, "leave")}{chip("unmarked", d.unmarked, "not marked")}
        </span>
      ))}
      {attendance && d.pending_leave > 0 && <span className="text-[11px] text-[#7a5b00]">{mine ? "Leave request waiting" : `${plural(d.pending_leave, "leave request")} waiting`}</span>}
      {events.slice(0, 3).map((e, i) => (
        <span key={i} title={`${e.time ? `${e.time} ` : ""}${e.title}${e.status ? ` (${e.status})` : ""}`}
          className={`block w-full truncate text-[11px] border-l-2 px-1 ${eventTone(e)} ${isOff(e) ? "line-through opacity-70" : ""}`}>
          {e.time ? `${e.time} ` : ""}{e.title}
        </span>
      ))}
      {events.length > 3 && <span className="text-[11px] text-[#1f5f8b] underline">+{events.length - 3} more</span>}
    </button>
  );
}

function DayDialog({ date, filter, onClose }) {
  const router = useRouter();
  const [d, setD] = useState(null);
  const [state, setState] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    let live = true;
    hrCall({ url: D.CALENDAR_DAY, method: "GET", params: { date, ...filter } }).then((r) => { if (live) setD(r?.data || { people: [], events: [] }); });
    return () => { live = false; };
  }, [date, filter]);

  const is = {
    warning: (p) => p.warning,
    pending: (p) => p.pending_leave,
    "": (p) => p.state || p.pending_leave || p.check_in,
  };
  const match = (k) => is[k] || ((p) => p.state === k);
  const count = (k) => (d?.people || []).filter(match(k)).length;
  const rows = (d?.people || []).filter(match(state)).filter((p) => !search || `${p.full_name} ${p.emp_code} ${p.department || ""}`.toLowerCase().includes(search.toLowerCase()));
  const interviews = (d?.events || []).filter((e) => e.kind === "interview");
  const others = (d?.events || []).filter((e) => e.kind !== "interview");
  const options = [...Object.entries(STATE), ["pending", "Leave request waiting"], ["warning", "Location warning"]]
    .map(([value, label]) => ({ value, label: `${label} (${count(value)})`, n: count(value) })).filter((o) => o.n);
  const weekday = new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { weekday: "long" });

  return (
    <HrDialog open width={960} onClose={onClose} title={`${weekday}, ${fmtDate(date)}${d?.holiday ? ` — ${d.holiday}` : d && d.day_type !== "Working" ? " — Weekly off" : ""}`}
      footer={<><Btn kind="plain" onClick={() => router.push(`/hr-management/admin/attendance?tab=daily&date=${date}`)}>Open Attendance</Btn><Btn kind="plain" onClick={onClose}>Close</Btn></>}>
      {!d ? <PageLoader /> : <>
        {interviews.length > 0 && (
          <Section title={`Interviews (${interviews.length})`} bodyClass="">
            <GridTable rowKey="_k" rows={interviews.map((e, i) => ({ ...e, _k: i }))}
              onRowClick={(e) => router.push(`/hr-management/employee/recruitment?candidate=${e.candidate_id}`)} columns={[
                { key: "time", header: "Time", width: 75, render: (e) => e.time || "-" },
                { key: "title", header: "Candidate", render: (e) => <>{e.title.replace("Interview: ", "")}{e.mobile && <div className="text-[11px] text-gray-600">{e.mobile}</div>}</> },
                { key: "job", header: "Vacancy", render: (e) => e.job || "-" },
                { key: "round", header: "Round", render: (e) => e.round || "-" },
                { key: "mode", header: "Mode", width: 95, render: (e) => e.mode || "-" },
                { key: "interviewer", header: "Interviewer", render: (e) => e.interviewer || "-" },
                { key: "status", header: "Status", width: 95, render: (e) => <Pill value={e.status} /> },
              ]} />
          </Section>
        )}
        {others.length > 0 && (
          <Section title="Other dates" bodyClass="">
            <GridTable rowKey="_k" rows={others.map((e, i) => ({ ...e, _k: i }))}
              onRowClick={(e) => router.push(e.employee_id ? `/hr-management/employee/${e.employee_id}` : "/hr-management/employee/recruitment")} columns={[
                { key: "title", header: "What", render: (e) => <span className={`border-l-2 px-1 ${eventTone(e)}`}>{e.title}</span> },
                { key: "sub", header: "Details", render: (e) => e.sub || "-" },
              ]} />
          </Section>
        )}
        <Section title="Attendance and leave" bodyClass="" right={
          <div className="flex items-center gap-2 normal-case font-normal">
            <div className="w-52"><SelectInput value={state} onChange={setState} placeholder={`Everyone (${count("")})`} options={options} /></div>
            <div className="w-48"><TextInput value={search} onChange={setSearch} placeholder="Search employee" /></div>
          </div>}>
          <GridTable rows={rows} empty={d.day_type === "Working" ? "No attendance on this day" : "Nobody worked on this day"}
            onRowClick={(p) => router.push(`/hr-management/employee/${p.id}`)} columns={[
              { key: "full_name", header: "Employee", render: (p) => <>{p.full_name}<div className="text-[11px] text-gray-600">{p.emp_code} · {p.department || "-"}</div></> },
              { key: "state", header: "Status", width: 130, render: (p) => <>
                {p.state ? <span className={`px-1.5 rounded-sm ${TONE[p.state]}`}>{STATE[p.state]}</span> : "-"}
                {p.leave && <div className="text-[11px]">{p.leave}{p.half_day ? ` (${p.half_day})` : ""}</div>}
                {p.late > 0 && <div className="text-[11px] text-[#b45f06]">Late {p.late} min</div>}
                {p.early > 0 && <div className="text-[11px] text-[#b45f06]">Left {p.early} min early</div>}
                {p.pending_leave && <div className="text-[11px] text-[#7a5b00]">{p.pending_leave}: waiting</div>}
              </> },
              { key: "selfie", header: "Selfie", width: 58, render: (p) => (p.selfie ? (
                <a href={mediaUrl(p.selfie)} target="_blank" rel="noreferrer" title="Open full size" onClick={(e) => e.stopPropagation()}>
                  <MediaImage src={p.selfie} alt={`Selfie of ${p.full_name}`} className="h-[44px] w-[36px] object-cover border border-[#b5b5b5] rounded-sm" />
                </a>) : "-") },
              { key: "in", header: "In", width: 92, render: (p) => clock(p.check_in) || "-" },
              { key: "out", header: "Out", width: 92, render: (p) => clock(p.check_out) || "-" },
              { key: "hours", header: "Hours", width: 60, align: "right", render: (p) => p.hours ?? "-" },
              { key: "place", header: "Place", render: (p) => <>{p.place || "-"}{p.warning && <div className="text-[11px] text-[#9a5b00]">⚠ Outside every site, to settle</div>}</> },
            ]} />
        </Section>
      </>}
    </HrDialog>
  );
}
