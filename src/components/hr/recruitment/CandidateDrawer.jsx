"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { API_ENDPOINTS } from "@/config/api.config";
import {
  PIPELINE_STAGES, STAGE_HELP, StageBadge, MatchScore, Avatar, call,
  isParked, isClosed, needsReason, nextStage, fmtDate, fmtDateTime, daysSince,
} from "./shared";

function Stepper({ c }) {
  const parkedOrClosed = needsReason(c.stage);
  const at = parkedOrClosed ? c.stage_before_exit : c.stage;
  const idx = PIPELINE_STAGES.indexOf(at);
  return (
    <div className="flex items-center">
      {PIPELINE_STAGES.map((s, i) => {
        const done = i < idx || (i === idx && !parkedOrClosed && s === "Joined");
        const current = i === idx;
        let dot = "bg-white border-[#c8c8c8] text-gray-500";
        if (done) dot = "bg-[#e8f0df] border-[#a9c18e] text-[#2f6b1f]";
        if (current && !parkedOrClosed && s !== "Joined") dot = "bg-[#7fc3d4] border-[#4d8ea3] text-black";
        if (current && isParked(c.stage)) dot = "bg-[#f4d47c] border-[#b38f2a] text-black";
        if (current && isClosed(c.stage)) dot = "bg-[#f2b8b5] border-[#c0504d] text-black";
        return (
          <div key={s} className="flex items-center flex-1 last:flex-none">
            <div className="flex flex-col items-center gap-1 w-14" title={STAGE_HELP[s]}>
              <div className={`w-6 h-6 rounded-sm border flex items-center justify-center text-[10px] font-bold ${dot}`}>
                {current && isClosed(c.stage) ? "X" : current && isParked(c.stage) ? "II" : i + 1}
              </div>
              <span className={`text-[10px] leading-tight text-center ${current ? "font-semibold text-gray-800" : "text-gray-400"}`}>{s}</span>
            </div>
            {i < PIPELINE_STAGES.length - 1 && <div className={`h-0.5 flex-1 -mt-4 ${i < idx ? "bg-[#a9c18e]" : "bg-[#c8c8c8]"}`} />}
          </div>
        );
      })}
    </div>
  );
}

function StatusBanner({ c }) {
  if (!needsReason(c.stage)) {
    const days = daysSince(c.stage_changed_at);
    return (
      <p className="text-xs text-gray-500">
        At <b className="text-gray-700">{c.stage}</b> — {STAGE_HELP[c.stage]?.toLowerCase()}
        {days !== null && <> · for {days === 0 ? "less than a day" : `${days} day${days === 1 ? "" : "s"}`}</>}
      </p>
    );
  }
  const closed = isClosed(c.stage);
  return (
    <div className={`border-l-4 px-3 py-1.5 text-[13px] ${closed ? "border-[#c0504d] bg-[#fbeaea]" : "border-[#d9a441] bg-[#fdf6e3]"}`}>
      <p className="font-semibold">
        {c.stage}{c.stage_before_exit ? ` at ${c.stage_before_exit} stage` : ""}
      </p>
      <p className="text-gray-700 mt-0.5"><span className="text-gray-500">Reason:</span> {c.status_reason || "—"}</p>
      {c.status_remarks && <p className="text-gray-600 text-xs mt-0.5">“{c.status_remarks}”</p>}
      <p className="text-[11px] text-gray-500 mt-1">
        Since {fmtDateTime(c.stage_changed_at)}
        {c.follow_up_date && <> · <b>Follow up {fmtDate(c.follow_up_date)}</b></>}
      </p>
    </div>
  );
}

function Field({ label, value }) {
  return (
    <div>
      <p className="text-[11px] text-gray-600">{label}</p>
      <p className="text-[13px] text-black border-b border-[#e3e3e3] pb-0.5">{value || "-"}</p>
    </div>
  );
}

export default function CandidateDrawer({ candidateId, onClose, onChanged, onMove, onEdit, onSchedule, onResult, readOnly = false }) {
  const [c, setC] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const fileRef = useRef(null);

  const load = useCallback(async () => {
    const r = await call({ url: `${API_ENDPOINTS.HR.RECRUITMENT.CANDIDATES_UPDATE}${candidateId}`, method: "GET" });
    if (r?.data) setC(r.data);
  }, [candidateId]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount / when filters change
  useEffect(() => { load(); }, [load]);
  // let the page ask for a reload after a modal saved
  useEffect(() => {
    const h = (e) => { if (!e.detail || e.detail === candidateId) load(); };
    window.addEventListener("recruitment:candidate-changed", h);
    return () => window.removeEventListener("recruitment:candidate-changed", h);
  }, [candidateId, load]);

  const uploadCv = async (file) => {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    setUploading(true);
    const r = await call({ url: `${API_ENDPOINTS.HR.RECRUITMENT.CANDIDATES_UPDATE}${candidateId}/cv`, method: "POST", data: fd });
    setUploading(false);
    if (r?.data) {
      const n = r.data.filled?.length || 0;
      if (r.data.warning) toast.warning(r.data.warning);
      else toast.success(`CV saved${n ? ` — ${n} empty field${n === 1 ? "" : "s"} filled from it` : ""}`);
      load();
      onChanged?.();
    }
  };

  if (!c) {
    return (
      <div className="fixed inset-0 z-[60] bg-black/30" onMouseDown={onClose}>
        <div className="absolute right-0 top-0 h-full w-full max-w-2xl bg-white flex items-center justify-center text-gray-400">Loading…</div>
      </div>
    );
  }

  const next = nextStage(c.stage);
  const offerLetter = (c.letters || []).find((l) => l.letter_type === "offer");
  const apptLetter = (c.letters || []).find((l) => l.letter_type === "appointment");
  const offerOk = offerLetter ? offerLetter.status === "Accepted" : c.offer_letter_generated;
  const locks = c.locks || {}; // stage → what is missing, from the server
  const pendingRound = c.stage === "Interview" ? c.interviews?.find((iv) => iv.status === "Scheduled") : null;
  const atForExit = needsReason(c.stage) ? c.stage_before_exit : c.stage;
  const canDecline = ["Selected", "Offer"].includes(atForExit) && !isClosed(c.stage);

  const primary = (() => {
    if (c.stage === "Joined") return null;
    if (isParked(c.stage)) return { label: `Resume at ${c.stage_before_exit || "Applied"}`, stage: c.stage_before_exit || "Applied" };
    if (isClosed(c.stage)) return { label: "Reopen…", stage: c.stage_before_exit || "Applied" };
    if (next === "Interview" || c.stage === "Interview") return { label: c.stage === "Interview" ? "Schedule next round" : "Schedule interview", schedule: true };
    if (next) return { label: `Move to ${next}`, stage: next, lock: locks[next] };
    return null;
  })();

  const secondary = c.stage === "Joined" ? [] : [
    c.stage !== "On Hold" ? "On Hold" : null,
    c.stage !== "Waitlisted" ? "Waitlisted" : null,
    !isClosed(c.stage) ? "Rejected" : null,
    !isClosed(c.stage) ? "Withdrawn" : null,
    canDecline ? "Offer Declined" : null,
  ].filter(Boolean);

  const btn = {
    "On Hold": "border-[#b38f2a] bg-[#fdf6e3] hover:brightness-95",
    Waitlisted: "border-[#b38f2a] bg-[#fdf6e3] hover:brightness-95",
    Rejected: "border-[#c0504d] bg-[#fbeaea] hover:brightness-95",
    Withdrawn: "border-[#8f8f8f] bg-white hover:bg-gray-50",
    "Offer Declined": "border-[#c0504d] bg-[#fbeaea] hover:brightness-95",
  };

  const skills = (c.skills || "").split(",").map((s) => s.trim()).filter(Boolean);

  return (
    <div className="fixed inset-0 z-[60] bg-black/30" onMouseDown={onClose}>
      <aside
        role="dialog"
        data-state="open"
        aria-label={c.name}
        onMouseDown={(e) => e.stopPropagation()}
        className="absolute right-0 top-0 h-full w-full max-w-2xl bg-white border-l border-[#6f7f8f] shadow-lg flex flex-col"
      >
        {/* Header */}
        <div className="bg-[#f7f7f7] border-b border-[#b5b5b5] p-3">
          <div className="flex items-start gap-3">
            <Avatar name={c.name} className="w-9 h-9 text-sm" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-[16px] font-semibold text-black">{c.name}</h2>
                <StageBadge stage={c.stage} before={c.stage_before_exit} />
                <MatchScore score={c.match_score} />
              </div>
              <p className="text-sm text-gray-600">{c.job_title}{c.department ? ` · ${c.department}` : ""}</p>
              <p className="text-xs text-gray-400 mt-0.5">
                {[c.email, c.mobile].filter(Boolean).join(" · ") || "No contact details"}
              </p>
            </div>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-lg" aria-label="Close">✕</button>
          </div>

          <div className="mt-4"><Stepper c={c} /></div>
          <div className="mt-3"><StatusBanner c={c} /></div>

          {/* Actions */}
          {c.stage !== "Joined" && !readOnly && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {primary && (
                <button
                  onClick={() => {
                    if (primary.lock) return toast.error(primary.lock);
                    if (primary.schedule) return onSchedule(c);
                    onMove(c, primary.stage);
                  }}
                  className={`h-[30px] px-3 text-[13px] rounded-sm border text-black ${primary.lock ? "bg-[#e3e3e3] border-[#b5b5b5] text-gray-600" : "bg-[#7fc3d4] border-[#4d8ea3] hover:bg-[#6bb3c6]"}`}
                  title={primary.lock || ""}
                >
                  {primary.label}{primary.lock ? " (locked)" : ""}
                </button>
              )}
              {pendingRound && (
                <button onClick={() => onResult({ ...pendingRound, candidate_stage: c.stage })} className="h-[30px] px-3 text-[13px] rounded-sm border border-[#6a9a4b] bg-[#a9d18e] hover:brightness-95">Record result</button>
              )}
              {c.stage === "Interview" && !pendingRound && !locks.Selected && (
                <button onClick={() => onMove(c, "Selected")} className="h-[30px] px-3 text-[13px] rounded-sm border border-[#6a9a4b] bg-[#a9d18e] hover:brightness-95">Mark Selected</button>
              )}
              {secondary.map((s) => (
                <button key={s} onClick={() => onMove(c, s)} className={`h-[30px] px-3 text-[13px] rounded-sm border text-black ${btn[s]}`}>
                  {s === "Rejected" ? "Reject" : s === "Withdrawn" ? "Withdrew" : s === "Waitlisted" ? "Waitlist" : s === "On Hold" ? "Hold" : s}
                </button>
              ))}
              <div className="relative ml-auto">
                <button onClick={() => setMoreOpen((v) => !v)} className="px-2.5 py-1.5 text-sm rounded-sm border border-[#8f8f8f] bg-white text-black hover:bg-gray-50">Move to… ▾</button>
                {moreOpen && (
                  <div className="absolute right-0 mt-1 w-64 bg-white border border-[#8f8f8f] rounded-sm z-10 py-1">
                    {PIPELINE_STAGES.filter((s) => s !== c.stage).map((s) => (
                      <button
                        key={s}
                        disabled={!!locks[s] && !(s === "Interview" && c.stage === "Shortlisted")}
                        onClick={() => { setMoreOpen(false); onMove(c, s); }}
                        className="block w-full text-left text-sm px-3 py-1.5 hover:bg-gray-50 disabled:text-gray-500 disabled:cursor-not-allowed"
                      >
                        {s}{locks[s] ? " (locked)" : ""}
                        {locks[s] && <span className="block text-[11px] text-gray-600">{locks[s]}</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {primary?.lock && <p className="w-full text-[12px] text-[#7a5b00]"><b>Next step:</b> {primary.lock}</p>}
              {c.stage === "Interview" && locks.Selected && <p className="w-full text-[12px] text-[#7a5b00]"><b>To select:</b> {locks.Selected}</p>}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {/* Letters (offer stage) */}
          {!readOnly && ["Selected", "Offer", "Joined"].includes(c.stage) && (
            <section className="border border-[#b5b5b5]">
              <div className="bg-[#e8f0df] px-2 py-1 border-b border-[#b5b5b5] font-bold text-[13px] uppercase tracking-wide">Letters</div>
              <table className="w-full border-collapse text-[13px]">
                <tbody>
                  {[
                    ["offer", "Offer letter", offerLetter, offerOk, "/hr-management/employee/offer-letter"],
                    ["appointment", "Appointment letter", apptLetter, !apptLetter && c.appointment_letter_generated, "/hr-management/employee/appointment-letter"],
                  ].map(([k, label, l, ok, base]) => (
                    <tr key={k}>
                      <td className="border-b border-[#e3e3e3] px-2 py-1 w-[160px]">{label}</td>
                      <td className="border-b border-[#e3e3e3] px-2 py-1">
                        {l ? <>{l.ref_no} · <b>{l.status}</b></> : ok ? "Marked generated (old record)" : "Not made yet"}
                      </td>
                      <td className="border-b border-[#e3e3e3] px-2 py-1 text-right">
                        <a
                          href={l ? `${base}/${l.id}` : `${base}/new?candidate=${c.id}`}
                          className="text-[#1f5f8b] underline"
                        >
                          {l ? "Open" : k === "appointment" && !offerOk ? "" : "Prepare"}
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {c.stage === "Joined" && c.employee_id && (
                <div className="px-2 py-1 text-[12px]">
                  Employee record: <a className="text-[#1f5f8b] underline" href={`/hr-management/employee/${c.employee_id}`}>open</a> ·
                  {" "}<a className="text-[#1f5f8b] underline" href={`/hr-management/employee/onboarding/${c.employee_id}`}>onboarding checklist</a>
                </div>
              )}
            </section>
          )}

          {/* Profile */}
          <section className="bg-white rounded-sm border border-[#b5b5b5] p-3">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[13px] font-bold uppercase tracking-wide text-[#1f4e79]">Profile</h3>
              <div className="flex items-center gap-2">
                {c.resume_url && (
                  <a href={c.resume_url} target="_blank" rel="noreferrer" className="text-xs px-2.5 py-1 rounded-sm border border-[#8f8f8f] bg-white text-black hover:bg-gray-50">View CV</a>
                )}
                <input ref={fileRef} type="file" accept=".pdf,.docx,.txt,.jpg,.jpeg,.png,.webp" className="hidden"
                  onChange={(e) => { uploadCv(e.target.files?.[0]); e.target.value = ""; }} />
                {!readOnly && <button disabled={uploading} onClick={() => fileRef.current?.click()} className="text-xs px-2.5 py-1 rounded-sm border border-[#8f8f8f] bg-white text-black hover:bg-gray-50 disabled:opacity-60">
                  {uploading ? "Reading CV…" : c.resume_url ? "Replace CV" : "Upload CV"}
                </button>}
                {!readOnly && <button data-shortcut="edit" onClick={() => onEdit(c)} className="text-xs px-2.5 py-1 rounded-sm border border-[#8f8f8f] bg-white text-black hover:bg-gray-50">Edit</button>}
              </div>
            </div>
            {c.cv_summary && <p className="text-[13px] text-gray-800 border-l-4 border-[#6d9dc5] bg-[#eef5fb] px-2 py-1 mb-3">{c.cv_summary}</p>}
            {c.match_notes && <p className="text-xs text-gray-500 mb-3"><b>Fit:</b> {c.match_notes}</p>}
            <div className="grid grid-cols-3 gap-3">
              <Field label="Experience" value={c.total_experience} />
              <Field label="Current Company" value={c.current_company} />
              <Field label="Designation" value={c.current_designation} />
              <Field label="Location" value={c.current_location} />
              {!readOnly && <Field label="Current CTC" value={c.current_ctc} />}
              {!readOnly && <Field label="Expected CTC" value={c.expected_ctc} />}
              <Field label="Notice Period" value={c.notice_period} />
              <Field label="Source" value={c.source} />
              <Field label="Applied On" value={fmtDate(c.applied_date)} />
            </div>
            {skills.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {skills.map((s) => <span key={s} className="text-[11px] px-1.5 py-px rounded-sm border border-[#6d9dc5] bg-[#e8f2ff] text-[#144664]">{s}</span>)}
              </div>
            )}
            {c.education && <p className="text-xs text-gray-600 mt-3"><b>Education:</b> {c.education}</p>}
            {c.work_history?.length > 0 && (
              <div className="mt-3">
                <p className="text-[11px] uppercase tracking-wide text-gray-400 mb-1">Work history</p>
                {c.work_history.map((w, i) => (
                  <p key={i} className="text-xs text-gray-700">
                    <b>{w.designation || "—"}</b> · {w.company} <span className="text-gray-400">({w.from || "?"} – {w.to || "?"})</span>
                  </p>
                ))}
              </div>
            )}
            {c.notes && <p className="text-xs text-gray-600 mt-3"><b>Notes:</b> {c.notes}</p>}
            {c.application_no && (
              <p className="text-[13px] mt-3">
                <b>Application ID:</b> {c.application_no}
                {c.track_url && (
                  <>
                    {" · "}<a href={c.track_url} target="_blank" rel="noopener noreferrer" className="text-[#1f5f8b] underline">Applicant&apos;s tracking page</a>
                    {" · "}
                    <button
                      type="button"
                      className="text-[#1f5f8b] underline cursor-pointer"
                      onClick={() => navigator.clipboard.writeText(c.track_url)
                        .then(() => toast.success("Tracking link copied"), () => toast.error("The link could not be copied"))}
                    >
                      Copy link
                    </button>
                  </>
                )}
              </p>
            )}
            {c.assessment_answer && (
              <div className="mt-3 text-[13px] border border-[#b5b5b5] rounded-sm">
                <p className="bg-[#f2f2f2] px-2 py-1 border-b border-[#b5b5b5] font-semibold">Assessment answer</p>
                <p className="px-2 py-1.5 whitespace-pre-line break-words">
                  {c.assessment_answer.split(/(https?:\/\/[^\s<>"]+)/).map((part, i) => (i % 2
                    ? <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="text-[#1f5f8b] underline">{part}</a>
                    : part))}
                </p>
              </div>
            )}
          </section>

          {/* Interviews */}
          <section className="bg-white rounded-sm border border-[#b5b5b5] p-3">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-[13px] font-bold uppercase tracking-wide text-[#1f4e79]">Interviews</h3>
              {!["Offer", "Joined"].includes(c.stage) && !needsReason(c.stage) && (
                <button onClick={() => onSchedule(c)} className="text-xs text-[#1f5f8b] underline">+ Schedule</button>
              )}
            </div>
            {c.interviews?.length ? c.interviews.map((iv) => (
              <div key={iv.id} className="flex items-center gap-3 py-2 border-b border-gray-100 last:border-0 text-sm">
                <div className="w-24 text-xs text-gray-500">{fmtDate(iv.scheduled_date)}<br />{iv.scheduled_time || ""}</div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-800">{iv.round_name || "Interview"} <span className="text-xs text-gray-400">· {iv.mode}</span></p>
                  <p className="text-xs text-gray-500 truncate">{iv.interviewer || "—"}{iv.feedback ? ` · “${iv.feedback}”` : ""}</p>
                </div>
                {iv.score !== null && iv.score !== undefined && <span className="text-xs font-bold text-gray-700">{iv.score}%</span>}
                {iv.decision && <span className="text-xs px-1.5 py-0.5 rounded bg-gray-100 text-gray-700">{iv.decision}</span>}
                <span className={`text-[11px] px-1.5 py-px rounded-sm border ${iv.status === "Completed" ? "border-[#6a9a4b] bg-[#eef6e9]" : iv.status === "Scheduled" ? "border-[#d9a441] bg-[#fdf6e3]" : "border-[#c0504d] bg-[#fbeaea]"}`}>{iv.status}</span>
                {iv.status === "Scheduled" && (
                  <button onClick={() => onResult({ ...iv, candidate_stage: c.stage })} className="text-xs text-[#1f5f8b] underline whitespace-nowrap">Result</button>
                )}
              </div>
            )) : <p className="text-xs text-gray-400 py-2">No interviews yet.</p>}
          </section>

          {/* Timeline */}
          <section className="bg-white rounded-sm border border-[#b5b5b5] p-3">
            <h3 className="text-[13px] font-bold uppercase tracking-wide text-[#1f4e79] mb-3">Stage history</h3>
            <ol className="relative border-l-2 border-gray-200 ml-2 space-y-4">
              {[...(c.history || [])].reverse().map((h) => (
                <li key={h.id} className="ml-4">
                  <span className={`absolute -left-[7px] mt-1 w-3 h-3 rounded-sm border border-white ${isClosed(h.to_stage) ? "bg-[#c0504d]" : isParked(h.to_stage) ? "bg-[#d9a441]" : h.to_stage === "Joined" ? "bg-[#6a9a4b]" : "bg-[#6d9dc5]"}`} />
                  <div className="flex items-center gap-2 flex-wrap text-sm">
                    {h.from_stage ? <><StageBadge stage={h.from_stage} /><span className="text-gray-400">→</span></> : <span className="text-xs text-gray-500">Added at</span>}
                    <StageBadge stage={h.to_stage} />
                  </div>
                  {h.reason && <p className="text-xs text-gray-700 mt-1"><span className="text-gray-500">Reason:</span> {h.reason}</p>}
                  {h.remarks && <p className="text-xs text-gray-600 mt-0.5">{h.remarks}</p>}
                  <p className="text-[11px] text-gray-400 mt-0.5">{fmtDateTime(h.changed_at)}{h.changed_by ? ` · ${h.changed_by}` : ""}</p>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </aside>
    </div>
  );
}
