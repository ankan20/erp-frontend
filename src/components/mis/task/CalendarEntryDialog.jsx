"use client";

// Add or change an event, meeting or notice. "Task" hands over to the normal task form with the date filled in.

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import StepTabs from "@/components/common/StepTabs";
import SearchableSelect from "@/components/common/SearchableSelect";
import { Btn, HrDialog } from "@/components/hr/common/HrKit";
import { getCookie } from "@/lib/cookies";
import { misTaskApi, currentProject, loadTeamUsers } from "@/lib/misTasks";
import RepeatFields, { NO_REPEAT, repeatError, repeatFrom, repeatPayload } from "./RepeatFields";

const KINDS = [{ value: "Event", label: "Event" }, { value: "Meeting", label: "Meeting" }, { value: "Notice", label: "Notice" }];
const box = "w-full border border-[#8f8f8f] rounded-sm px-2 h-[30px] text-sm bg-white outline-none focus:border-blue-700 disabled:bg-gray-100";

const Row = ({ label, required, children, wide }) => (
  <div className={`flex flex-col gap-1 ${wide ? "sm:col-span-2" : ""}`}>
    <span className="text-[13px] text-[#1c3a5e]">{label}{required && <span className="text-red-500"> *</span>}</span>
    {children}
  </div>
);

const oneHourOn = (t) => (t ? `${String(Math.min(23, Number(t.slice(0, 2)) + 1)).padStart(2, "0")}:${t.startsWith("23") ? "59" : t.slice(3)}` : "");

/** at: { startDate, startTime } for a new one, { id } to change one */
export default function CalendarEntryDialog({ at, canPost, onClose, onSaved, onTask }) {
  const cp = currentProject();
  const myId = String(getCookie("userId") || "");
  const [f, setF] = useState(() => (at.id ? null : {
    kind: "Event", title: "", details: "", place: "", startDate: at.startDate, endDate: at.startDate, allDay: !at.startTime,
    startTime: at.startTime || "", endTime: oneHourOn(at.startTime), audience: "me", projectCode: cp?.code || "", guests: [],
  }));
  const [repeat, setRepeat] = useState(NO_REPEAT);
  const [users, setUsers] = useState([]);
  const [names, setNames] = useState({});                // of people already invited, in case they left the list
  const [saving, setSaving] = useState(false);
  const set = (p) => setF((o) => ({ ...o, ...p }));

  useEffect(() => {
    if (!at.id) return;
    misTaskApi.calendarEntry(at.id).then(({ data: e }) => {
      setNames(Object.fromEntries(e.guests.map((g) => [String(g.id), g.name])));
      setRepeat(e.repeat ? repeatFrom(e.repeat) : NO_REPEAT);
      setF({ kind: e.kind, title: e.title, details: e.details || "", place: e.place || "", startDate: e.startDate, endDate: e.endDate, allDay: !e.startTime,
        startTime: e.startTime || "", endTime: e.endTime || "", audience: e.audience, projectCode: e.projectCode || "", guests: e.guests.map((g) => String(g.id)) });
    }).catch((e) => { toast.error(e?.message || "Could not open it"); onClose(); });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at.id]);

  const invites = f?.audience === "people";
  const projectCode = f?.projectCode || "";
  useEffect(() => {
    if (!invites) return undefined;
    let alive = true;
    loadTeamUsers(projectCode).then((l) => alive && setUsers(l)).catch(() => alive && setUsers([]));
    return () => { alive = false; };
  }, [invites, projectCode]);

  if (!f) return null;
  const mayPost = canPost?.projects || [];
  const own = [...(cp ? [{ value: cp.code, label: `${cp.code} : ${cp.name}` }] : []), ...(f.projectCode && f.projectCode !== cp?.code ? [{ value: f.projectCode, label: f.projectCode }] : [])];
  const projects = f.audience === "project" ? mayPost.map((p) => ({ value: p.code, label: `${p.code} : ${p.name || ""}` })) : [{ value: "", label: "Company (no project)" }, ...own];
  const audience = [["me", "Only me"], ["people", "People I choose"],
    ...(mayPost.length || f.audience === "project" ? [["project", "Everyone in a project"]] : []), ...(canPost?.all || f.audience === "all" ? [["all", "Everyone in the company"]] : [])];
  const nameOf = (id) => users.find((u) => u.value === id)?.label || names[id] || `User ${id}`;
  const timed = !f.allDay || f.kind === "Meeting";

  const problem = !f.title.trim() ? "Write a title" : !f.startDate && repeat.type !== "dates" ? "Pick the date"
    : f.endDate && f.endDate < f.startDate ? "The end date is before the start date"
      : timed && !f.startTime ? "Pick the start time"
        : timed && f.endTime && f.endTime <= f.startTime && (!f.endDate || f.endDate === f.startDate) ? "The end time must be after the start time"
          : f.audience === "project" && !mayPost.some((p) => p.code === f.projectCode) ? "Choose the project"
            : invites && !f.guests.length ? "Choose at least one person" : repeatError(repeat, f.startDate);

  const save = async () => {
    if (problem) { toast.error(problem); return; }
    setSaving(true);
    try {
      const body = {
        kind: f.kind, title: f.title.trim(), details: f.details, place: f.place, startDate: f.startDate, endDate: f.endDate || f.startDate,
        startTime: timed ? f.startTime : null, endTime: timed ? f.endTime || null : null, audience: f.audience,
        projectCode: f.audience === "all" ? null : f.projectCode || null, guests: invites ? f.guests.map(Number) : [], repeat: repeat.type ? repeatPayload(repeat) : null,
      };
      const r = await (at.id ? misTaskApi.updateEntry(at.id, body) : misTaskApi.createEntry(body));
      toast.success(r?.message || "Saved");
      onSaved(); onClose();
    } catch (e) { toast.error(e?.message || "Could not save it"); } finally { setSaving(false); }
  };

  return (
    <HrDialog open title={at.id ? `Change ${f.kind}` : "Add to Calendar"} onClose={onClose} width={620} footer={<>
      <Btn kind="plain" onClick={onClose}>Cancel</Btn>
      <Btn kind="primary" loading={saving} disabled={saving} onClick={save}>Save</Btn>
    </>}>
      <StepTabs label="What to add" value={f.kind} tabs={at.id ? KINDS : [...KINDS, { value: "Task", label: "Task" }]}
        onChange={(k) => (k === "Task" ? onTask({ startDate: f.startDate, startTime: timed ? f.startTime : "", dueDate: f.startDate, title: f.title }) : set({ kind: k }))} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <Row label="Title" required wide><input autoFocus aria-label="Title" maxLength={200} value={f.title} onChange={(e) => set({ title: e.target.value })} className={box} /></Row>
        {repeat.type !== "dates" && <>
          <Row label="From" required><input type="date" aria-label="From date" value={f.startDate} onChange={(e) => set({ startDate: e.target.value, endDate: !f.endDate || f.endDate === f.startDate || f.endDate < e.target.value ? e.target.value : f.endDate })} className={box} /></Row>
          <Row label="To"><input type="date" aria-label="To date" min={f.startDate} value={f.endDate} onChange={(e) => set({ endDate: e.target.value })} className={box} /></Row>
        </>}
        {f.kind !== "Meeting" && <label className="sm:col-span-2 inline-flex items-center gap-1.5 text-sm"><input type="checkbox" checked={f.allDay} onChange={(e) => set({ allDay: e.target.checked })} /> All day</label>}
        {timed && <>
          <Row label="Start time" required><input type="time" aria-label="Start time" value={f.startTime} onChange={(e) => set({ startTime: e.target.value, endTime: f.endTime > e.target.value ? f.endTime : oneHourOn(e.target.value) })} className={box} /></Row>
          <Row label="End time"><input type="time" aria-label="End time" value={f.endTime} onChange={(e) => set({ endTime: e.target.value })} className={box} /></Row>
        </>}
        <Row label="Who can see it">
          <select aria-label="Who can see it" value={f.audience} onChange={(e) => { const a = e.target.value; set({ audience: a, ...(a === "project" && !mayPost.some((p) => p.code === f.projectCode) ? { projectCode: mayPost[0]?.code || "" } : {}) }); }} className={box}>
            {audience.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Row>
        {f.audience !== "all" && <Row label="Project"><SearchableSelect options={projects} value={f.projectCode} onChange={(v) => set({ projectCode: v ?? "", guests: v === f.projectCode ? f.guests : [] })} placeholder="Company (no project)" /></Row>}
        {invites && (
          <Row label="People" required wide>
            <SearchableSelect options={users.filter((u) => u.value !== myId && !f.guests.includes(u.value))} value="" placeholder="Search and add a person" onChange={(v) => v && set({ guests: [...f.guests, String(v)] })} />
            {f.guests.length > 0 && <div className="flex flex-wrap gap-1">
              {f.guests.map((g) => <button key={g} type="button" title="Remove" onClick={() => set({ guests: f.guests.filter((x) => x !== g) })} className="inline-flex items-center gap-1 border border-[#b5b5b5] bg-white px-1.5 text-[12px] hover:text-red-700">{nameOf(g)} <X size={11} /></button>)}
            </div>}
          </Row>
        )}
        {f.kind !== "Notice" && <Row label="Place" wide><input aria-label="Place" maxLength={200} value={f.place} onChange={(e) => set({ place: e.target.value })} className={box} /></Row>}
        <Row label="Details" wide><textarea aria-label="Details" rows={3} maxLength={5000} value={f.details} onChange={(e) => set({ details: e.target.value })} className={`${box} h-auto py-1`} /></Row>
        <Row label="Repeat" wide><RepeatFields value={repeat} onChange={setRepeat} startDate={f.startDate} noun="date" /></Row>
        {f.audience !== "me" && <p className="sm:col-span-2 text-[12px] text-gray-600">They are told in the ERP and on their phone app at once.</p>}
      </div>
    </HrDialog>
  );
}
