"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Plus, Trash2, Users, X } from "lucide-react";
import { toast } from "sonner";
import SearchableSelect from "@/components/common/SearchableSelect";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import {
  misTaskApi, TASK_PRIORITIES, currentProject, loadTeamUsers, todayISO,
} from "@/lib/misTasks";
import { getCookie } from "@/lib/cookies";
import { GuideHint } from "@/components/mis/guide/Guide";
import WavyTabs from "@/components/common/WavyTabs";
import RepeatFields, { NO_REPEAT, repeatError, repeatFrom, repeatPayload } from "./task/RepeatFields";
import { Clashes } from "./task/OrgTaskPanel";
import { HINTS } from "@/config/guideContent";

const EMPTY = {
  title: "", description: "", priority: "Scheduled",
  projectCode: "", ownerUserId: "", handoverUserId: "", startDate: "", startTime: "", dueDate: "", dueTime: "",
  estimatedHours: "", tags: "", taskType: "", jobQty: "1", jobUnit: "Nos", dueAfterDays: "0",
};

const KINDS = [
  { value: "solo", label: "Solo Task", hint: "Your own work. It can repeat." },
  { value: "team", label: "Team Task", hint: "Several people, each with their own part." },
  { value: "org", label: "Organisation Task", hint: "Give work to someone below you. They are told at once." },
];

const inputCls =
  "w-full border border-[#8f8f8f] rounded-sm px-2 py-1 min-h-[30px] text-sm bg-white focus:outline-none focus:border-blue-700 disabled:bg-gray-50";

function Field({ label, required, children, className = "" }) {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label className="text-[13px] text-[#1c3a5e]">
        {label} {required && <span className="text-red-500">*</span>}
      </label>
      {children}
    </div>
  );
}

const NEW_MEMBER = () => ({ key: Math.random().toString(36).slice(2), userId: "", part: "" });

/**
 * Create / edit a task.
 *   task      — existing task to edit (null = create)
 *   access    — { isSuperAdmin, canEditOthers } from /mis/tasks/access
 *   defaults  — prefill for create (e.g. { ownerUserId })
 *   kind      — solo | team | org to start with (members of an existing team task are managed in the detail panel)
 *   series    — change this repeating task
 */
export default function TaskFormDialog({ open, onClose, task = null, access = {}, defaults = {}, onSaved, kind: firstKind = "solo", series = null }) {
  const isEdit = !!task;
  const [picked, setPicked] = useState(firstKind);
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) { setWasOpen(open); if (open) setPicked(firstKind); }
  const kind = isEdit ? task.category || (task.isTeam ? "team" : "solo") : series ? "solo" : picked;
  const isTeam = kind === "team";
  const isOrg = kind === "org";
  const [repeat, setRepeat] = useState(NO_REPEAT);
  const [oneByOne, setOneByOne] = useState(false);
  const [clash, setClash] = useState(null);           // { key, conflict, reason, clashes }
  const [members, setMembers] = useState([NEW_MEMBER()]);
  const [teamUsers, setTeamUsers] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [more, setMore] = useState(false);            // the fields most tasks do not need
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [projects, setProjects] = useState([]);
  const [handoverUsers, setHandoverUsers] = useState([]);

  const maySend = !!(access.isSuperAdmin || access.canEditOthers);
  const canAssign = maySend && (isEdit ? !isTeam : isOrg);
  // the time a superior set is changed through rescheduling, not here
  const myId = Number(getCookie("userId")) || null;
  const timeLocked = isEdit && isOrg && !!task.acceptStatus && task.ownerUserId === myId;
  const repeats = !isEdit && kind === "solo" && !!repeat.type;
  const kinds = KINDS.filter((k) => k.value !== "org" || maySend);

  // task types + units (same lists as the Daily Report table)
  const [lists, setLists] = useState({ types: [], units: [] });
  useEffect(() => {
    if (!open) return;
    misTaskApi.dailyMeta().then((r) => r?.data && setLists(r.data)).catch(() => {});
  }, [open]);

  // team members: people of the chosen project (anyone for a company task)
  useEffect(() => {
    if (!open || !isTeam || isEdit) return undefined;
    let alive = true;
    loadTeamUsers(form.projectCode).then((list) => {
      if (!alive) return;
      setTeamUsers(list);
      const ok = new Set(list.map((u) => u.value));
      setMembers((ms) => ms.map((m) => (m.userId && !ok.has(m.userId) ? { ...m, userId: "" } : m)));
    }).catch(() => alive && setTeamUsers([]));
    return () => { alive = false; };
  }, [open, isTeam, isEdit, form.projectCode]);
  const setMember = (key, k, v) => setMembers((ms) => ms.map((m) => (m.key === key ? { ...m, [k]: v } : m)));

  // reset whenever the dialog opens
  useEffect(() => {
    if (!open) return;
    setMembers([NEW_MEMBER()]);
    setOneByOne(!!task?.isSequential);
    setClash(null);
    setRepeat(series ? repeatFrom(series.repeat) : NO_REPEAT);
    if (series) {
      setMore(!!(series.description || series.estimatedHours || series.handoverUserId || series.tags?.length));
      setForm({ ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).filter((k) => series[k] != null).map((k) => [k, String(series[k])])),
        jobQty: series.jobQty ?? "", jobUnit: series.jobUnit || "", projectCode: series.projectCode || "", tags: (series.tags || []).join(", ") });
      return;
    }
    setMore(!!task && !!(task.description || task.estimatedHours || task.handoverUserId || task.startDate || task.tags?.length || task.priority === "Immediate"));
    if (task) {
      setForm({
        ...EMPTY,
        title: task.title || "",
        description: task.description || "",
        priority: task.priority || "Scheduled",
        projectCode: task.projectCode || "",
        ownerUserId: task.ownerUserId ? String(task.ownerUserId) : "",
        handoverUserId: task.handoverUserId ? String(task.handoverUserId) : "",
        startDate: task.startDate || "",
        startTime: task.startTime || "",
        dueDate: task.dueDate || "",
        dueTime: task.dueTime || "",
        estimatedHours: task.estimatedHours ?? "",
        taskType: task.taskType || "",
        jobQty: task.jobQty ?? "",
        jobUnit: task.jobUnit || "",
        tags: (task.tags || []).join(", "),
      });
    } else {
      const cp = currentProject();
      setForm({ ...EMPTY, projectCode: cp?.code || "", ...defaults,
        ownerUserId: defaults.ownerUserId ? String(defaults.ownerUserId) : "" });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, task, series]);

  // project options: company + current project (+ every project for super admin)
  useEffect(() => {
    if (!open) return;
    const cp = currentProject();
    const base = [{ value: "", label: "Company (no project)" }];
    if (cp) base.push({ value: cp.code, label: `${cp.code} : ${cp.name}` });
    if (task?.projectCode && task.projectCode !== cp?.code) {
      base.push({ value: task.projectCode, label: `${task.projectCode} : ${task.projectName || ""}` });
    }
    setProjects(base);
    if (!access.isSuperAdmin) return;
    apiRequest({ url: API_ENDPOINTS.SETTINGS?.GET_ALL_PROJECTS || "/setting/project-list" })
      .then((r) => {
        const list = (r?.data || []).map((p) => ({ value: p.projectCode, label: `${p.projectCode} : ${p.projectName || ""}` }));
        const seen = new Set();
        setProjects([...base, ...list].filter((o) => (seen.has(o.value) ? false : seen.add(o.value))));
      })
      .catch(() => {});
  }, [open, access.isSuperAdmin, task]);

  // assignee options follow the chosen project
  useEffect(() => {
    if (!open || !canAssign) return;
    let alive = true;
    setUsersLoading(true);
    misTaskApi.assignable(form.projectCode || undefined)
      .then((r) => alive && setUsers((r?.data || []).map((u) => ({
        value: String(u.id), label: u.empCode ? `${u.name} (${u.empCode})` : u.name,
      }))))
      .catch(() => alive && setUsers([]))
      .finally(() => alive && setUsersLoading(false));
    return () => { alive = false; };
  }, [open, canAssign, form.projectCode]);

  // handover options: anyone in the chosen project (everyone for company tasks)
  useEffect(() => {
    if (!open) return;
    let alive = true;
    misTaskApi.assignable(form.projectCode || undefined, "handover")
      .then((r) => alive && setHandoverUsers((r?.data || []).map((u) => ({
        value: String(u.id), label: u.empCode ? `${u.name} (${u.empCode})` : u.name,
      }))))
      .catch(() => alive && setHandoverUsers([]));
    return () => { alive = false; };
  }, [open, form.projectCode]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));

  const dateError = useMemo(() => {
    if (repeats) return "";                            // the repeat box has its own dates
    if (form.startTime && !form.startDate) return "Pick a start date for the start time";
    if (form.dueTime && !form.dueDate) return "Pick a due date for the due time";
    if (form.startDate && form.dueDate && form.dueDate < form.startDate) return "Due date is before start date";
    if (form.startDate && form.startDate === form.dueDate && form.startTime && form.dueTime && form.dueTime <= form.startTime)
      return "Due time must be after start time";
    return "";
  }, [form.startDate, form.startTime, form.dueDate, form.dueTime, repeats]);

  // giving work to someone: does the time fit their schedule?
  const checkKey = open && isOrg && form.ownerUserId && !dateError && (form.startDate || form.dueDate) ? JSON.stringify({
    ownerUserId: Number(form.ownerUserId), projectCode: form.projectCode || null, taskId: task?.id, startDate: form.startDate || null,
    startTime: form.startTime || null, dueDate: form.dueDate || null, dueTime: form.dueTime || null,
    estimatedHours: form.estimatedHours === "" ? null : Number(form.estimatedHours),
  }) : "";
  useEffect(() => {
    if (!checkKey) return undefined;
    let alive = true;
    const t = setTimeout(() => misTaskApi.checkNew(JSON.parse(checkKey))
      .then((r) => alive && setClash({ key: checkKey, ...r?.data })).catch(() => {}), 400);
    return () => { alive = false; clearTimeout(t); };
  }, [checkKey]);

  const submit = async (e) => {
    e?.preventDefault();
    const badRepeat = repeats ? repeatError(repeat, form.startDate) : "";
    if (badRepeat) return toast.error(badRepeat);
    if (isOrg && !isEdit && !form.ownerUserId) return toast.error("Choose who gets the task");
    if (!form.title.trim()) return toast.error("Write the task description");
    if (dateError) return toast.error(dateError);
    const payload = {
      title: form.title.trim(),
      description: form.description,
      priority: form.priority,
      projectCode: form.projectCode || null,
      startDate: form.startDate || null,
      startTime: form.startTime || null,
      dueDate: form.dueDate || null,
      dueTime: form.dueTime || null,
      estimatedHours: form.estimatedHours === "" ? null : Number(form.estimatedHours),
      taskType: form.taskType || null,
      jobQty: form.jobQty === "" ? null : Number(form.jobQty),
      jobUnit: form.jobUnit.trim() || null,
      tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
      handoverUserId: form.handoverUserId ? Number(form.handoverUserId) : null,
    };
    if (canAssign && form.ownerUserId) payload.ownerUserId = Number(form.ownerUserId);
    if (timeLocked) ["startDate", "startTime", "dueDate", "dueTime"].forEach((k) => delete payload[k]);
    if (isTeam) { delete payload.handoverUserId; payload.isSequential = oneByOne; }
    if (repeats) {
      delete payload.dueDate;
      payload.dueAfterDays = Number(form.dueAfterDays) || 0;
      payload.repeat = repeatPayload(repeat);
    }
    if (isTeam && !isEdit) {
      const chosen = members.filter((m) => m.userId);
      if (!chosen.length) return toast.error("Add at least one team member");
      if (new Set(chosen.map((m) => m.userId)).size !== chosen.length) return toast.error("A member is added twice");
      payload.isTeam = true;
      payload.members = chosen.map((m) => ({ userId: Number(m.userId), part: m.part.trim() || null }));
    }
    setSaving(true);
    try {
      const r = isEdit ? await misTaskApi.update(task.id, payload)
        : series ? await misTaskApi.updateSeries(series.id, payload)
          : repeats ? await misTaskApi.createSeries(payload) : await misTaskApi.create(payload);
      toast.success(isEdit ? "Task updated" : repeats ? "Repeating task saved" : isTeam ? "Team task created. Members are told" : isOrg ? "Task given. The person is told" : "Task created");
      onSaved?.(r?.data);
      onClose?.();
    } catch (err) {
      toast.error(err?.message || "Could not save task");
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 bg-black/40 z-[9995] flex items-start justify-center p-4 overflow-y-auto"
      onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}
      role="dialog" data-state="open"
      aria-modal="true"
    >
      <form
        onSubmit={submit}
        // Enter in a search list only picks the entry; it must not send the form
        onKeyDown={(e) => { if (e.key === "Enter" && e.target.getAttribute?.("role") === "combobox") e.preventDefault(); }}
        className="bg-white rounded-sm border border-[#6f7f8f] shadow-lg w-full max-w-2xl my-8 flex flex-col"
      >
        <div className="flex items-center justify-between px-3 py-1.5 border-b border-[#6f7f8f] bg-[#d6e6f2]">
          <h2 className="text-[14px] font-semibold text-black">
            {isEdit ? `Edit ${KINDS.find((k) => k.value === kind)?.label} · ${task.taskCode}` : series ? "Change Repeating Task" : "New Task"}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close"
            className="w-7 h-7 rounded-sm flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-600">
            <X size={16} />
          </button>
        </div>

        {!isEdit && !series && (
          <div className="px-3 pt-2 border-b border-[#3f7f94] bg-[#f7f7f7]">
            <WavyTabs label="Kind of task" tabs={kinds} value={kind} onChange={setPicked} />
          </div>
        )}
        <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {!isEdit && !series && <p className="sm:col-span-2 text-[13px] text-gray-700">{KINDS.find((k) => k.value === kind)?.hint}</p>}
          <Field label="Type">
            <select value={form.taskType} onChange={set("taskType")} className={inputCls}>
              <option value="">{isEdit ? "Not set" : `Default (${lists.types[0]?.code || "…"})`}</option>
              {form.taskType && !lists.types.some((t) => t.code === form.taskType) && <option value={form.taskType}>{form.taskType}</option>}
              {lists.types.map((t) => <option key={t.code} value={t.code}>{t.name ? `${t.code} — ${t.name}` : t.code}</option>)}
            </select>
          </Field>
          <Field label="Site code">
            <SearchableSelect options={projects} value={form.projectCode}
              onChange={(v) => setForm((f) => ({ ...f, projectCode: v ?? "" }))} placeholder="Company (no project)" />
          </Field>
          <Field label="Task description" required className="sm:col-span-2">
            <input autoFocus maxLength={200} value={form.title} onChange={set("title")} className={inputCls}
              placeholder="What needs to be done?" />
          </Field>
          <Field label="Job qty & unit">
            <div className="flex gap-2">
              <input type="number" min="0" step="any" value={form.jobQty} onChange={set("jobQty")} className={inputCls} aria-label="Job qty" placeholder="Qty" />
              <input value={form.jobUnit} onChange={set("jobUnit")} maxLength={50} list="task-form-units" className={inputCls} aria-label="Job unit" placeholder="Unit, e.g. Nos" />
              <datalist id="task-form-units">{lists.units.map((u) => <option key={u} value={u} />)}</datalist>
            </div>
          </Field>
          {canAssign && (
            <Field label="Assign to" required={isOrg}>
              <SearchableSelect options={isEdit ? users : users.filter((u) => u.value !== String(myId))} value={form.ownerUserId} loading={usersLoading}
                clearLabel={isEdit ? "Myself" : "No one"} onChange={(v) => setForm((f) => ({ ...f, ownerUserId: v ?? "" }))} placeholder={isEdit ? "Myself" : "Choose the person"} />
              {!isEdit && !usersLoading && !users.some((u) => u.value !== String(myId)) && <span className="text-[11px] text-gray-600">Nobody is below you in this project.</span>}
            </Field>
          )}
          {!isEdit && kind === "solo" && (
            <Field label="Repeat" className="sm:col-span-2">
              <RepeatFields value={repeat} startDate={form.startDate}
                onChange={(r) => { setRepeat(r); if (r.type && !form.startDate) setForm((f) => ({ ...f, startDate: todayISO() })); }} />
            </Field>
          )}
          {(repeats || isOrg || isEdit) && (
            <Field label={repeats ? (repeat.type === "dates" ? "Start time" : "First date & start time") : "Start date & time"}>
              <div className="flex gap-2">
                {!(repeats && repeat.type === "dates") && <input type="date" value={form.startDate} onChange={set("startDate")} disabled={timeLocked} className={inputCls} aria-label="Start date" />}
                <input type="time" value={form.startTime} onChange={set("startTime")} disabled={timeLocked} className={`${inputCls} w-32`} aria-label="Start time (optional)" />
              </div>
            </Field>
          )}
          {repeats ? (
            <Field label="Finish by">
              <div className="flex gap-2">
                <select value={form.dueAfterDays} onChange={set("dueAfterDays")} className={inputCls} aria-label="Deadline day">
                  {[...new Set([0, 1, 2, 3, 5, 7, 10, 15, Number(form.dueAfterDays) || 0])].sort((x, y) => x - y).map((n) => (
                    <option key={n} value={n}>{n === 0 ? "The same day" : `${n} day${n > 1 ? "s" : ""} later`}</option>
                  ))}
                </select>
                <input type="time" value={form.dueTime} onChange={set("dueTime")} className={`${inputCls} w-32`} aria-label="Finish time (optional)" />
              </div>
            </Field>
          ) : (
            <Field label="Due date & time">
              <div className="flex gap-2">
                <input type="date" value={form.dueDate} onChange={set("dueDate")} disabled={timeLocked} className={inputCls} aria-label="Due date" />
                <input type="time" value={form.dueTime} onChange={set("dueTime")} disabled={timeLocked} className={`${inputCls} w-32`} aria-label="Due time (optional)" />
              </div>
              {dateError ? <span className="text-[11px] text-red-600">{dateError}</span>
                : <span className="text-[11px] text-gray-500">{timeLocked ? "Set by your superior. Ask for another time from the task." : "Time is optional. No time means the end of the day"}</span>}
              {!form.dueDate && !dateError && !timeLocked && <GuideHint>{HINTS.noDueDate}</GuideHint>}
            </Field>
          )}
          {isOrg && (
            <Field label="Estimated hours">
              <input type="number" min="0" step="0.25" value={form.estimatedHours} onChange={set("estimatedHours")} className={inputCls} placeholder="Used to check their free time" />
            </Field>
          )}
          {isOrg && clash?.key === checkKey && checkKey && (
            <div className="sm:col-span-2">
              {clash.conflict ? <><Clashes check={clash} /><p className="mt-1 text-[12px] text-gray-600">You can still give it. The person can ask for another time.</p></>
                : <p className="text-[13px] text-[#006100]">This time fits their schedule.</p>}
            </div>
          )}
          {isTeam && !isEdit && (
            <div className="sm:col-span-2 rounded-sm border border-indigo-200 bg-indigo-50/40 p-3 space-y-2">
              <p className="text-[11px] font-semibold text-indigo-800 uppercase tracking-wide inline-flex items-center gap-1.5">
                <Users size={13} /> Team members <span className="text-red-500">*</span>
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]" role="radiogroup" aria-label="How they work">
                {[[false, "All work together"], [true, "One after another (handover)"]].map(([v, l]) => (
                  <label key={l} className="inline-flex items-center gap-1.5"><input type="radio" name="team-order" checked={oneByOne === v} onChange={() => setOneByOne(v)} /> {l}</label>
                ))}
              </div>
              {members.map((m, i) => (
                <div key={m.key} className="flex flex-wrap sm:flex-nowrap gap-2 items-start">
                  <div className="w-full sm:w-60 shrink-0">
                    <SearchableSelect options={teamUsers} value={m.userId} placeholder={`Member ${i + 1}`}
                      onChange={(v) => setMember(m.key, "userId", v ?? "")} />
                  </div>
                  <input value={m.part} onChange={(e) => setMember(m.key, "part", e.target.value)} maxLength={2000}
                    className={inputCls} placeholder="Their part — what this person does" aria-label={`Part for member ${i + 1}`} />
                  <button type="button" onClick={() => setMembers((ms) => (ms.length > 1 ? ms.filter((x) => x.key !== m.key) : ms))}
                    disabled={members.length === 1} aria-label={`Remove member ${i + 1}`}
                    className="h-9 w-9 shrink-0 rounded-sm border border-[#b5b5b5] bg-white text-gray-500 hover:text-red-600 disabled:opacity-40 flex items-center justify-center">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              <button type="button" onClick={() => setMembers((ms) => [...ms, NEW_MEMBER()])}
                className="inline-flex items-center gap-1 text-sm text-indigo-700 hover:underline"><Plus size={14} /> Add member</button>
              <p className="text-[11px] text-gray-500">
                {form.projectCode ? "Only people of this project can be chosen. " : ""}
                {oneByOne ? "The work starts with member 1. When a part is done, the next person is told and can start."
                  : "Everyone can start their part at any time."} The task is Done when every part is done.
              </p>
            </div>
          )}

          <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more}
            className="sm:col-span-2 justify-self-start text-sm text-blue-700 hover:underline">
            {more ? "Hide more options" : "More options"}
          </button>
          {more && (
            <>
              <Field label="Details" className="sm:col-span-2">
                <textarea rows={3} value={form.description} onChange={set("description")} className={inputCls} />
              </Field>
              <Field label="Priority">
                <select value={form.priority} onChange={set("priority")} className={inputCls}>
                  {TASK_PRIORITIES.map((p) => <option key={p}>{p}</option>)}
                </select>
              </Field>
              {!isOrg && (
                <Field label="Estimated hours">
                  <input type="number" min="0" step="0.25" value={form.estimatedHours} onChange={set("estimatedHours")} className={inputCls}
                    placeholder="e.g. 3 — work time is compared to this" />
                  {form.estimatedHours === "" && <GuideHint>{HINTS.noEstimate}</GuideHint>}
                </Field>
              )}
              {!isTeam && (
                <Field label="Handover to">
                  <SearchableSelect options={handoverUsers} value={form.handoverUserId} clearLabel="No one"
                    onChange={(v) => setForm((f) => ({ ...f, handoverUserId: v ?? "" }))} placeholder="Who gets the finished work?" />
                </Field>
              )}
              {!repeats && !isOrg && !isEdit && (
                <Field label="Start date & time">
                  <div className="flex gap-2">
                    <input type="date" value={form.startDate} onChange={set("startDate")} className={inputCls} aria-label="Start date" />
                    <input type="time" value={form.startTime} onChange={set("startTime")} className={`${inputCls} w-32`} aria-label="Start time (optional)" />
                  </div>
                </Field>
              )}
              <Field label="Tags (comma separated)" className="sm:col-span-2">
                <input value={form.tags} onChange={set("tags")} className={inputCls} placeholder="e.g. billing, site visit" />
              </Field>
            </>
          )}
          {isOrg && form.ownerUserId && !isEdit && (
            <p className="sm:col-span-2 text-[11px] text-gray-500">
              The person is told at once on the screen and by WhatsApp.
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 px-3 py-2 border-t border-[#b5b5b5] bg-[#f7f7f7] rounded-sm">
          <button type="button" onClick={onClose}
            className="px-4 h-[30px] text-[13px] rounded-sm border border-[#b5b5b5] bg-white hover:bg-gray-50">Cancel</button>
          <button type="submit" data-shortcut="submit" disabled={saving}
            className="px-4 h-[30px] text-[13px] rounded-sm border border-[#4d8ea3] bg-[#7fc3d4] text-black hover:bg-[#6bb3c6] disabled:opacity-60 inline-flex items-center gap-2">
            {saving && <Loader2 size={14} className="animate-spin" />}
            {isEdit || series ? "Save changes" : isOrg ? "Assign task" : "Create task"}
          </button>
        </div>
      </form>
    </div>
  );
}
