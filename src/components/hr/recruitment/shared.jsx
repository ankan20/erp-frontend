"use client";

import { toast } from "sonner";
import { apiRequest } from "@/lib/apiClient";

/* Candidate flow (mirrors app/models/recruitment.py) — the /meta API is the source of truth for reasons. */
export const PIPELINE_STAGES = ["Applied", "Screening", "Shortlisted", "Interview", "Selected", "Offer", "Joined"];
export const PARKED_STAGES = ["On Hold", "Waitlisted"];
export const CLOSED_STAGES = ["Rejected", "Withdrawn", "Offer Declined"];
export const ALL_STAGES = [...PIPELINE_STAGES, ...PARKED_STAGES, ...CLOSED_STAGES];

export const STAGE_HELP = {
  Applied: "CV received, not yet looked at",
  Screening: "HR is checking the CV / phone screen",
  Shortlisted: "Cleared screening, to be called for interview",
  Interview: "Interview rounds in progress",
  Selected: "Cleared interviews, offer to be made",
  Offer: "Offer made, waiting to join",
  Joined: "Joined — onboarding started",
  "On Hold": "Paused — resume later",
  Waitlisted: "Good candidate kept as backup",
  Rejected: "Not suitable",
  Withdrawn: "Candidate dropped out",
  "Offer Declined": "Candidate refused the offer / did not join",
};

// Same muted chips as the rest of the ERP: blue for the pipeline, amber when parked,
// red when closed, green when joined.
const PIPE = "bg-[#e8f2ff] text-[#144664] border-[#6d9dc5]";
export const STAGE_STYLE = {
  Applied: PIPE,
  Screening: PIPE,
  Shortlisted: PIPE,
  Interview: PIPE,
  Selected: PIPE,
  Offer: "bg-[#fdf6e3] text-[#7a5b00] border-[#d9a441]",
  Joined: "bg-[#eef6e9] text-[#2f6b1f] border-[#6a9a4b]",
  "On Hold": "bg-[#fdf6e3] text-[#7a5b00] border-[#d9a441]",
  Waitlisted: "bg-[#fdf6e3] text-[#7a5b00] border-[#d9a441]",
  Rejected: "bg-[#fbeaea] text-[#9c2b27] border-[#c0504d]",
  Withdrawn: "bg-[#f2f2f2] text-[#555] border-[#b5b5b5]",
  "Offer Declined": "bg-[#fbeaea] text-[#9c2b27] border-[#c0504d]",
};

export const STAGE_BAR = Object.fromEntries(
  ["Applied", "Screening", "Shortlisted", "Interview", "Selected", "Offer", "Joined", "On Hold", "Waitlisted", "Rejected", "Withdrawn", "Offer Declined"]
    .map((s) => [s, s === "Joined" ? "bg-[#a9d18e]" : ["Rejected", "Offer Declined"].includes(s) ? "bg-[#f2b8b5]" : ["On Hold", "Waitlisted"].includes(s) ? "bg-[#f4d47c]" : "bg-[#7fc3d4]"]),
);

export const isParked = (s) => PARKED_STAGES.includes(s);
export const isClosed = (s) => CLOSED_STAGES.includes(s);
export const needsReason = (s) => isParked(s) || isClosed(s);

/** The next forward stage in the pipeline, or null. */
export function nextStage(stage) {
  const i = PIPELINE_STAGES.indexOf(stage);
  if (i < 0 || i >= PIPELINE_STAGES.length - 1) return null;
  return PIPELINE_STAGES[i + 1];
}

export const inputCls =
  "w-full min-h-[30px] border border-[#8f8f8f] rounded-sm px-2 py-1 text-sm bg-white outline-none focus:border-[#3b6ea5] disabled:bg-[#edf8ed] disabled:border-[#7fa37f]";
export const labelCls = "text-[12px] font-semibold text-gray-700 mb-0.5 block";

/** apiRequest that toasts the server's message on failure and returns null. */
export async function call(opts, { quiet = false } = {}) {
  try {
    return await apiRequest(opts);
  } catch (e) {
    if (!quiet) toast.error(e?.message || "Something went wrong");
    return null;
  }
}

export function StageBadge({ stage, before, size = "sm" }) {
  const pad = size === "lg" ? "text-[13px] px-2.5 py-0.5" : "text-[11px] px-1.5 py-px";
  return (
    <span className={`inline-flex items-center gap-1 rounded-sm border font-medium whitespace-nowrap ${pad} ${STAGE_STYLE[stage] || "bg-[#f2f2f2] text-gray-600 border-[#b5b5b5]"}`}>
      {stage}
      {before && needsReason(stage) && <span className="font-normal opacity-75">· at {before}</span>}
    </span>
  );
}

export function MatchScore({ score }) {
  if (score === null || score === undefined) return null;
  const cls = score >= 75 ? "text-[#2f6b1f]" : score >= 50 ? "text-[#7a5b00]" : "text-[#9c2b27]";
  return (
    <span title="CV fit against the vacancy" className={`text-[11px] font-semibold whitespace-nowrap ${cls}`}>
      {score}% fit
    </span>
  );
}

export function Avatar({ name, className = "" }) {
  return (
    <div className={`w-7 h-7 rounded-sm border border-[#6d9dc5] bg-[#d6e6f2] text-[#144664] flex items-center justify-center text-xs font-bold flex-shrink-0 ${className}`}>
      {(name || "?").trim().charAt(0).toUpperCase()}
    </div>
  );
}

export function Modal({ title, subtitle, onClose, children, footer, width = "max-w-lg", keepOpen = false }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/30 p-4" onMouseDown={keepOpen ? undefined : onClose}>
      <div
        role="dialog"
        data-state="open"
        aria-label={title}
        className={`bg-white border border-[#6f7f8f] rounded-sm shadow-lg w-full ${width} max-h-[92vh] flex flex-col`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between px-3 py-1.5 bg-[#d6e6f2] border-b border-[#6f7f8f]">
          <div>
            <h2 className="text-[14px] font-semibold text-black">{title}</h2>
            {subtitle && <p className="text-[12px] text-gray-700">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="p-0.5 hover:bg-white/60 rounded-sm text-[14px] leading-none" aria-label="Close">✕</button>
        </div>
        <div className="px-3 py-3 overflow-y-auto flex-1">{children}</div>
        {footer && <div className="flex justify-end gap-2 px-3 py-2 border-t border-[#b5b5b5] bg-[#f7f7f7]">{footer}</div>}
      </div>
    </div>
  );
}

export function fmtDate(d) {
  if (!d) return "—";
  const t = Date.parse(d.length === 10 ? `${d}T00:00:00` : d);
  if (isNaN(t)) return d;
  return new Date(t).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function fmtDateTime(iso) {
  if (!iso) return "—";
  const t = Date.parse(iso);
  if (isNaN(t)) return iso;
  return new Date(t).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function daysSince(iso) {
  const t = Date.parse(iso || "");
  if (isNaN(t)) return null;
  return Math.max(0, Math.floor((Date.now() - t) / 86400000));
}
