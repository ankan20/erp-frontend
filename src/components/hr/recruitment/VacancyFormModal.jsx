"use client";

import { useState } from "react";
import { toast } from "sonner";
import { API_ENDPOINTS } from "@/config/api.config";
import { isHrLogin } from "@/lib/hrLogin";
import { Btn } from "@/components/hr/common/HrKit";
import RichTextEditor from "@/components/issue-tracker/RichTextEditor";
import { Modal, call, inputCls, labelCls } from "./shared";

const R = API_ENDPOINTS.HR.RECRUITMENT;

const EMPTY = {
  title: "", department: "", location: "", openings_count: 1,
  experience_required: "", job_type: "Full-time", status: "Open",
  salary_band: "", deadline: "", description: "", requirements: "",
  assessment: "", assessment_required: false,
  show_on_website: true, show_salary: false,
};

const FIELDS = [
  ["Job Title *", "title", "text"], ["Department", "department", "text"], ["Location", "location", "text"],
  ["Experience Required", "experience_required", "text"], ["Salary Band", "salary_band", "text"], ["Deadline", "deadline", "date"],
];

// the server knows editor text from old plain text by its first tag
const asHtml = (v) => (!v || /^\s*<[a-z]/i.test(v) ? v : `<div>${v}</div>`);

async function uploadPicture(file) {
  if (file.size > 5 * 1024 * 1024) {
    toast.error("The picture is larger than 5 MB");
    return null;
  }
  const fd = new FormData();
  fd.append("file", file);
  const r = await call({ url: R.JOBS_PICTURE, method: "POST", data: fd });
  return r?.data?.url || null;
}

function Check({ label, checked, onChange, disabled }) {
  return (
    <label className={`flex items-center gap-2 text-sm ${disabled ? "opacity-60" : "cursor-pointer"}`}>
      <input type="checkbox" disabled={disabled} checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

/** Add or edit a vacancy. `job` is given when editing. */
export default function VacancyFormModal({ job, onClose, onSaved }) {
  const [form, setForm] = useState(() => Object.fromEntries(Object.keys(EMPTY).map((k) => [k, job ? job[k] ?? "" : EMPTY[k]])));
  const [withAssessment, setWithAssessment] = useState(!!job?.assessment);
  const [saving, setSaving] = useState("");
  const hr = isHrLogin(); // others send a draft: HR sets the salary band, the website and posts it
  const isDraft = !job || job.status === "Draft";
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async (status) => {
    if (saving) return;
    if (!form.title.trim()) return toast.error("Job title is required");
    setSaving(status);
    const data = {
      ...form,
      status,
      description: asHtml(form.description),
      requirements: asHtml(form.requirements),
      assessment: withAssessment ? asHtml(form.assessment) : "",
      assessment_required: withAssessment && !!form.assessment_required,
    };
    const r = await call(job
      ? { url: `${R.JOBS_UPDATE}${job.id}`, method: "PUT", data }
      : { url: R.JOBS_CREATE, method: "POST", data });
    setSaving("");
    if (!r?.data) return;
    toast.success(!hr ? (job ? "Saved" : "Sent to HR") : status === "Draft" ? "Draft saved" : isDraft ? "Vacancy posted" : "Vacancy updated");
    onSaved();
  };

  return (
    <Modal
      title={!hr ? (job ? "Edit Vacancy Request" : "Raise a Vacancy") : !job ? "Post New Vacancy" : isDraft ? "Edit Draft Vacancy" : "Edit Vacancy"}
      onClose={onClose}
      width="max-w-3xl"
      keepOpen
      footer={
        <>
          <Btn kind="plain" onClick={onClose}>Cancel</Btn>
          {hr && isDraft && <Btn kind="draft" loading={saving === "Draft"} disabled={!!saving} onClick={() => save("Draft")}>Save as Draft</Btn>}
          <Btn data-shortcut="submit" kind="submit" loading={!!saving && (!hr || saving !== "Draft")} disabled={!!saving} onClick={() => save(!hr ? "Draft" : isDraft ? "Open" : form.status)}>
            {!hr ? (job ? "Save" : "Send to HR") : isDraft ? "Post Vacancy" : "Save"}
          </Btn>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        {FIELDS.filter(([, key]) => hr || key !== "salary_band").map(([lbl, key, type]) => (
          <div key={key}>
            <label className={labelCls}>{lbl}</label>
            <input type={type} value={form[key]} onChange={(e) => set(key)(e.target.value)} className={inputCls} />
          </div>
        ))}
        <div>
          <label className={labelCls}>Seats</label>
          <input type="number" min={1} value={form.openings_count} onChange={(e) => set("openings_count")(Number(e.target.value))} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Job Type</label>
          <select value={form.job_type} onChange={(e) => set("job_type")(e.target.value)} className={inputCls}>
            <option>Full-time</option><option>Part-time</option><option>Contract</option><option>Intern</option>
          </select>
        </div>
        <div className="col-span-2">
          <span className={labelCls}>Job Description <span className="font-normal text-gray-600">(CVs are scored against this)</span></span>
          <RichTextEditor label="Job Description" initialHtml={form.description} onChange={set("description")} onUploadImage={uploadPicture} placeholder="About the role and the work" />
        </div>
        <div className="col-span-2">
          <span className={labelCls}>Requirements <span className="font-normal text-gray-600">(qualification, skills)</span></span>
          <RichTextEditor label="Requirements" initialHtml={form.requirements} onChange={set("requirements")} onUploadImage={uploadPicture} placeholder="Qualification, skills, tools" />
        </div>
        <div className="col-span-2 border border-[#b5b5b5] rounded-sm bg-[#f7f7f7] px-3 py-2 space-y-2">
          <Check label="Add an assessment for applicants" checked={withAssessment} onChange={setWithAssessment} />
          {withAssessment && (
            <>
              <RichTextEditor label="Assessment" initialHtml={form.assessment} onChange={set("assessment")} onUploadImage={uploadPicture} placeholder="Task or questions, for example: edit a 30-second video and share its link" />
              <Check label="Applicants must answer it to apply" checked={form.assessment_required} onChange={set("assessment_required")} />
              <p className="text-[12px] text-gray-600">Applicants type their answer or paste a link (Drive, YouTube) in the website form. It shows on their candidate page.</p>
            </>
          )}
        </div>
        {hr && <div className="col-span-2 border border-[#b5b5b5] rounded-sm bg-[#f7f7f7] px-3 py-2 space-y-1.5">
          <Check label="Show on website" checked={form.show_on_website} onChange={set("show_on_website")} />
          <Check label="Show the salary band to the public" disabled={!form.show_on_website} checked={form.show_salary} onChange={set("show_salary")} />
          <p className="text-[12px] text-gray-600">Anyone can read the title, description, requirements and assessment on the careers page while the vacancy is Open and its deadline is not over. Drafts are never shown.</p>
        </div>}
      </div>
    </Modal>
  );
}
