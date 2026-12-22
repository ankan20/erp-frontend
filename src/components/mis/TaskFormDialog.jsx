"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Plus, Trash2, Users, X } from "lucide-react";
import { toast } from "sonner";
import SearchableSelect from "@/components/common/SearchableSelect";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import {
  misTaskApi, TASK_PRIORITIES, currentProject, loadTeamUsers,
} from "@/lib/misTasks";
import { GuideHint } from "@/components/mis/guide/Guide";
import { HINTS } from "@/config/guideContent";

const EMPTY = {
  title: "", description: "", priority: "Scheduled",
  projectCode: "", ownerUserId: "", handoverUserId: "", startDate: "", startTime: "", dueDate: "", dueTime: "",
  estimatedHours: "", tags: "", taskType: "", jobQty: "1", jobUnit: "Nos",
};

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
 *   team      — create a Team Task: pick any users, each with their own part
 *               (members of an existing team task are managed in the detail panel)
 */
export default function TaskFormDialog({ open, onClose, task = null, access = {}, defaults = {}, onSaved, team = false }) {
  const isEdit = !!task;
  const isTeam = isEdit ? !!task.isTeam : team;
  const [members, setMembers] = useState([NEW_MEMBER()]);
  const [teamUsers, setTeamUsers] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [more, setMore] = useState(false);            // the fields most tasks do not need
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [projects, setProjects] = useState([]);
  const [handoverUsers, setHandoverUsers] = useState([]);

  const canAssign = !!(access.isSuperAdmin || access.canEditOthers) && !isTeam;

  // task types + units (same lists as the Daily Report table)
  const [lists, setLists] = useState({ types: [], units: [] });
  useEffect(() => {
    if (!open) return;
    misTaskApi.dailyMeta().then((r) => r?.data && setLists(r.data)).catch(() => {});
  }, [open]);

  // team members: anyone in the company
  useEffect(() => {
    if (!open || !isTeam || isEdit) return;
    setMembers([NEW_MEMBER()]);
    loadTeamUsers().then(setTeamUsers).catch(() => setTeamUsers([]));
  }, [open, isTeam, isEdit]);
  const setMember = (key, k, v) => setMembers((ms) => ms.map((m) => (m.key === key ? { ...m, [k]: v } : m)));

  // reset whenever the dialog opens
  useEffect(() => {
    if (!open) return;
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
  }, [open, task]);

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
    if (form.startTime && !form.startDate) return "Pick a start date for the start time";
    if (form.dueTime && !form.dueDate) return "Pick a due date for the due time";
    if (form.startDate && form.dueDate && form.dueDate < form.startDate) return "Due date is before start date";
    if (form.startDate && form.startDate === form.dueDate && form.startTime && form.dueTime && form.dueTime <= form.startTime)
      return "Due time must be after start time";
    return "";
  }, [form.startDate, form.startTime, form.dueDate, form.dueTime]);

  const submit = async (e) => {
    e?.preventDefault();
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
    if (isTeam) delete payload.handoverUserId;
    if (isTeam && !isEdit) {
      const picked = members.filter((m) => m.userId);
      if (!picked.length) return toast.error("Add at least one team member");
      if (new Set(picked.map((m) => m.userId)).size !== picked.length) return toast.error("A member is added twice");
      payload.isTeam = true;
      payload.members = picked.map((m) => ({ userId: Number(m.userId), part: m.part.trim() || null }));
    }
    setSaving(true);
    try {
      const r = isEdit ? await misTaskApi.update(task.id, payload) : await misTaskApi.create(payload);
      toast.success(isEdit ? "Task updated" : isTeam ? "Team task created — members are told" : "Task created");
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
        className="bg-white rounded-sm border border-[#6f7f8f] shadow-lg w-full max-w-2xl my-8 flex flex-col"
      >
        <div className="flex items-center justify-between px-3 py-1.5 border-b border-[#6f7f8f] bg-[#d6e6f2]">
          <h2 className="text-[14px] font-semibold text-black">
            {isEdit ? `Edit ${isTeam ? "Team Task" : "Task"} · ${task.taskCode}` : isTeam ? "New Team Task" : "New Task"}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close"
            className="w-7 h-7 rounded-sm flex items-center justify-center text-gray-400 hover:bg-gray-100 hover:text-gray-600">
            <X size={16} />
          </button>
        </div>

        <div className="p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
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
          <Field label="Due date & time">
            <div className="flex gap-2">
              <input type="date" value={form.dueDate} onChange={set("dueDate")} className={inputCls} aria-label="Due date" />
              <input type="time" value={form.dueTime} onChange={set("dueTime")} className={`${inputCls} w-32`} aria-label="Due time (optional)" />
            </div>
            {dateError ? <span className="text-[11px] text-red-600">{dateError}</span>
              : <span className="text-[11px] text-gray-400">Time is optional — no time = end of the day</span>}
            {!form.dueDate && !dateError && <GuideHint>{HINTS.noDueDate}</GuideHint>}
          </Field>
          {canAssign && (
            <Field label="Assign to">
              <SearchableSelect options={users} value={form.ownerUserId} loading={usersLoading} clearLabel="Myself"
                onChange={(v) => setForm((f) => ({ ...f, ownerUserId: v ?? "" }))} placeholder="Myself" />
            </Field>
          )}
          {isTeam && !isEdit && (
            <div className="sm:col-span-2 rounded-sm border border-indigo-200 bg-indigo-50/40 p-3 space-y-2">
              <p className="text-[11px] font-semibold text-indigo-800 uppercase tracking-wide inline-flex items-center gap-1.5">
                <Users size={13} /> Team members <span className="text-red-500">*</span>
              </p>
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
                Each member starts and finishes their own part with a note. The task is Done when every part is done
                (or you close it). Every step is kept in the follow-up chain.
              </p>
            </div>
          )}

          <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more}
            className="sm:col-span-2 justify-self-start text-sm text-blue-700 hover:underline">
            {more ? "Hide more options" : "More options (details, priority, estimate, handover, start date, tags)"}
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
              <Field label="Estimated hours">
                <input type="number" min="0" step="0.25" value={form.estimatedHours} onChange={set("estimatedHours")} className={inputCls}
                  placeholder="e.g. 3 — work time is compared to this" />
                {form.estimatedHours === "" && <GuideHint>{HINTS.noEstimate}</GuideHint>}
              </Field>
              {!isTeam && (
                <Field label="Handover to">
                  <SearchableSelect options={handoverUsers} value={form.handoverUserId} clearLabel="No one"
                    onChange={(v) => setForm((f) => ({ ...f, handoverUserId: v ?? "" }))} placeholder="Who gets the finished work?" />
                </Field>
              )}
              <Field label="Start date & time">
                <div className="flex gap-2">
                  <input type="date" value={form.startDate} onChange={set("startDate")} className={inputCls} aria-label="Start date" />
                  <input type="time" value={form.startTime} onChange={set("startTime")} className={`${inputCls} w-32`} aria-label="Start time (optional)" />
                </div>
              </Field>
              <Field label="Tags (comma separated)" className="sm:col-span-2">
                <input value={form.tags} onChange={set("tags")} className={inputCls} placeholder="e.g. billing, site visit" />
              </Field>
            </>
          )}
          {canAssign && form.ownerUserId && !isEdit && (
            <p className="sm:col-span-2 text-[11px] text-gray-500">
              The assignee gets a WhatsApp message with the task details.
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 px-3 py-2 border-t border-[#b5b5b5] bg-[#f7f7f7] rounded-sm">
          <button type="button" onClick={onClose}
            className="px-4 h-[30px] text-[13px] rounded-sm border border-[#b5b5b5] bg-white hover:bg-gray-50">Cancel</button>
          <button type="submit" data-shortcut="submit" disabled={saving}
            className="px-4 h-[30px] text-[13px] rounded-sm border border-[#4d8ea3] bg-[#7fc3d4] text-black hover:bg-[#6bb3c6] disabled:opacity-60 inline-flex items-center gap-2">
            {saving && <Loader2 size={14} className="animate-spin" />}
            {isEdit ? "Save changes" : "Create task"}
          </button>
        </div>
      </form>
    </div>
  );
}
