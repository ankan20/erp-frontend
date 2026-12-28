"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { X } from "lucide-react";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import { getPageActions } from "@/components/common/PageActionButtons";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { getPageAccess } from "@/helper/getPageAccess";
import { API_ENDPOINTS } from "@/config/api.config";
import { isHrLogin } from "@/lib/hrLogin";
import {
  Btn, Field, HrDialog, Notice, PageLoader, Pill, ReadValue, Section, SelectInput, TextArea, TextInput,
  fmtDate, fmtDateTime, hrCall,
} from "@/components/hr/common/HrKit";

const O = API_ENDPOINTS.HR.ONBOARDING;
const CATEGORIES = ["Documentation", "IT Setup", "HR Formalities", "Induction", "Training", "General"];
const STATUS_OPTS = [
  { value: "Pending", label: "Pending" },
  { value: "Done", label: "Done" },
  { value: "NA", label: "Not applicable" },
];
const cell = "h-[26px] w-full text-[13px] border border-[#8f8f8f] rounded-sm px-1.5 bg-white outline-none disabled:bg-[#edf8ed] disabled:border-[#7fa37f]";

export default function OnboardingChecklist() {
  const { empId } = useParams();
  const router = useRouter();
  const access = getPageAccess({ pageCode: "onboarding", pageType: "EDIT" });
  const pageActions = getPageActions({ router });
  const mayEdit = access.allowed && !access.disabled;
  const canEdit = mayEdit && isHrLogin();                       // the whole checklist
  const canDo = (t) => mayEdit && t.can_do;                     // status and remark of this task

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(null);
  const [filter, setFilter] = useState("all");
  const [naTask, setNaTask] = useState(null);
  const [naNote, setNaNote] = useState("");
  const [adding, setAdding] = useState(false);
  const [newTask, setNewTask] = useState({ category: "General", task_name: "", owner: "", due_date: "" });

  const load = useCallback(async () => {
    const r = await hrCall({ url: `${O.GET_BY_EMP}${empId}`, method: "GET" });
    if (r?.data) setData(r.data);
    setLoading(false);
  }, [empId]);

  useEffect(() => {
    if (!access.allowed) return;
     
    load();
  }, [access.allowed, load]);

  const update = async (task, patch) => {
    setSaving(task.id);
    const r = await hrCall({ url: `${O.UPDATE_TASK}${task.id}`, method: "PUT", data: patch });
    setSaving(null);
    if (r) load();
    return r;
  };

  const onStatus = (task, status) => {
    if (status === "NA" && !task.notes) {
      setNaTask(task);
      setNaNote("");
      return;
    }
    update(task, { status });
  };

  const remove = async (task) => {
    const r = await hrCall({ url: `${O.UPDATE_TASK}${task.id}`, method: "DELETE" }, { success: "Task removed" });
    if (r) load();
  };

  const addTask = async () => {
    setAdding(true);
    const r = await hrCall({ url: `${O.ADD_TASK}${empId}/tasks`, method: "POST", data: newTask }, { success: "Task added" });
    setAdding(false);
    if (r) {
      setNewTask({ category: newTask.category, task_name: "", owner: "", due_date: "" });
      load();
    }
  };

  const groups = useMemo(() => {
    const out = {};
    (data?.tasks || [])
      .filter((t) => filter === "all" || (filter === "open" ? t.status === "Pending" : filter === "overdue" ? t.overdue : true))
      .forEach((t) => (out[t.category || "General"] ||= []).push(t));
    return out;
  }, [data, filter]);

  if (!access.allowed) return <PageNotAvailable />;
  if (loading) return <PageLoader />;
  if (!data) return <HeaderWrapper header={<PageHeader actions={pageActions} />}><div className="p-3 text-sm">Checklist not found.</div></HeaderWrapper>;

  const { employee: e, summary: s } = data;

  return (
    <HeaderWrapper header={<PageHeader actions={pageActions} />}>
      <div className="p-3 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-x-4 gap-y-0.5">
          <Field label="Employee"><ReadValue>{e.full_name} ({e.emp_code})</ReadValue></Field>
          <Field label="Designation"><ReadValue>{[e.designation, e.department].filter(Boolean).join(" · ")}</ReadValue></Field>
          <Field label="Date of joining"><ReadValue>{fmtDate(e.date_of_joining)}</ReadValue></Field>
          <Field label="Reporting manager"><ReadValue>{e.reporting_manager}</ReadValue></Field>
          <Field label="Work location"><ReadValue>{e.work_location}</ReadValue></Field>
          <Field label="Status">
            <div className="flex items-center gap-2 px-1">
              <Pill value={s.onboarding_status} />
              <span className="text-[13px]">{s.done_tasks} of {s.total_tasks} done ({s.progress_pct}%)</span>
            </div>
          </Field>
        </div>

        {s.overdue_tasks > 0 && <Notice tone="error">{s.overdue_tasks} task(s) are past their due date.</Notice>}
        {s.onboarding_status === "Completed" && <Notice tone="ok">All tasks are done — onboarding is complete.</Notice>}

        <div className="flex items-center gap-2 text-[13px]">
          <span className="text-gray-600">Show:</span>
          {[["all", "All tasks"], ["open", `Pending (${s.pending_tasks})`], ["overdue", `Overdue (${s.overdue_tasks})`]].map(([k, l]) => (
            <label key={k} className="flex items-center gap-1 cursor-pointer">
              <input type="radio" name="f" checked={filter === k} onChange={() => setFilter(k)} className="accent-[#3b6ea5]" />
              {l}
            </label>
          ))}
          {isHrLogin() && <button type="button" className="ml-auto text-[#1f5f8b] underline" onClick={() => router.push(`/hr-management/employee/${e.id}`)}>
            Open employee record
          </button>}
        </div>

        {Object.keys(groups).length === 0 && <div className="text-[13px] text-gray-500">No task matches this filter.</div>}

        {Object.entries(groups).map(([cat, tasks]) => {
          const done = tasks.filter((t) => t.status !== "Pending").length;
          return (
            <Section key={cat} title={cat} right={<span className="text-[12px] font-normal">{done}/{tasks.length} done</span>} bodyClass="overflow-auto">
              <table className="w-full border-collapse text-sm table-fixed min-w-[1000px]">
                <thead className="bg-[#d9d9d9]">
                  <tr>
                    {[["Sl", 40], ["Task"], ["Owner", 150], ["Due date", 140], ["Status", 140], ["Done by", 160], ["Remarks", 240], ["", 32]].map(([h, w], i) => (
                      <th key={i} style={w ? { width: w } : undefined} className="border border-[#b5b5b5] px-2 py-1 text-[13px] font-semibold text-left">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tasks.map((t, i) => (
                    <tr key={t.id} className={t.overdue ? "bg-[#fdf0ef]" : t.status !== "Pending" ? "bg-[#f4f9f1]" : ""}>
                      <td className="border border-[#b5b5b5] px-2 py-1 w-[40px] text-center">{i + 1}</td>
                      <td className={`border border-[#b5b5b5] px-2 py-1 ${t.status === "NA" ? "line-through text-gray-500" : ""}`}>{t.task_name}</td>
                      <td className="border border-[#b5b5b5] px-1 py-0.5 w-[150px]">
                        <input
                          key={`${t.id}-${t.owner}`}
                          defaultValue={t.owner || ""}
                          disabled={!canEdit}
                          onBlur={(ev) => ev.target.value !== (t.owner || "") && update(t, { owner: ev.target.value })}
                          className={cell}
                        />
                      </td>
                      <td className="border border-[#b5b5b5] px-1 py-0.5 w-[140px]">
                        <input
                          type="date"
                          value={t.due_date || ""}
                          disabled={!canEdit}
                          onChange={(ev) => update(t, { due_date: ev.target.value })}
                          className={`${cell} ${t.overdue ? "border-red-500 text-red-700" : ""}`}
                        />
                      </td>
                      <td className="border border-[#b5b5b5] px-1 py-0.5 w-[140px]">
                        <select value={t.status} disabled={!canDo(t) || saving === t.id} onChange={(ev) => onStatus(t, ev.target.value)} className={cell}>
                          {STATUS_OPTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </td>
                      <td className="border border-[#b5b5b5] px-2 py-1 w-[170px] text-[12px]">
                        {t.status !== "Pending" ? <>{t.done_by || "-"}<div className="text-gray-500">{fmtDateTime(t.completedTs || t.completed_at)}</div></> : "-"}
                      </td>
                      <td className="border border-[#b5b5b5] px-1 py-0.5">
                        <input
                          key={`${t.id}-${t.notes}`}
                          defaultValue={t.notes || ""}
                          disabled={!canDo(t)}
                          placeholder="Add remark"
                          onBlur={(ev) => ev.target.value !== (t.notes || "") && update(t, { notes: ev.target.value })}
                          className={cell}
                        />
                      </td>
                      <td className="border border-[#b5b5b5] px-1 py-0.5 w-[32px] text-center">
                        {canEdit && t.status === "Pending" && (
                          <button type="button" title="Remove task" onClick={() => remove(t)} className="p-0.5 text-gray-500 hover:text-red-600">
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Section>
          );
        })}

        {canEdit && (
          <Section title="Add a task">
            <div className="flex flex-wrap items-end gap-2">
              <div className="w-[170px]">
                <SelectInput value={newTask.category} onChange={(v) => setNewTask((n) => ({ ...n, category: v }))} options={CATEGORIES} placeholder="Category" />
              </div>
              <div className="flex-1 min-w-[220px]">
                <TextInput placeholder="Task, e.g. Issue safety shoes" value={newTask.task_name} onChange={(v) => setNewTask((n) => ({ ...n, task_name: v }))} />
              </div>
              <div className="w-[160px]">
                <TextInput placeholder="Owner" value={newTask.owner} onChange={(v) => setNewTask((n) => ({ ...n, owner: v }))} />
              </div>
              <div className="w-[150px]">
                <TextInput type="date" value={newTask.due_date} onChange={(v) => setNewTask((n) => ({ ...n, due_date: v }))} />
              </div>
              <Btn loading={adding} disabled={!newTask.task_name.trim()} onClick={addTask}>Add Task</Btn>
            </div>
          </Section>
        )}
      </div>

      <HrDialog
        open={!!naTask}
        onClose={() => setNaTask(null)}
        title="Mark as not applicable"
        footer={
          <>
            <Btn kind="plain" onClick={() => setNaTask(null)}>Close</Btn>
            <Btn
              kind="submit"
              disabled={!naNote.trim()}
              data-shortcut="submit"
              onClick={async () => { if (await update(naTask, { status: "NA", notes: naNote })) setNaTask(null); }}
            >
              Save
            </Btn>
          </>
        }
      >
        <p className="text-[13px]">{naTask?.task_name}</p>
        <Field label="Why not applicable" required>
          <TextArea value={naNote} onChange={setNaNote} placeholder="e.g. Site staff — no laptop issued" />
        </Field>
      </HrDialog>
    </HeaderWrapper>
  );
}
