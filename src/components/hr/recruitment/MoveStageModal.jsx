"use client";

import { useState } from "react";
import { toast } from "sonner";
import { API_ENDPOINTS } from "@/config/api.config";
import {
  Modal, StageBadge, call, inputCls, labelCls, isParked, isClosed, needsReason,
  PIPELINE_STAGES, STAGE_HELP,
} from "./shared";

/**
 * Move a candidate to `toStage`. Parking (On Hold / Waitlisted) and closing
 * (Rejected / Withdrawn / Offer Declined) ask for a reason; going back in the
 * pipeline or reopening a closed candidate asks for remarks — same rules as the API.
 */
export default function MoveStageModal({ candidate, toStage, reasons, modes, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const [mode, setMode] = useState(candidate.interview_mode || "");
  const [remarks, setRemarks] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [saving, setSaving] = useState(false);

  const cur = candidate.stage;
  const list = reasons?.[toStage] || [];
  const goingBack =
    PIPELINE_STAGES.includes(cur) && PIPELINE_STAGES.includes(toStage) &&
    PIPELINE_STAGES.indexOf(toStage) < PIPELINE_STAGES.indexOf(cur);
  const reopening = isClosed(cur) && !needsReason(toStage);
  const remarksRequired = goingBack || reopening || reason === "Other";
  const danger = isClosed(toStage);
  // clearing screening = decide how they will be interviewed
  const askMode = toStage === "Shortlisted";
  const modeList = modes?.length ? modes : ["Phone", "Video Call", "In-Person"];

  const save = async () => {
    if (needsReason(toStage) && !reason) return toast.error(`Select the reason for ${toStage}`);
    if (askMode && !mode) return toast.error("Select the interview mode");
    if (remarksRequired && !remarks.trim()) return toast.error("Remarks are required");
    setSaving(true);
    const r = await call({
      url: `${API_ENDPOINTS.HR.RECRUITMENT.CANDIDATES_UPDATE}${candidate.id}/move`,
      method: "POST",
      data: { stage: toStage, reason: reason || undefined, remarks, follow_up_date: followUp || undefined, interview_mode: askMode ? mode : undefined },
    });
    setSaving(false);
    if (r?.data) {
      toast.success(`${candidate.name} → ${toStage}${toStage === "Joined" ? " · onboarding started" : ""}`);
      onDone?.(r.data);
    }
  };

  return (
    <Modal
      title={`Move to ${toStage}`}
      subtitle={STAGE_HELP[toStage]}
      onClose={onClose}
      width="max-w-md"
      footer={
        <>
          <button onClick={onClose} className="px-4 py-2 text-sm rounded-sm border border-[#8f8f8f] bg-white text-black hover:bg-gray-50">Cancel</button>
          <button
            data-shortcut="submit"
            disabled={saving}
            onClick={save}
            className={`px-4 py-2 text-sm rounded-sm border text-black disabled:opacity-60 ${danger ? "bg-[#f2b8b5] border-[#c0504d] hover:brightness-95" : "bg-[#7fc3d4] border-[#4d8ea3] hover:bg-[#6bb3c6]"}`}
          >
            {saving ? "Saving…" : `Move to ${toStage}`}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-sm">
          <span className="font-semibold text-gray-800">{candidate.name}</span>
          <StageBadge stage={cur} before={candidate.stage_before_exit} />
          <span className="text-gray-400">→</span>
          <StageBadge stage={toStage} />
        </div>

        {needsReason(toStage) && (
          <div>
            <label className={labelCls}>Reason *</label>
            <div className="grid grid-cols-1 gap-1.5">
              {list.map((r) => (
                <label key={r} className={`flex items-center gap-2 text-sm px-3 py-2 rounded-sm border cursor-pointer ${reason === r ? "border-[#4d8ea3] bg-[#eef5fb]" : "border-[#c8c8c8] hover:bg-[#f7f7f7]"}`}>
                  <input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} />
                  {r}
                </label>
              ))}
            </div>
          </div>
        )}

        {askMode && (
          <div>
            <label className={labelCls}>Interview mode *</label>
            <div className="flex gap-2">
              {modeList.map((m) => (
                <label key={m} className={`flex-1 flex items-center gap-2 text-sm px-3 py-2 rounded-sm border cursor-pointer ${mode === m ? "border-[#4d8ea3] bg-[#eef5fb]" : "border-[#c8c8c8] hover:bg-[#f7f7f7]"}`}>
                  <input type="radio" name="iv-mode" checked={mode === m} onChange={() => setMode(m)} />
                  {m}
                </label>
              ))}
            </div>
            <p className="text-[11px] text-gray-600 mt-1">Used as the default when the interview is scheduled.</p>
          </div>
        )}

        {isParked(toStage) && (
          <div>
            <label className={labelCls}>Follow up on</label>
            <input type="date" value={followUp} onChange={(e) => setFollowUp(e.target.value)} className={inputCls} />
            <p className="text-[11px] text-gray-400 mt-1">Shows in “Follow-ups due” on the Overview from 7 days before.</p>
          </div>
        )}

        <div>
          <label className={labelCls}>
            Remarks {remarksRequired ? "*" : "(optional)"}
            {goingBack && <span className="text-orange-600"> — moving back from {cur}</span>}
            {reopening && <span className="text-orange-600"> — reopening a {cur.toLowerCase()} candidate</span>}
          </label>
          <textarea rows={3} value={remarks} onChange={(e) => setRemarks(e.target.value)} className={`${inputCls} resize-none`} placeholder={askMode ? "Screening notes: why shortlisted, anything to check in the interview" : "What happened / what was discussed"} />
        </div>

        {toStage === "Joined" && (
          <p className="text-xs border-l-4 border-[#6a9a4b] bg-[#eef6e9] px-2 py-1">
            An employee record and the onboarding checklist will be created automatically.
          </p>
        )}
        {isClosed(toStage) && (
          <p className="text-xs bg-red-50 text-red-700 rounded-sm p-2">Scheduled interviews of this candidate will be cancelled.</p>
        )}
      </div>
    </Modal>
  );
}
