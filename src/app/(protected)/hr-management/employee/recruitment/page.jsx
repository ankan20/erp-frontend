"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import { API_ENDPOINTS } from "@/config/api.config";
import { toast } from "sonner";
import { createdOnText } from "@/lib/createdOn";
import {
  PIPELINE_STAGES, PARKED_STAGES, CLOSED_STAGES, STAGE_BAR, STAGE_HELP,
  StageBadge, MatchScore, Avatar, Modal, call, inputCls, labelCls,
  isClosed, needsReason, fmtDate, daysSince,
} from "@/components/hr/recruitment/shared";
import CandidateFormModal from "@/components/hr/recruitment/CandidateFormModal";
import CandidateDrawer from "@/components/hr/recruitment/CandidateDrawer";
import MoveStageModal from "@/components/hr/recruitment/MoveStageModal";
import { ScheduleInterviewModal, InterviewResultModal } from "@/components/hr/recruitment/InterviewModals";

const EMPTY_JOB = {
  title: "", department: "", location: "", openings_count: 1,
  experience_required: "", job_type: "Full-time", status: "Open",
  salary_band: "", deadline: "", description: "",
};

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "vacancies", label: "Vacancies" },
  { key: "candidates", label: "Candidates" },
  { key: "interviews", label: "Interviews" },
];

const BOARD_STAGES = PIPELINE_STAGES; // Applied … Joined
const VIEWS = [
  { key: "active", label: "In Pipeline", match: (c) => PIPELINE_STAGES.includes(c.stage) && c.stage !== "Joined" },
  { key: "On Hold", label: "On Hold", match: (c) => c.stage === "On Hold" },
  { key: "Waitlisted", label: "Waitlisted", match: (c) => c.stage === "Waitlisted" },
  { key: "Rejected", label: "Rejected", match: (c) => c.stage === "Rejected" },
  { key: "Withdrawn", label: "Withdrawn", match: (c) => c.stage === "Withdrawn" },
  { key: "Offer Declined", label: "Offer Declined", match: (c) => c.stage === "Offer Declined" },
  { key: "Joined", label: "Joined", match: (c) => c.stage === "Joined" },
  { key: "all", label: "All", match: () => true },
];

const notify = (id) => window.dispatchEvent(new CustomEvent("recruitment:candidate-changed", { detail: id }));

/* ═══════════════════════════════════════════════════════════ */
export default function RecruitmentPage() {
  const [tab, setTab] = useState("overview");
  const [jobs, setJobs] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [interviews, setInterviews] = useState([]);
  const [stats, setStats] = useState({});
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);

  /* filters */
  const [jobSearch, setJobSearch] = useState("");
  const [jobStatus, setJobStatus] = useState("");
  const [candSearch, setCandSearch] = useState("");
  const [jobFilter, setJobFilter] = useState("");
  const [view, setView] = useState("active");
  const [layout, setLayout] = useState("board");
  const [ivFilter, setIvFilter] = useState("Scheduled");

  /* modals */
  const [jobModal, setJobModal] = useState(null); // {form, id?}
  const [candModal, setCandModal] = useState(null); // {candidate?, jobId?}
  const [drawerId, setDrawerId] = useState(null);
  const [move, setMove] = useState(null); // {candidate, stage}
  const [schedule, setSchedule] = useState(null); // {candidate?, interview?}
  const [result, setResult] = useState(null); // interview

  const fetchAll = useCallback(async () => {
    const [jr, cr, sr, ivr] = await Promise.all([
      call({ url: API_ENDPOINTS.HR.RECRUITMENT.JOBS_LIST, method: "GET" }),
      call({ url: API_ENDPOINTS.HR.RECRUITMENT.CANDIDATES_LIST, method: "GET" }),
      call({ url: API_ENDPOINTS.HR.RECRUITMENT.PIPELINE_STATS, method: "GET", params: jobFilter ? { jobId: jobFilter } : undefined }),
      call({ url: API_ENDPOINTS.HR.RECRUITMENT.INTERVIEWS_LIST, method: "GET" }),
    ]);
    if (jr?.data) setJobs(jr.data);
    if (cr?.data) setCandidates(cr.data);
    if (sr?.data) setStats(sr.data);
    if (ivr?.data) setInterviews(ivr.data);
    setLoading(false);
  }, [jobFilter]);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount / when filters change
  useEffect(() => { fetchAll(); }, [fetchAll]);
  useEffect(() => {
    call({ url: API_ENDPOINTS.HR.RECRUITMENT.META, method: "GET" }, { quiet: true }).then((r) => r?.data && setMeta(r.data));
  }, []);

  const refresh = (candId) => { fetchAll(); notify(candId); };

  /* ── derived ── */
  const visibleJobs = useMemo(() => jobs.filter((j) =>
    (!jobStatus || j.status === jobStatus) &&
    (!jobSearch || `${j.title} ${j.department || ""}`.toLowerCase().includes(jobSearch.toLowerCase()))
  ), [jobs, jobStatus, jobSearch]);

  const scoped = useMemo(() => {
    const q = candSearch.trim().toLowerCase();
    return candidates.filter((c) =>
      (!jobFilter || String(c.job_opening_id) === String(jobFilter)) &&
      (!q || [c.name, c.email, c.mobile, c.skills, c.current_company, c.status_reason].filter(Boolean).join(" ").toLowerCase().includes(q))
    );
  }, [candidates, jobFilter, candSearch]);

  const viewDef = VIEWS.find((v) => v.key === view) || VIEWS[0];
  const listed = scoped.filter(viewDef.match);
  const pipeline = stats.pipeline || {};
  const pendingFeedback = interviews.filter((i) => i.status === "Scheduled" && i.scheduled_date && i.scheduled_date < new Date().toISOString().slice(0, 10));

  /* ── vacancy actions ── */
  const saveJob = async () => {
    const { form, id } = jobModal;
    if (!form.title?.trim()) return toast.error("Job title is required");
    const r = await call(id
      ? { url: `${API_ENDPOINTS.HR.RECRUITMENT.JOBS_UPDATE}${id}`, method: "PUT", data: form }
      : { url: API_ENDPOINTS.HR.RECRUITMENT.JOBS_CREATE, method: "POST", data: form });
    if (r?.data) { toast.success(id ? "Vacancy updated" : "Vacancy posted"); setJobModal(null); fetchAll(); }
  };
  const setJobState = async (jobId, status) => {
    const r = await call({ url: `${API_ENDPOINTS.HR.RECRUITMENT.JOBS_UPDATE}${jobId}`, method: "PUT", data: { status } });
    if (r?.data) { toast.success(`Vacancy ${status === "Open" ? "reopened" : status.toLowerCase()}`); fetchAll(); }
  };

  const openCandidates = (jobId, v = "active") => { setJobFilter(jobId ? String(jobId) : ""); setView(v); setTab("candidates"); };

  const askMove = (candidate, stage) => {
    if (stage === "Interview" && !needsReason(candidate.stage)) return setSchedule({ candidate });
    setMove({ candidate, stage });
  };

  return (
    <HeaderWrapper>
      <PageHeader />
      <div className="p-4 space-y-4">
        {/* Tab nav */}
        <div className="flex items-center gap-0 border-b border-gray-200 bg-white -mx-4 px-4">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                tab === t.key ? "border-blue-700 text-blue-700 font-semibold" : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              {t.label}
              {t.key === "vacancies" && <span className="ml-1.5 text-xs bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full">{jobs.filter((j) => j.status === "Open").length}</span>}
              {t.key === "candidates" && <span className="ml-1.5 text-xs bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full">{stats.active ?? 0}</span>}
              {t.key === "interviews" && <span className="ml-1.5 text-xs bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded-full">{interviews.filter((i) => i.status === "Scheduled").length}</span>}
            </button>
          ))}
          <div className="ml-auto flex items-center gap-2 py-2">
            <select value={jobFilter} onChange={(e) => setJobFilter(e.target.value)} className="border border-gray-300 rounded-md px-2 py-1.5 text-xs" title="Show one vacancy only">
              <option value="">All vacancies</option>
              {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}{j.status !== "Open" ? ` (${j.status})` : ""}</option>)}
            </select>
            <button onClick={() => setCandModal({ jobId: jobFilter || undefined })} className="px-3 py-1.5 text-xs rounded-lg bg-blue-700 text-white hover:bg-blue-800 font-medium">
              + Add Candidate (from CV)
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20 text-gray-500">Loading...</div>
        ) : (
          <>
            {/* ══ OVERVIEW ══ */}
            {tab === "overview" && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                  {[
                    { label: "Open Seats", value: stats.open_seats ?? 0, color: "text-blue-700", sub: `${stats.open_positions ?? 0} open vacancies`, go: () => setTab("vacancies") },
                    { label: "In Pipeline", value: stats.active ?? 0, color: "text-violet-700", sub: `${pipeline.Interview ?? 0} in interview · ${pipeline.Offer ?? 0} offered`, go: () => openCandidates(jobFilter, "active") },
                    { label: "On Hold / Waitlist", value: stats.parked ?? 0, color: "text-orange-600", sub: `${(stats.follow_ups || []).length} follow-up(s) due`, go: () => openCandidates(jobFilter, "On Hold") },
                    { label: "Joined", value: pipeline.Joined ?? 0, color: "text-emerald-600", sub: `${pipeline["Offer Declined"] ?? 0} declined offer`, go: () => openCandidates(jobFilter, "Joined") },
                    { label: "Rejected / Dropped", value: stats.closed ?? 0, color: "text-red-600", sub: `${pipeline.Rejected ?? 0} rejected · ${pipeline.Withdrawn ?? 0} withdrew`, go: () => openCandidates(jobFilter, "Rejected") },
                  ].map((k) => (
                    <button key={k.label} onClick={k.go} className="text-left bg-white rounded-xl border border-gray-200 p-4 hover:border-blue-300">
                      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">{k.label}</p>
                      <p className={`text-3xl font-bold mt-1 ${k.color}`}>{k.value}</p>
                      <p className="text-xs text-gray-400 mt-1">{k.sub}</p>
                    </button>
                  ))}
                </div>

                {pendingFeedback.length > 0 && (
                  <button onClick={() => { setIvFilter("pending"); setTab("interviews"); }} className="w-full text-left text-sm rounded-lg border border-amber-200 bg-amber-50 text-amber-800 px-4 py-2.5">
                    ⏰ {pendingFeedback.length} interview{pendingFeedback.length === 1 ? "" : "s"} done but result not recorded — candidates are stuck at Interview. Record results →
                  </button>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Funnel: how many reached each stage */}
                  <div className="bg-white rounded-xl border border-gray-200 p-5">
                    <div className="flex items-baseline justify-between mb-1">
                      <h3 className="text-sm font-semibold text-gray-700">Hiring Funnel</h3>
                      <span className="text-[11px] text-gray-400">bar = reached the stage · number = there now</span>
                    </div>
                    <div className="space-y-2.5 mt-3">
                      {PIPELINE_STAGES.map((s) => {
                        const reached = stats.reached?.[s] || 0;
                        const top = stats.reached?.Applied || 0;
                        const pct = top ? (reached / top) * 100 : 0;
                        return (
                          <button key={s} onClick={() => { setView(s === "Joined" ? "Joined" : "active"); setTab("candidates"); }} className="w-full flex items-center gap-3 group" title={STAGE_HELP[s]}>
                            <span className="text-xs text-gray-500 w-20 text-left flex-shrink-0 group-hover:text-blue-700">{s}</span>
                            <div className="flex-1 h-6 bg-gray-100 rounded overflow-hidden">
                              {reached > 0 && (
                                <div className={`h-full rounded ${STAGE_BAR[s]} flex items-center px-2 text-[11px] font-semibold text-white`} style={{ width: `${Math.max(pct, 4)}%` }}>
                                  {pct >= 12 ? `${reached}` : ""}
                                </div>
                              )}
                            </div>
                            <span className="text-[11px] text-gray-400 w-10 text-right">{top ? `${Math.round(pct)}%` : "—"}</span>
                            <span className="text-xs font-bold text-gray-700 w-6 text-right">{pipeline[s] ?? 0}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Drop-off: where & why */}
                  <div className="bg-white rounded-xl border border-gray-200 p-5">
                    <h3 className="text-sm font-semibold text-gray-700 mb-3">Why candidates leave the pipeline</h3>
                    {(stats.reasons || []).length === 0 ? (
                      <p className="text-xs text-gray-400 py-6 text-center">Nobody is on hold, waitlisted or rejected yet.</p>
                    ) : (
                      <>
                        <div className="flex flex-wrap gap-2 mb-3">
                          {[...PARKED_STAGES, ...CLOSED_STAGES].filter((s) => pipeline[s]).map((s) => {
                            const at = (stats.exit_at || []).filter((e) => e.stage === s).sort((a, b) => b.count - a.count);
                            return (
                              <div key={s} className="text-xs rounded-lg border border-gray-200 px-2.5 py-1.5">
                                <StageBadge stage={s} /> <b className="ml-1">{pipeline[s]}</b>
                                <span className="text-gray-400 ml-1">— at {at.map((e) => `${e.at_stage} ${e.count}`).join(", ")}</span>
                              </div>
                            );
                          })}
                        </div>
                        <table className="w-full text-xs">
                          <tbody className="divide-y divide-gray-100">
                            {(stats.reasons || []).slice(0, 8).map((r) => (
                              <tr key={`${r.stage}-${r.reason}`} className="hover:bg-gray-50 cursor-pointer" onClick={() => { setCandSearch(r.reason === "—" ? "" : r.reason); openCandidates(jobFilter, r.stage); }}>
                                <td className="py-1.5 pr-2"><StageBadge stage={r.stage} /></td>
                                <td className="py-1.5 text-gray-700">{r.reason}</td>
                                <td className="py-1.5 text-right font-bold text-gray-700">{r.count}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </>
                    )}
                  </div>

                  {/* Upcoming interviews */}
                  <div className="bg-white rounded-xl border border-gray-200 p-4">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-semibold text-gray-700">Interviews — next 7 days</h3>
                      <button onClick={() => { setIvFilter("Scheduled"); setTab("interviews"); }} className="text-xs text-blue-600 hover:underline">View all →</button>
                    </div>
                    {(stats.upcoming_interviews || []).length === 0 ? (
                      <p className="text-xs text-gray-400 py-4 text-center">No interviews scheduled</p>
                    ) : stats.upcoming_interviews.map((iv) => (
                      <button key={iv.id} onClick={() => setDrawerId(iv.candidate_id)} className="w-full text-left flex items-center gap-3 py-2 border-b border-gray-100 last:border-0">
                        <div className="w-16 text-[11px] text-gray-500">{fmtDate(iv.scheduled_date)}<br />{iv.scheduled_time || ""}</div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-gray-800 truncate">{iv.candidate_name}</p>
                          <p className="text-xs text-gray-400 truncate">{iv.round_name || "Interview"} · {iv.job_title}</p>
                        </div>
                        <span className="text-xs text-gray-500">{iv.mode}</span>
                      </button>
                    ))}
                  </div>

                  {/* Follow-ups */}
                  <div className="bg-white rounded-xl border border-gray-200 p-4">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-semibold text-gray-700">Follow-ups due (on hold / waitlisted)</h3>
                      <button onClick={() => openCandidates(jobFilter, "On Hold")} className="text-xs text-blue-600 hover:underline">View all →</button>
                    </div>
                    {(stats.follow_ups || []).length === 0 ? (
                      <p className="text-xs text-gray-400 py-4 text-center">No follow-ups in the next 7 days</p>
                    ) : stats.follow_ups.map((c) => (
                      <button key={c.id} onClick={() => setDrawerId(c.id)} className="w-full text-left flex items-center gap-3 py-2 border-b border-gray-100 last:border-0">
                        <Avatar name={c.name} className="bg-orange-500" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-gray-800 truncate">{c.name} <span className="font-normal text-gray-400">· {c.job_title}</span></p>
                          <p className="text-xs text-gray-500 truncate">{c.status_reason}</p>
                        </div>
                        <StageBadge stage={c.stage} before={c.stage_before_exit} />
                        <span className={`text-xs font-semibold ${c.follow_up_date <= new Date().toISOString().slice(0, 10) ? "text-red-600" : "text-orange-600"}`}>{fmtDate(c.follow_up_date)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ══ VACANCIES ══ */}
            {tab === "vacancies" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex gap-3 flex-wrap">
                    <input type="text" placeholder="Search role..." value={jobSearch} onChange={(e) => setJobSearch(e.target.value)} className={`${inputCls} w-52`} />
                    <select value={jobStatus} onChange={(e) => setJobStatus(e.target.value)} className={`${inputCls} w-36`}>
                      <option value="">All Status</option>
                      <option>Open</option><option>On Hold</option><option>Closed</option>
                    </select>
                  </div>
                  <button onClick={() => setJobModal({ form: { ...EMPTY_JOB } })} className="px-4 py-2 text-sm rounded-lg bg-blue-700 text-white hover:bg-blue-800 font-medium">+ Post Vacancy</button>
                </div>

                {visibleJobs.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-gray-400 gap-2">
                    <p>No vacancies found</p>
                    <button onClick={() => setJobModal({ form: { ...EMPTY_JOB } })} className="text-sm text-blue-600 hover:underline">Post your first vacancy →</button>
                  </div>
                ) : (
                  <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-gray-50 border-b border-gray-200 text-left">
                          {["Role", "Department", "Seats", "Applied", "In Pipeline", "Joined", "Salary Band", "Deadline", "Status", "Created On", ""].map((h) => (
                            <th key={h} className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {visibleJobs.map((j) => (
                          <tr key={j.id} className="hover:bg-gray-50">
                            <td className="px-4 py-3">
                              <button onClick={() => openCandidates(j.id)} className="font-semibold text-gray-800 hover:text-blue-700 text-left">{j.title}</button>
                              <p className="text-xs text-gray-400">{[j.experience_required, j.job_type, j.location].filter(Boolean).join(" · ")}</p>
                            </td>
                            <td className="px-4 py-3 text-gray-600">{j.department || "—"}</td>
                            <td className="px-4 py-3 text-center">
                              <span className="font-bold text-gray-700">{j.remaining_count}</span><span className="text-xs text-gray-400"> / {j.openings_count} open</span>
                            </td>
                            <td className="px-4 py-3 text-center font-semibold text-blue-700">{j.applied_count ?? 0}</td>
                            <td className="px-4 py-3 text-center font-semibold text-violet-600">{j.in_progress_count ?? 0}</td>
                            <td className="px-4 py-3 text-center font-semibold text-emerald-600">{j.joined_count ?? 0}</td>
                            <td className="px-4 py-3 text-xs text-gray-500">{j.salary_band || "—"}</td>
                            <td className="px-4 py-3 text-xs text-gray-500">{fmtDate(j.deadline)}</td>
                            <td className="px-4 py-3">
                              <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${j.status === "Open" ? "bg-emerald-100 text-emerald-700" : j.status === "On Hold" ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-600"}`}>{j.status}</span>
                            </td>
                            <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{createdOnText(j)}</td>
                            <td className="px-4 py-3 whitespace-nowrap space-x-1.5">
                              {j.status !== "Closed" && <button onClick={() => setCandModal({ jobId: j.id })} className="text-xs px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 hover:bg-blue-100 font-medium">+ Candidate</button>}
                              <button onClick={() => setJobModal({ id: j.id, form: Object.fromEntries(Object.keys(EMPTY_JOB).map((k) => [k, j[k] ?? ""])) })} className="text-xs px-2.5 py-1 rounded-md border border-gray-200 text-gray-600 hover:bg-gray-50">Edit</button>
                              {j.status === "Open" && <button onClick={() => setJobState(j.id, "On Hold")} className="text-xs px-2.5 py-1 rounded-md bg-yellow-50 text-yellow-700 hover:bg-yellow-100">Hold</button>}
                              {j.status !== "Closed"
                                ? <button onClick={() => setJobState(j.id, "Closed")} className="text-xs px-2.5 py-1 rounded-md bg-red-50 text-red-600 hover:bg-red-100">Close</button>
                                : null}
                              {j.status !== "Open" && <button onClick={() => setJobState(j.id, "Open")} className="text-xs px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-600 hover:bg-emerald-100">Reopen</button>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* ══ CANDIDATES ══ */}
            {tab === "candidates" && (
              <div className="space-y-3">
                <div className="flex items-center gap-2 flex-wrap">
                  {VIEWS.map((v) => {
                    const n = scoped.filter(v.match).length;
                    return (
                      <button key={v.key} onClick={() => setView(v.key)}
                        className={`text-xs px-3 py-1.5 rounded-full border font-medium ${view === v.key ? "bg-blue-700 text-white border-blue-700" : "border-gray-300 text-gray-600 hover:bg-gray-100"}`}>
                        {v.label} <span className="opacity-75">{n}</span>
                      </button>
                    );
                  })}
                  <input type="text" placeholder="Search name, mobile, skill, reason…" value={candSearch} onChange={(e) => setCandSearch(e.target.value)} className={`${inputCls} w-64 ml-auto`} />
                  {view === "active" && (
                    <div className="flex rounded-md border border-gray-300 overflow-hidden text-xs">
                      {["board", "list"].map((l) => (
                        <button key={l} onClick={() => setLayout(l)} className={`px-3 py-2 capitalize ${layout === l ? "bg-gray-800 text-white" : "bg-white text-gray-600"}`}>{l}</button>
                      ))}
                    </div>
                  )}
                </div>

                {view === "active" && layout === "board" ? (
                  <div className="flex gap-3 overflow-x-auto pb-2">
                    {BOARD_STAGES.filter((s) => s !== "Joined").map((s) => {
                      const col = listed.filter((c) => c.stage === s);
                      return (
                        <div key={s} className="w-64 flex-shrink-0 bg-gray-100 rounded-xl p-2">
                          <div className="flex items-center justify-between px-1.5 py-1 mb-1">
                            <span className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
                              <span className={`w-2 h-2 rounded-full ${STAGE_BAR[s]}`} />{s}
                            </span>
                            <span className="text-xs text-gray-500">{col.length}</span>
                          </div>
                          <p className="text-[10px] text-gray-400 px-1.5 mb-2">{STAGE_HELP[s]}</p>
                          <div className="space-y-2 min-h-[60px]">
                            {col.map((c) => {
                              const days = daysSince(c.stage_changed_at);
                              return (
                                <button key={c.id} onClick={() => setDrawerId(c.id)} className="w-full text-left bg-white rounded-lg border border-gray-200 p-2.5 hover:border-blue-400 hover:shadow-sm">
                                  <div className="flex items-start justify-between gap-1">
                                    <p className="text-sm font-semibold text-gray-800 leading-tight">{c.name}</p>
                                    <MatchScore score={c.match_score} />
                                  </div>
                                  <p className="text-xs text-gray-500 truncate">{c.job_title}</p>
                                  <p className="text-[11px] text-gray-400 truncate mt-0.5">
                                    {[c.total_experience, c.current_company].filter(Boolean).join(" · ") || c.source || ""}
                                  </p>
                                  <div className="flex items-center gap-2 mt-1.5 text-[10px] text-gray-400">
                                    {days !== null && <span className={days > 7 ? "text-orange-600 font-semibold" : ""}>{days}d here</span>}
                                    {c.interview_count > 0 && <span>· {c.interview_count} interview{c.interview_count > 1 ? "s" : ""}</span>}
                                    {c.resume_url && <span>· CV</span>}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : listed.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-gray-400 gap-2">
                    <p>No candidates here</p>
                    <button onClick={() => setCandModal({ jobId: jobFilter || undefined })} className="text-sm text-blue-600 hover:underline">Add a candidate from a CV →</button>
                  </div>
                ) : (
                  <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-gray-50 border-b border-gray-200 text-left">
                          {["Candidate", "Applied For", "Experience", "Stage", needsReason(view) || view === "all" ? "Reason / Remarks" : "CTC (Curr / Exp)", PARKED_STAGES.includes(view) ? "Follow Up" : "Notice", "In stage", "Created On"].map((h) => (
                            <th key={h} className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {listed.map((c) => (
                          <tr key={c.id} className="hover:bg-gray-50 cursor-pointer" onClick={() => setDrawerId(c.id)}>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <Avatar name={c.name} className={isClosed(c.stage) ? "bg-gray-400" : "bg-blue-700"} />
                                <div>
                                  <p className="font-semibold text-gray-800 flex items-center gap-1.5">{c.name} <MatchScore score={c.match_score} /></p>
                                  <p className="text-xs text-gray-400">{[c.mobile, c.email].filter(Boolean).join(" · ")}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-gray-600 text-xs">{c.job_title || "—"}<br /><span className="text-gray-400">{c.source || ""}</span></td>
                            <td className="px-4 py-3 text-xs text-gray-600">{c.total_experience || "—"}<br /><span className="text-gray-400">{c.current_company || ""}</span></td>
                            <td className="px-4 py-3"><StageBadge stage={c.stage} before={c.stage_before_exit} /></td>
                            <td className="px-4 py-3 text-xs max-w-xs">
                              {needsReason(view) || view === "all" ? (
                                c.status_reason ? <><span className="text-gray-800">{c.status_reason}</span>{c.status_remarks && <p className="text-gray-400 truncate">{c.status_remarks}</p>}</> : <span className="text-gray-400">—</span>
                              ) : (
                                <span className="text-gray-600">{c.current_ctc || "—"} / <span className="text-blue-600">{c.expected_ctc || "—"}</span></span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-xs text-gray-500">{PARKED_STAGES.includes(view) ? fmtDate(c.follow_up_date) : c.notice_period || "—"}</td>
                            <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{daysSince(c.stage_changed_at) ?? "—"}d</td>
                            <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{createdOnText(c)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* ══ INTERVIEWS ══ */}
            {tab === "interviews" && (() => {
              const today = new Date().toISOString().slice(0, 10);
              const ivScoped = interviews.filter((i) => !jobFilter || candidates.find((c) => c.id === i.candidate_id)?.job_opening_id === Number(jobFilter));
              const filters = [
                { key: "Scheduled", label: "Upcoming", match: (i) => i.status === "Scheduled" && (!i.scheduled_date || i.scheduled_date >= today) },
                { key: "pending", label: "Result pending", match: (i) => i.status === "Scheduled" && i.scheduled_date && i.scheduled_date < today },
                { key: "Completed", label: "Completed", match: (i) => i.status === "Completed" },
                { key: "other", label: "Cancelled / No show", match: (i) => ["Cancelled", "No Show"].includes(i.status) },
                { key: "all", label: "All", match: () => true },
              ];
              const f = filters.find((x) => x.key === ivFilter) || filters[0];
              const rows = ivScoped.filter(f.match);
              return (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    {filters.map((x) => (
                      <button key={x.key} onClick={() => setIvFilter(x.key)}
                        className={`text-xs px-3 py-1.5 rounded-full border font-medium ${ivFilter === x.key ? "bg-blue-700 text-white border-blue-700" : x.key === "pending" && ivScoped.filter(x.match).length ? "border-amber-300 text-amber-800 bg-amber-50" : "border-gray-300 text-gray-600 hover:bg-gray-100"}`}>
                        {x.label} <span className="opacity-75">{ivScoped.filter(x.match).length}</span>
                      </button>
                    ))}
                    <button onClick={() => setSchedule({})} className="ml-auto px-4 py-2 text-xs rounded-lg bg-blue-700 text-white hover:bg-blue-800 font-medium">+ Schedule Interview</button>
                  </div>
                  <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
                    {rows.length === 0 ? (
                      <div className="py-16 text-center text-gray-400 text-sm">Nothing here</div>
                    ) : (
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="bg-gray-50 border-b border-gray-200 text-left">
                            {["Date & Time", "Candidate", "Role", "Round", "Mode", "Interviewer", "Status", "Score / Decision", "Created On", ""].map((h) => (
                              <th key={h} className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {rows.map((iv) => (
                            <tr key={iv.id} className="hover:bg-gray-50">
                              <td className="px-4 py-3">
                                <p className="font-semibold text-gray-800 text-xs">{fmtDate(iv.scheduled_date)}</p>
                                <p className="text-xs text-gray-400">{iv.scheduled_time || "—"}</p>
                              </td>
                              <td className="px-4 py-3">
                                <button onClick={() => setDrawerId(iv.candidate_id)} className="font-medium text-gray-800 hover:text-blue-700">{iv.candidate_name}</button>
                                <div className="mt-0.5"><StageBadge stage={iv.candidate_stage} /></div>
                              </td>
                              <td className="px-4 py-3 text-xs text-gray-600">{iv.job_title || "—"}</td>
                              <td className="px-4 py-3"><span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-medium">{iv.round_name || "—"}</span></td>
                              <td className="px-4 py-3 text-xs text-gray-600">{iv.mode}</td>
                              <td className="px-4 py-3 text-xs text-gray-500">{iv.interviewer || "—"}</td>
                              <td className="px-4 py-3">
                                <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${iv.status === "Completed" ? "bg-emerald-100 text-emerald-700" : iv.status === "Scheduled" ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-600"}`}>{iv.status}</span>
                              </td>
                              <td className="px-4 py-3 text-xs">
                                {iv.score !== null && iv.score !== undefined ? <span className={`font-bold ${iv.score >= 75 ? "text-emerald-600" : iv.score >= 50 ? "text-yellow-600" : "text-red-500"}`}>{iv.score}%</span> : <span className="text-gray-400">—</span>}
                                {iv.decision && <span className={`ml-2 px-1.5 py-0.5 rounded text-xs font-medium ${iv.decision === "Select" || iv.decision === "Advance" ? "bg-emerald-100 text-emerald-700" : iv.decision === "Reject" ? "bg-red-100 text-red-600" : "bg-orange-100 text-orange-700"}`}>{iv.decision}</span>}
                                {iv.feedback && <p className="text-gray-400 truncate max-w-[180px]" title={iv.feedback}>{iv.feedback}</p>}
                              </td>
                              <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{createdOnText(iv)}</td>
                              <td className="px-4 py-3 whitespace-nowrap space-x-1.5">
                                {iv.status === "Scheduled" && (
                                  <>
                                    <button onClick={() => setResult(iv)} className="text-xs px-2.5 py-1 rounded-md bg-blue-700 text-white hover:bg-blue-800">Record result</button>
                                    <button onClick={() => setSchedule({ interview: iv })} className="text-xs px-2.5 py-1 rounded-md border border-gray-300 text-gray-600 hover:bg-gray-50">Reschedule</button>
                                  </>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              );
            })()}
          </>
        )}
      </div>

      {/* ══ VACANCY MODAL ══ */}
      {jobModal && (
        <Modal
          title={jobModal.id ? "Edit Vacancy" : "Post New Vacancy"}
          onClose={() => setJobModal(null)}
          width="max-w-xl"
          footer={
            <>
              <button onClick={() => setJobModal(null)} className="px-4 py-2 text-sm rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-50">Cancel</button>
              <button data-shortcut="submit" onClick={saveJob} className="px-4 py-2 text-sm rounded-lg bg-blue-700 text-white hover:bg-blue-800">{jobModal.id ? "Save" : "Post Vacancy"}</button>
            </>
          }
        >
          <div className="grid grid-cols-2 gap-3">
            {[["Job Title *", "title", "text"], ["Department", "department", "text"], ["Location", "location", "text"], ["Experience Required", "experience_required", "text"], ["Salary Band", "salary_band", "text"], ["Deadline", "deadline", "date"]].map(([lbl, key, type]) => (
              <div key={key}>
                <label className={labelCls}>{lbl}</label>
                <input type={type} value={jobModal.form[key] ?? ""} onChange={(e) => setJobModal((m) => ({ ...m, form: { ...m.form, [key]: e.target.value } }))} className={inputCls} />
              </div>
            ))}
            <div>
              <label className={labelCls}>Seats</label>
              <input type="number" min={1} value={jobModal.form.openings_count} onChange={(e) => setJobModal((m) => ({ ...m, form: { ...m.form, openings_count: Number(e.target.value) } }))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Job Type</label>
              <select value={jobModal.form.job_type ?? ""} onChange={(e) => setJobModal((m) => ({ ...m, form: { ...m.form, job_type: e.target.value } }))} className={inputCls}>
                <option>Full-time</option><option>Part-time</option><option>Contract</option><option>Intern</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className={labelCls}>Job Description <span className="text-gray-400">(the CV reader scores candidates against it)</span></label>
              <textarea rows={4} value={jobModal.form.description ?? ""} onChange={(e) => setJobModal((m) => ({ ...m, form: { ...m.form, description: e.target.value } }))} className={`${inputCls} resize-none`} />
            </div>
          </div>
        </Modal>
      )}

      {candModal && (
        <CandidateFormModal
          jobs={jobs}
          meta={meta}
          candidate={candModal.candidate}
          defaultJobId={candModal.jobId}
          onClose={() => setCandModal(null)}
          onSaved={(c) => { setCandModal(null); refresh(c?.id); if (!candModal.candidate && c?.id) setDrawerId(c.id); }}
        />
      )}

      {drawerId && (
        <CandidateDrawer
          candidateId={drawerId}
          onClose={() => setDrawerId(null)}
          onChanged={fetchAll}
          onMove={askMove}
          onEdit={(c) => setCandModal({ candidate: c })}
          onSchedule={(c) => setSchedule({ candidate: c })}
          onResult={(iv) => setResult(iv)}
        />
      )}

      {move && (
        <MoveStageModal
          candidate={move.candidate}
          toStage={move.stage}
          reasons={meta?.reasons}
          onClose={() => setMove(null)}
          onDone={(c) => { setMove(null); refresh(c?.id); }}
        />
      )}

      {schedule && (
        <ScheduleInterviewModal
          candidates={candidates}
          meta={meta}
          candidate={schedule.candidate}
          interview={schedule.interview}
          onClose={() => setSchedule(null)}
          onDone={(iv) => { setSchedule(null); refresh(iv?.candidate_id); }}
        />
      )}

      {result && (
        <InterviewResultModal
          interview={result}
          meta={meta}
          onClose={() => setResult(null)}
          onDone={(iv) => { setResult(null); refresh(iv?.candidate_id); }}
        />
      )}
    </HeaderWrapper>
  );
}
