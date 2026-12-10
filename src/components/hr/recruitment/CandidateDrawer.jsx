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
        let dot = "bg-gray-200 text-gray-400";
        if (done) dot = "bg-emerald-500 text-white";
        if (current && !parkedOrClosed && s !== "Joined") dot = "bg-blue-600 text-white ring-4 ring-blue-100";
        if (current && isParked(c.stage)) dot = "bg-orange-400 text-white ring-4 ring-orange-100";
        if (current && isClosed(c.stage)) dot = "bg-red-500 text-white ring-4 ring-red-100";
        return (
          <div key={s} className="flex items-center flex-1 last:flex-none">
            <div className="flex flex-col items-center gap-1 w-14" title={STAGE_HELP[s]}>
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold ${dot}`}>
                {current && isClosed(c.stage) ? "✕" : current && isParked(c.stage) ? "❚❚" : done ? "✓" : i + 1}
              </div>
              <span className={`text-[10px] leading-tight text-center ${current ? "font-semibold text-gray-800" : "text-gray-400"}`}>{s}</span>
            </div>
            {i < PIPELINE_STAGES.length - 1 && <div className={`h-0.5 flex-1 -mt-4 ${i < idx ? "bg-emerald-400" : "bg-gray-200"}`} />}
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
    <div className={`rounded-lg border p-3 text-sm ${closed ? "border-red-200 bg-red-50" : "border-orange-200 bg-orange-50"}`}>
      <p className={`font-semibold ${closed ? "text-red-800" : "text-orange-800"}`}>
        {c.stage}{c.stage_before_exit ? ` at ${c.stage_before_exit} stage` : ""}
      </p>
      <p className="text-gray-700 mt-0.5"><span className="text-gray-500">Reason:</span> {c.status_reason || "—"}</p>
      {c.status_remarks && <p className="text-gray-600 text-xs mt-0.5">“{c.status_remarks}”</p>}
      <p className="text-[11px] text-gray-500 mt-1">
        Since {fmtDateTime(c.stage_changed_at)}
        {c.follow_up_date && <> · <b className="text-orange-700">Follow up {fmtDate(c.follow_up_date)}</b></>}
      </p>
    </div>
  );
}

function Field({ label, value }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-wide text-gray-400">{label}</p>
      <p className="text-sm text-gray-800">{value || "—"}</p>
    </div>
  );
}

export default function CandidateDrawer({ candidateId, onClose, onChanged, onMove, onEdit, onSchedule, onResult }) {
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
  const joinedLocked = c.stage === "Offer" && (!c.offer_letter_generated || !c.appointment_letter_generated);
  const atForExit = needsReason(c.stage) ? c.stage_before_exit : c.stage;
  const canDecline = ["Selected", "Offer"].includes(atForExit) && !isClosed(c.stage);

  const primary = (() => {
    if (c.stage === "Joined") return null;
    if (isParked(c.stage)) return { label: `Resume at ${c.stage_before_exit || "Applied"}`, stage: c.stage_before_exit || "Applied" };
    if (isClosed(c.stage)) return { label: "Reopen…", stage: c.stage_before_exit || "Applied" };
    if (next === "Interview" || c.stage === "Interview") return { label: c.stage === "Interview" ? "Schedule next round" : "Schedule interview", schedule: true };
    if (next) return { label: `Move to ${next}`, stage: next, locked: next === "Joined" && joinedLocked };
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
    "On Hold": "border-orange-300 text-orange-700 hover:bg-orange-50",
    Waitlisted: "border-yellow-300 text-yellow-800 hover:bg-yellow-50",
    Rejected: "border-red-300 text-red-700 hover:bg-red-50",
    Withdrawn: "border-gray-300 text-gray-600 hover:bg-gray-50",
    "Offer Declined": "border-rose-300 text-rose-700 hover:bg-rose-50",
  };

  const skills = (c.skills || "").split(",").map((s) => s.trim()).filter(Boolean);

  return (
    <div className="fixed inset-0 z-[60] bg-black/30" onMouseDown={onClose}>
      <aside
        role="dialog"
        data-state="open"
        aria-label={c.name}
        onMouseDown={(e) => e.stopPropagation()}
        className="absolute right-0 top-0 h-full w-full max-w-2xl bg-gray-50 shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="bg-white border-b border-gray-200 p-5">
          <div className="flex items-start gap-3">
            <Avatar name={c.name} className="w-11 h-11 text-base bg-blue-700" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-gray-900">{c.name}</h2>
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
          {c.stage !== "Joined" && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {primary && (
                <button
                  onClick={() => {
                    if (primary.locked) return toast.error("Generate the Offer Letter and Appointment Letter first");
                    if (primary.schedule) return onSchedule(c);
                    onMove(c, primary.stage);
                  }}
                  className={`px-3 py-1.5 text-sm rounded-lg font-medium text-white ${primary.locked ? "bg-gray-400" : "bg-blue-700 hover:bg-blue-800"}`}
                  title={primary.locked ? "Generate both letters first" : ""}
                >
                  {primary.locked ? "🔒 " : ""}{primary.label}
                </button>
              )}
              {c.stage === "Interview" && (
                <button onClick={() => onMove(c, "Selected")} className="px-3 py-1.5 text-sm rounded-lg border border-indigo-300 text-indigo-700 hover:bg-indigo-50">Mark Selected</button>
              )}
              {secondary.map((s) => (
                <button key={s} onClick={() => onMove(c, s)} className={`px-3 py-1.5 text-sm rounded-lg border ${btn[s]}`}>
                  {s === "Rejected" ? "Reject" : s === "Withdrawn" ? "Withdrew" : s === "Waitlisted" ? "Waitlist" : s === "On Hold" ? "Hold" : s}
                </button>
              ))}
              <div className="relative ml-auto">
                <button onClick={() => setMoreOpen((v) => !v)} className="px-2.5 py-1.5 text-sm rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50">Move to… ▾</button>
                {moreOpen && (
                  <div className="absolute right-0 mt-1 w-44 bg-white border border-gray-200 rounded-lg shadow-lg z-10 py-1">
                    {PIPELINE_STAGES.filter((s) => s !== c.stage).map((s) => (
                      <button key={s} onClick={() => { setMoreOpen(false); onMove(c, s); }} className="block w-full text-left text-sm px-3 py-1.5 hover:bg-gray-50">
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Letters (offer stage) */}
          {["Selected", "Offer", "Joined"].includes(c.stage) && (
            <div className="grid grid-cols-2 gap-3">
              {[["Offer Letter", c.offer_letter_generated], ["Appointment Letter", c.appointment_letter_generated]].map(([l, ok]) => (
                <div key={l} className={`rounded-lg p-3 border text-xs ${ok ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-orange-200 bg-orange-50 text-orange-700"}`}>
                  <p className="font-semibold">{ok ? "✅" : "🔒"} {l}</p>
                  <p>{ok ? "Generated" : "Not generated yet"}</p>
                </div>
              ))}
            </div>
          )}

          {/* Profile */}
          <section className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-gray-700">Profile</h3>
              <div className="flex items-center gap-2">
                {c.resume_url && (
                  <a href={c.resume_url} target="_blank" rel="noreferrer" className="text-xs px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 hover:bg-blue-100">📄 View CV</a>
                )}
                <input ref={fileRef} type="file" accept=".pdf,.docx,.txt,.jpg,.jpeg,.png,.webp" className="hidden"
                  onChange={(e) => { uploadCv(e.target.files?.[0]); e.target.value = ""; }} />
                <button disabled={uploading} onClick={() => fileRef.current?.click()} className="text-xs px-2.5 py-1 rounded-md border border-gray-300 text-gray-600 hover:bg-gray-50 disabled:opacity-60">
                  {uploading ? "Reading CV…" : c.resume_url ? "Replace CV" : "Upload CV"}
                </button>
                <button onClick={() => onEdit(c)} className="text-xs px-2.5 py-1 rounded-md border border-gray-300 text-gray-600 hover:bg-gray-50">Edit</button>
              </div>
            </div>
            {c.cv_summary && <p className="text-sm text-gray-700 bg-blue-50/50 rounded-md p-2 mb-3">{c.cv_summary}</p>}
            {c.match_notes && <p className="text-xs text-gray-500 mb-3"><b>Fit:</b> {c.match_notes}</p>}
            <div className="grid grid-cols-3 gap-3">
              <Field label="Experience" value={c.total_experience} />
              <Field label="Current Company" value={c.current_company} />
              <Field label="Designation" value={c.current_designation} />
              <Field label="Location" value={c.current_location} />
              <Field label="Current CTC" value={c.current_ctc} />
              <Field label="Expected CTC" value={c.expected_ctc} />
              <Field label="Notice Period" value={c.notice_period} />
              <Field label="Source" value={c.source} />
              <Field label="Applied On" value={fmtDate(c.applied_date)} />
            </div>
            {skills.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {skills.map((s) => <span key={s} className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">{s}</span>)}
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
          </section>

          {/* Interviews */}
          <section className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-semibold text-gray-700">Interviews</h3>
              {!["Offer", "Joined"].includes(c.stage) && !needsReason(c.stage) && (
                <button onClick={() => onSchedule(c)} className="text-xs text-blue-600 hover:underline">+ Schedule</button>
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
                <span className={`text-xs px-2 py-0.5 rounded-full ${iv.status === "Completed" ? "bg-emerald-100 text-emerald-700" : iv.status === "Scheduled" ? "bg-yellow-100 text-yellow-800" : "bg-red-100 text-red-600"}`}>{iv.status}</span>
                {iv.status === "Scheduled" && (
                  <button onClick={() => onResult({ ...iv, candidate_stage: c.stage })} className="text-xs text-blue-600 hover:underline whitespace-nowrap">Result</button>
                )}
              </div>
            )) : <p className="text-xs text-gray-400 py-2">No interviews yet.</p>}
          </section>

          {/* Timeline */}
          <section className="bg-white rounded-xl border border-gray-200 p-4">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">Stage history</h3>
            <ol className="relative border-l-2 border-gray-200 ml-2 space-y-4">
              {[...(c.history || [])].reverse().map((h) => (
                <li key={h.id} className="ml-4">
                  <span className={`absolute -left-[7px] mt-1 w-3 h-3 rounded-full ${isClosed(h.to_stage) ? "bg-red-500" : isParked(h.to_stage) ? "bg-orange-400" : h.to_stage === "Joined" ? "bg-emerald-500" : "bg-blue-500"}`} />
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
