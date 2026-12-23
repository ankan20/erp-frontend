"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { API_ENDPOINTS } from "@/config/api.config";
import { Modal, StageBadge, MatchScore, call, inputCls, labelCls, fmtDate } from "./shared";

const EMPTY = {
  job_opening_id: "", name: "", email: "", mobile: "", source: "", applied_date: "",
  current_location: "", current_company: "", current_designation: "", total_experience: "",
  current_ctc: "", expected_ctc: "", notice_period: "", skills: "", education: "",
  stage: "Applied", notes: "",
};

const FIELDS = [
  ["Full Name *", "name", "text"],
  ["Email", "email", "email"],
  ["Mobile", "mobile", "tel"],
  ["Current Location", "current_location", "text"],
  ["Current Company", "current_company", "text"],
  ["Current Designation", "current_designation", "text"],
  ["Total Experience", "total_experience", "text"],
  ["Notice Period", "notice_period", "text"],
  ["Current CTC", "current_ctc", "text"],
  ["Expected CTC", "expected_ctc", "text"],
];

const eduText = (list) =>
  (list || []).map((e) => [e.degree, e.institute, e.year].filter(Boolean).join(", ")).filter(Boolean).join("; ");

/**
 * Add a candidate (optionally from a CV, which fills the form) or edit one (`candidate` given).
 */
export default function CandidateFormModal({ jobs, meta, candidate, defaultJobId, onClose, onSaved }) {
  const editing = !!candidate;
  const [form, setForm] = useState(() =>
    editing
      ? Object.fromEntries(Object.keys(EMPTY).map((k) => [k, candidate[k] ?? ""]))
      : { ...EMPTY, job_opening_id: defaultJobId ? String(defaultJobId) : "", applied_date: new Date().toISOString().slice(0, 10) }
  );
  const [cv, setCv] = useState(null); // { resume_url, file_name, fields, method, warning }
  const [autoKeys, setAutoKeys] = useState(new Set());
  const [reading, setReading] = useState(false);
  const [dups, setDups] = useState([]);
  const [allowDup, setAllowDup] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef(null);

  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setAutoKeys((s) => { if (!s.has(k)) return s; const n = new Set(s); n.delete(k); return n; });
  };

  const openJobs = jobs.filter((j) => !["Closed", "Draft"].includes(j.status) || String(j.id) === String(form.job_opening_id));
  const selectedJob = jobs.find((j) => String(j.id) === String(form.job_opening_id));

  const readCv = async (file) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) return toast.error("The CV is larger than 10 MB");
    const fd = new FormData();
    fd.append("file", file);
    if (form.job_opening_id) fd.append("job_opening_id", form.job_opening_id);
    setReading(true);
    const r = await call({ url: API_ENDPOINTS.HR.RECRUITMENT.PARSE_CV, method: "POST", data: fd });
    setReading(false);
    if (!r?.data) return;
    const d = r.data;
    setCv(d);
    setDups(d.duplicates || []);
    const f = d.fields || {};
    const incoming = {
      name: f.name, email: f.email, mobile: f.mobile, current_location: f.current_location,
      current_company: f.current_company, current_designation: f.current_designation,
      total_experience: f.total_experience, current_ctc: f.current_ctc, expected_ctc: f.expected_ctc,
      notice_period: f.notice_period, skills: (f.skills || []).join(", "), education: eduText(f.education),
    };
    // A new CV replaces what the last CV filled; what the user typed stays.
    const next = { ...form };
    const filled = new Set();
    Object.entries(incoming).forEach(([k, v]) => {
      if (v && (!String(form[k] || "").trim() || autoKeys.has(k))) { next[k] = v; filled.add(k); }
    });
    setForm(next);
    setAutoKeys(filled);
    if (d.warning) toast.warning(d.warning);
    else toast.success(`CV read — ${filled.size} field${filled.size === 1 ? "" : "s"} filled. Please check them.`);
  };

  const checkDups = async () => {
    if (!form.email && !form.mobile) return;
    const r = await call(
      { url: API_ENDPOINTS.HR.RECRUITMENT.CHECK_DUPLICATES, method: "POST", data: { email: form.email, mobile: form.mobile, exclude_id: candidate?.id } },
      { quiet: true }
    );
    if (r?.data) setDups(r.data);
  };

  const save = async () => {
    if (!form.name.trim()) return toast.error("Name is required");
    if (!form.job_opening_id) return toast.error("Select the vacancy");
    setSaving(true);
    const payload = { ...form, job_opening_id: Number(form.job_opening_id) };
    let r;
    if (editing) {
      delete payload.stage;
      r = await call({ url: `${API_ENDPOINTS.HR.RECRUITMENT.CANDIDATES_UPDATE}${candidate.id}`, method: "PUT", data: payload });
    } else {
      if (cv) {
        payload.resume_url = cv.resume_url;
        payload.cv_summary = cv.fields?.summary || "";
        payload.match_score = cv.fields?.match_score ?? null;
        payload.match_notes = cv.fields?.match_notes || "";
        if (cv.method === "ai") payload.cv_parsed = cv.fields;
      }
      payload.allow_duplicate = allowDup;
      r = await call({ url: API_ENDPOINTS.HR.RECRUITMENT.CANDIDATES_CREATE, method: "POST", data: payload });
    }
    setSaving(false);
    if (r?.data) {
      toast.success(editing ? "Candidate updated" : "Candidate added");
      onSaved?.(r.data);
    }
  };

  const sameJobDup = dups.some((d) => String(d.job_opening_id) === String(form.job_opening_id));
  const fieldCls = (k) => `${inputCls} ${autoKeys.has(k) ? "bg-amber-50 border-amber-300" : ""}`;

  return (
    <Modal
      title={editing ? `Edit ${candidate.name}` : "Add Candidate"}
      subtitle={editing ? "Profile details" : "Drop the CV first — the form fills itself. Check the highlighted fields before saving."}
      onClose={onClose}
      width="max-w-3xl"
      footer={
        <>
          {!editing && sameJobDup && (
            <label className="mr-auto flex items-center gap-2 text-xs text-orange-700">
              <input type="checkbox" checked={allowDup} onChange={(e) => setAllowDup(e.target.checked)} />
              Add anyway (re-application for the same vacancy)
            </label>
          )}
          <button onClick={onClose} className="px-4 py-2 text-sm rounded-sm border border-[#8f8f8f] bg-white text-black hover:bg-gray-50">Cancel</button>
          <button data-shortcut="submit" disabled={saving || reading} onClick={save} className="px-4 py-2 text-sm rounded-sm bg-[#7fc3d4] border border-[#4d8ea3] text-black hover:bg-[#6bb3c6] disabled:opacity-60">
            {saving ? "Saving…" : editing ? "Save Changes" : "Add Candidate"}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Vacancy first: the CV reader scores the fit against it */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Vacancy *</label>
            <select value={form.job_opening_id} onChange={(e) => set("job_opening_id", e.target.value)} className={inputCls}>
              <option value="">Select vacancy…</option>
              {openJobs.map((j) => (
                <option key={j.id} value={j.id}>{j.title}{j.department ? ` (${j.department})` : ""}{j.status !== "Open" ? ` — ${j.status}` : ""}</option>
              ))}
            </select>
          </div>
          {selectedJob && (
            <div className="text-xs text-gray-500 self-end pb-2">
              {[selectedJob.location, selectedJob.experience_required, selectedJob.salary_band].filter(Boolean).join(" · ") || "—"}
              <span className="ml-2 text-gray-400">{selectedJob.remaining_count ?? selectedJob.openings_count} seat(s) open</span>
            </div>
          )}
        </div>

        {!editing && (
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); readCv(e.dataTransfer.files?.[0]); }}
            onClick={() => !reading && fileRef.current?.click()}
            className={`rounded-sm border-2 border-dashed p-4 text-center cursor-pointer transition-colors ${
              dragOver ? "border-[#4d8ea3] bg-[#eef5fb]" : cv ? "border-[#6a9a4b] bg-[#eef6e9]" : "border-[#8f8f8f] hover:bg-[#f7f7f7]"
            }`}
          >
            <input ref={fileRef} type="file" accept=".pdf,.docx,.txt,.jpg,.jpeg,.png,.webp" className="hidden"
              onChange={(e) => { readCv(e.target.files?.[0]); e.target.value = ""; }} />
            {reading ? (
              <div className="flex items-center justify-center gap-2 text-sm text-[#144664]">
                <span className="w-4 h-4 border-2 border-[#4d8ea3] border-t-transparent rounded-full animate-spin" />
                Reading the CV…
              </div>
            ) : cv ? (
              <div className="text-sm">
                <p className="font-semibold text-[#2f6b1f]">{cv.file_name}</p>
                <p className="text-xs text-gray-500 mt-0.5">
                  {cv.method === "ai" ? "Details read from the CV" : "Basic read only — please check every field"} · click or drop to use another CV
                </p>
              </div>
            ) : (
              <div className="text-sm text-gray-500">
                <p className="font-medium text-gray-700">Drop the CV here or click to upload</p>
                <p className="text-xs mt-0.5">PDF, DOCX, TXT or a photo · up to 10 MB · name, contact, experience, skills, education are filled in</p>
              </div>
            )}
          </div>
        )}

        {cv?.warning && <p className="text-xs border-l-4 border-[#d9a441] bg-[#fdf6e3] px-2 py-1">{cv.warning}</p>}

        {cv?.fields && (cv.fields.summary || cv.fields.match_score !== null) && (
          <div className="border-l-4 border-[#6d9dc5] bg-[#eef5fb] px-2 py-1.5 text-xs space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[#144664]">CV summary</span>
              <MatchScore score={cv.fields.match_score} />
            </div>
            {cv.fields.summary && <p className="text-gray-700">{cv.fields.summary}</p>}
            {cv.fields.match_notes && <p className="text-gray-500"><b>Fit:</b> {cv.fields.match_notes}</p>}
            {cv.fields.work_history?.length > 0 && (
              <p className="text-gray-500">
                <b>Work:</b> {cv.fields.work_history.slice(0, 3).map((w) => `${w.designation || "—"} @ ${w.company} (${w.from || "?"}–${w.to || "?"})`).join(" · ")}
              </p>
            )}
          </div>
        )}

        {dups.length > 0 && (
          <div className="border-l-4 border-[#d9a441] bg-[#fdf6e3] px-2 py-1.5 text-xs">
            <p className="font-semibold mb-1">Applied before with the same email / mobile</p>
            {dups.map((d) => (
              <div key={d.id} className="flex items-center gap-2 py-0.5 text-gray-700">
                <span className="font-medium">{d.name}</span>
                <span className="text-gray-400">for</span>
                <span>{d.job_title || "—"}</span>
                <StageBadge stage={d.stage} before={d.stage_before_exit} />
                {d.status_reason && <span className="text-gray-500">({d.status_reason})</span>}
                <span className="text-gray-400 ml-auto">{fmtDate(d.applied_date)}</span>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          {FIELDS.map(([lbl, key, type]) => (
            <div key={key}>
              <label className={labelCls}>
                {lbl}{autoKeys.has(key) && <span className="ml-1 text-amber-600">· from CV</span>}
              </label>
              <input
                type={type}
                value={form[key] ?? ""}
                onChange={(e) => set(key, e.target.value)}
                onBlur={key === "email" || key === "mobile" ? checkDups : undefined}
                className={fieldCls(key)}
              />
            </div>
          ))}
          <div className="col-span-2">
            <label className={labelCls}>Skills (comma separated){autoKeys.has("skills") && <span className="ml-1 text-amber-600">· from CV</span>}</label>
            <input value={form.skills ?? ""} onChange={(e) => set("skills", e.target.value)} className={fieldCls("skills")} placeholder="AutoCAD, Quantity Surveying, RCC" />
          </div>
          <div className="col-span-2">
            <label className={labelCls}>Education{autoKeys.has("education") && <span className="ml-1 text-amber-600">· from CV</span>}</label>
            <input value={form.education ?? ""} onChange={(e) => set("education", e.target.value)} className={fieldCls("education")} placeholder="B.Tech Civil, NIT Durgapur, 2018" />
          </div>
          <div>
            <label className={labelCls}>Source</label>
            <select value={form.source ?? ""} onChange={(e) => set("source", e.target.value)} className={inputCls}>
              <option value="">Select source…</option>
              {(meta?.sources || []).map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Applied On</label>
            <input type="date" value={form.applied_date ?? ""} onChange={(e) => set("applied_date", e.target.value)} className={inputCls} />
          </div>
          {!editing && (meta?.entry_stages?.length || 0) > 1 && (
            <div>
              <label className={labelCls}>Start at stage</label>
              <select value={form.stage} onChange={(e) => set("stage", e.target.value)} className={inputCls}>
                {meta.entry_stages.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
          )}
          <div className={editing || (meta?.entry_stages?.length || 0) <= 1 ? "col-span-2" : ""}>
            <label className={labelCls}>Notes</label>
            <input value={form.notes ?? ""} onChange={(e) => set("notes", e.target.value)} className={inputCls} />
          </div>
        </div>
      </div>
    </Modal>
  );
}
