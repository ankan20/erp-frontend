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

export const STAGE_STYLE = {
  Applied: "bg-slate-100 text-slate-700",
  Screening: "bg-sky-100 text-sky-700",
  Shortlisted: "bg-cyan-100 text-cyan-800",
  Interview: "bg-violet-100 text-violet-700",
  Selected: "bg-indigo-100 text-indigo-700",
  Offer: "bg-amber-100 text-amber-800",
  Joined: "bg-emerald-100 text-emerald-700",
  "On Hold": "bg-orange-100 text-orange-700",
  Waitlisted: "bg-yellow-100 text-yellow-800",
  Rejected: "bg-red-100 text-red-700",
  Withdrawn: "bg-gray-200 text-gray-700",
  "Offer Declined": "bg-rose-100 text-rose-700",
};

export const STAGE_BAR = {
  Applied: "bg-slate-500",
  Screening: "bg-sky-500",
  Shortlisted: "bg-cyan-600",
  Interview: "bg-violet-500",
  Selected: "bg-indigo-500",
  Offer: "bg-amber-500",
  Joined: "bg-emerald-500",
  "On Hold": "bg-orange-400",
  Waitlisted: "bg-yellow-400",
  Rejected: "bg-red-500",
  Withdrawn: "bg-gray-400",
  "Offer Declined": "bg-rose-500",
};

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
  "w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-50";
export const labelCls = "text-xs text-gray-500 mb-1 block";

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
  const pad = size === "lg" ? "text-sm px-3 py-1" : "text-xs px-2 py-0.5";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full font-semibold whitespace-nowrap ${pad} ${STAGE_STYLE[stage] || "bg-gray-100 text-gray-500"}`}>
      {stage}
      {before && needsReason(stage) && <span className="font-normal opacity-75">· at {before}</span>}
    </span>
  );
}

export function MatchScore({ score }) {
  if (score === null || score === undefined) return null;
  const cls = score >= 75 ? "bg-emerald-100 text-emerald-700" : score >= 50 ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-700";
  return (
    <span title="CV fit against the vacancy (read by AI)" className={`text-xs px-1.5 py-0.5 rounded font-semibold ${cls}`}>
      {score}% fit
    </span>
  );
}

export function Avatar({ name, className = "bg-blue-700" }) {
  return (
    <div className={`w-8 h-8 rounded-full text-white flex items-center justify-center text-xs font-bold flex-shrink-0 ${className}`}>
      {(name || "?").trim().charAt(0).toUpperCase()}
    </div>
  );
}

export function Modal({ title, subtitle, onClose, children, footer, width = "max-w-lg" }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        data-state="open"
        aria-label={title}
        className={`bg-white rounded-xl shadow-xl w-full ${width} max-h-[92vh] flex flex-col`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between px-5 pt-5 pb-3 border-b border-gray-100">
          <div>
            <h2 className="text-base font-semibold text-gray-900">{title}</h2>
            {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-lg leading-none" aria-label="Close">✕</button>
        </div>
        <div className="px-5 py-4 overflow-y-auto flex-1">{children}</div>
        {footer && <div className="flex justify-end gap-2 px-5 py-3 border-t border-gray-100">{footer}</div>}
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
