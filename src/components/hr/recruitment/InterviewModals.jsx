"use client";

import { useState } from "react";
import { toast } from "sonner";
import { API_ENDPOINTS } from "@/config/api.config";
import { Modal, StageBadge, call, inputCls, labelCls, fmtDate, PARKED_STAGES, CLOSED_STAGES } from "./shared";

const SCHEDULABLE = (c) => !["Offer", "Joined", ...PARKED_STAGES, ...CLOSED_STAGES].includes(c.stage);

export function ScheduleInterviewModal({ candidates, meta, candidate, interview, onClose, onDone }) {
  const editing = !!interview;
  const [f, setF] = useState(() => ({
    candidate_id: candidate?.id ? String(candidate.id) : interview ? String(interview.candidate_id) : "",
    scheduled_date: interview?.scheduled_date || "",
    scheduled_time: interview?.scheduled_time || "",
    round_name: interview?.round_name || "",
    mode: interview?.mode || candidate?.interview_mode || "Video Call",
    interviewer: interview?.interviewer || "",
  }));
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const options = candidates.filter((c) => SCHEDULABLE(c) || String(c.id) === f.candidate_id);

  const save = async () => {
    if (!f.candidate_id || !f.scheduled_date) return toast.error("Select candidate and date");
    setSaving(true);
    const r = editing
      ? await call({ url: `${API_ENDPOINTS.HR.RECRUITMENT.INTERVIEWS_UPDATE}${interview.id}`, method: "PUT", data: f })
      : await call({ url: API_ENDPOINTS.HR.RECRUITMENT.INTERVIEWS_CREATE, method: "POST", data: { ...f, candidate_id: Number(f.candidate_id) } });
    setSaving(false);
    if (r?.data) { toast.success(editing ? "Interview rescheduled" : "Interview scheduled"); onDone?.(r.data); }
  };

  return (
    <Modal
      title={editing ? "Reschedule Interview" : "Schedule Interview"}
      subtitle={!editing ? "Candidates at Applied / Screening / Shortlisted move to Interview." : undefined}
      onClose={onClose}
      width="max-w-md"
      footer={
        <>
          <button onClick={onClose} className="px-4 py-2 text-sm rounded-sm border border-[#8f8f8f] bg-white text-black hover:bg-gray-50">Cancel</button>
          <button data-shortcut="submit" disabled={saving} onClick={save} className="px-4 py-2 text-sm rounded-sm bg-[#7fc3d4] border border-[#4d8ea3] text-black hover:bg-[#6bb3c6] disabled:opacity-60">
            {saving ? "Saving…" : editing ? "Save" : "Schedule"}
          </button>
        </>
      }
    >
      <div className="space-y-3">
        <div>
          <label className={labelCls}>Candidate *</label>
          <select disabled={editing || !!candidate} value={f.candidate_id} onChange={(e) => { const id = e.target.value; const c = candidates.find((x) => String(x.id) === id); setF((p) => ({ ...p, candidate_id: id, mode: c?.interview_mode || p.mode })); }} className={inputCls}>
            <option value="">Select candidate…</option>
            {options.map((c) => <option key={c.id} value={c.id}>{c.name} — {c.job_title} ({c.stage})</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Date *</label>
            <input type="date" value={f.scheduled_date} onChange={(e) => set("scheduled_date", e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Time</label>
            <input type="time" value={f.scheduled_time} onChange={(e) => set("scheduled_time", e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Round</label>
            <select value={f.round_name} onChange={(e) => set("round_name", e.target.value)} className={inputCls}>
              <option value="">Select round…</option>
              {(meta?.rounds || []).map((r) => <option key={r}>{r}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Mode</label>
            <select value={f.mode} onChange={(e) => set("mode", e.target.value)} className={inputCls}>
              {(meta?.interview_modes || ["Video Call", "In-Person", "Phone"]).map((m) => <option key={m}>{m}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className={labelCls}>Interviewer(s)</label>
          <input value={f.interviewer} onChange={(e) => set("interviewer", e.target.value)} className={inputCls} placeholder="e.g. Project Manager, HR Head" />
        </div>
      </div>
    </Modal>
  );
}

const DECISIONS = [
  { key: "Advance", label: "Next round", help: "Stays at Interview — schedule the next round", cls: "border-[#4d8ea3] bg-[#eef5fb]" },
  { key: "Select", label: "Select", help: "Moves to Selected — ready for offer", cls: "border-[#6a9a4b] bg-[#eef6e9]" },
  { key: "Hold", label: "Hold", help: "Moves to On Hold — needs a reason", cls: "border-[#b38f2a] bg-[#fdf6e3]" },
  { key: "Reject", label: "Reject", help: "Moves to Rejected — needs a reason", cls: "border-[#c0504d] bg-[#fbeaea]" },
];

export function InterviewResultModal({ interview, meta, onClose, onDone }) {
  const [f, setF] = useState({
    score: interview.score ?? "",
    feedback: interview.feedback || "",
    decision: interview.decision || "",
    reason: "",
    follow_up_date: "",
    status: interview.status === "Scheduled" ? "Completed" : interview.status,
  });
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const reasonStage = f.decision === "Reject" ? "Rejected" : f.decision === "Hold" ? "On Hold" : null;
  const reasons = reasonStage ? meta?.reasons?.[reasonStage] || [] : [];
  const noShow = f.status === "No Show" || f.status === "Cancelled";

  const save = async () => {
    if (!noShow && !f.decision) return toast.error("Select the decision");
    if (reasonStage && !f.reason) return toast.error(`Select the reason for ${reasonStage}`);
    if (f.reason === "Other" && !f.feedback.trim()) return toast.error("Write the feedback when the reason is 'Other'");
    setSaving(true);
    const data = noShow
      ? { status: f.status, feedback: f.feedback }
      : { ...f, score: f.score === "" ? null : Number(f.score), reason: f.reason || undefined, follow_up_date: f.follow_up_date || undefined };
    const r = await call({ url: `${API_ENDPOINTS.HR.RECRUITMENT.INTERVIEWS_UPDATE}${interview.id}`, method: "PUT", data });
    setSaving(false);
    if (r?.data) {
      const st = r.data.candidate?.stage;
      toast.success(`Result saved${st ? ` · ${interview.candidate_name} is now ${st}` : ""}`);
      onDone?.(r.data);
    }
  };

  return (
    <Modal
      title="Record Interview Result"
      subtitle={`${interview.candidate_name} · ${interview.round_name || "Interview"} · ${fmtDate(interview.scheduled_date)}`}
      onClose={onClose}
      width="max-w-lg"
      footer={
        <>
          <button onClick={onClose} className="px-4 py-2 text-sm rounded-sm border border-[#8f8f8f] bg-white text-black hover:bg-gray-50">Cancel</button>
          <button data-shortcut="submit" disabled={saving} onClick={save} className="px-4 py-2 text-sm rounded-sm bg-[#7fc3d4] border border-[#4d8ea3] text-black hover:bg-[#6bb3c6] disabled:opacity-60">
            {saving ? "Saving…" : "Save Result"}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs text-gray-500">
          Candidate is at <StageBadge stage={interview.candidate_stage} />
        </div>
        <div className="flex gap-2">
          {["Completed", "No Show", "Cancelled"].map((s) => (
            <button key={s} onClick={() => set("status", s)}
              className={`text-xs px-3 py-1.5 rounded-sm border ${f.status === s ? "bg-[#7fc3d4] border-[#4d8ea3] text-black" : "border-[#8f8f8f] bg-white text-black hover:bg-gray-50"}`}>
              {s}
            </button>
          ))}
        </div>

        {!noShow && (
          <>
            <div className="grid grid-cols-2 gap-2">
              {DECISIONS.map((d) => (
                <button key={d.key} onClick={() => setF((p) => ({ ...p, decision: d.key, reason: "" }))}
                  className={`text-left rounded-sm border-2 p-2.5 ${f.decision === d.key ? d.cls : "border-gray-200 hover:bg-gray-50"}`}>
                  <p className="text-sm font-semibold">{d.label}</p>
                  <p className="text-[11px] opacity-75">{d.help}</p>
                </button>
              ))}
            </div>

            {reasonStage && (
              <div>
                <label className={labelCls}>Reason *</label>
                <select value={f.reason} onChange={(e) => set("reason", e.target.value)} className={inputCls}>
                  <option value="">Select reason…</option>
                  {reasons.map((r) => <option key={r}>{r}</option>)}
                </select>
              </div>
            )}
            {f.decision === "Hold" && (
              <div>
                <label className={labelCls}>Follow up on</label>
                <input type="date" value={f.follow_up_date} onChange={(e) => set("follow_up_date", e.target.value)} className={inputCls} />
              </div>
            )}
            <div>
              <label className={labelCls}>Score (0–100)</label>
              <input type="number" min={0} max={100} value={f.score} onChange={(e) => set("score", e.target.value)} className={inputCls} />
            </div>
          </>
        )}
        <div>
          <label className={labelCls}>Feedback</label>
          <textarea rows={3} value={f.feedback} onChange={(e) => set("feedback", e.target.value)} className={`${inputCls} resize-none`} placeholder="Strengths, gaps, what was asked" />
        </div>
      </div>
    </Modal>
  );
}
