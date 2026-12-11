"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import { API_ENDPOINTS } from "@/config/api.config";
import { toast } from "sonner";
import { createdOnText } from "@/lib/createdOn";
import {
  PIPELINE_STAGES, PARKED_STAGES, CLOSED_STAGES, STAGE_BAR, STAGE_HELP,
  StageBadge, MatchScore, Modal, call, inputCls, labelCls,
  needsReason, fmtDate, fmtDateTime, daysSince, nextStage,
} from "@/components/hr/recruitment/shared";
import { Btn, Tabs, FigureStrip, Section, GridTable, Notice, Pill, PageLoader, today } from "@/components/hr/common/HrKit";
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

/** Latest note against a candidate: reason + remarks of the last move, who and when. */
function NoteCell({ c }) {
  const n = c.last_note;
  const reason = needsReason(c.stage) ? c.status_reason : n?.reason;
  const remarks = needsReason(c.stage) ? (c.status_remarks || n?.remarks) : n?.remarks;
  if (!reason && !remarks) return <span className="text-gray-500">No note</span>;
  return (
    <div className="max-w-[420px]">
      {reason && <span className={`font-semibold ${needsReason(c.stage) ? (["On Hold", "Waitlisted"].includes(c.stage) ? "text-[#7a5b00]" : "text-[#9c2b27]") : ""}`}>{reason}{remarks ? ": " : ""}</span>}
      {remarks && <span className="whitespace-pre-line">{remarks}</span>}
      {n && (
        <div className="text-[11px] text-gray-600">
          {n.from_stage ? `${n.from_stage} → ${n.to_stage}` : n.to_stage}{n.by ? `, by ${n.by}` : ""}{n.at ? `, ${fmtDateTime(n.at)}` : ""}
        </div>
      )}
    </div>
  );
}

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
  const [allView, setAllView] = useState("all");
  const [allSearch, setAllSearch] = useState("");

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

  // Overview: every candidate with the last note HR wrote against them
  const overviewScoped = useMemo(() => {
    const q = allSearch.trim().toLowerCase();
    return candidates.filter((c) =>
      (!jobFilter || String(c.job_opening_id) === String(jobFilter)) &&
      (!q || [c.name, c.mobile, c.email, c.job_title, c.status_reason, c.status_remarks, c.last_note?.reason, c.last_note?.remarks, c.interview_mode]
        .filter(Boolean).join(" ").toLowerCase().includes(q))
    );
  }, [candidates, jobFilter, allSearch]);
  const allRows = overviewScoped.filter((VIEWS.find((v) => v.key === allView) || VIEWS[VIEWS.length - 1]).match);

  const viewDef = VIEWS.find((v) => v.key === view) || VIEWS[0];
  const listed = scoped.filter(viewDef.match);
  const pipeline = stats.pipeline || {};
  const pendingFeedback = interviews.filter((i) => i.status === "Scheduled" && i.scheduled_date && i.scheduled_date < today());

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

  const todayStr = today();
  const ivScoped = interviews.filter((i) => !jobFilter || candidates.find((c) => c.id === i.candidate_id)?.job_opening_id === Number(jobFilter));
  const IV_FILTERS = [
    { key: "Scheduled", label: "Upcoming", match: (i) => i.status === "Scheduled" && (!i.scheduled_date || i.scheduled_date >= todayStr) },
    { key: "pending", label: "Result pending", match: (i) => i.status === "Scheduled" && i.scheduled_date && i.scheduled_date < todayStr },
    { key: "Completed", label: "Completed", match: (i) => i.status === "Completed" },
    { key: "other", label: "Cancelled / No show", match: (i) => ["Cancelled", "No Show"].includes(i.status) },
    { key: "all", label: "All", match: () => true },
  ];
  const ivRows = ivScoped.filter((IV_FILTERS.find((x) => x.key === ivFilter) || IV_FILTERS[0]).match);
  const link = "text-[#1f5f8b] underline cursor-pointer";

  return (
    <HeaderWrapper>
      <PageHeader />
      <div className="p-3 text-[13px]">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <span className="text-[13px] font-semibold">Vacancy</span>
          <select value={jobFilter} onChange={(e) => setJobFilter(e.target.value)} className={`${inputCls} !w-64`} title="Show one vacancy only">
            <option value="">All vacancies</option>
            {jobs.map((j) => <option key={j.id} value={j.id}>{j.title}{j.status !== "Open" ? ` (${j.status})` : ""}</option>)}
          </select>
          <div className="ml-auto flex gap-2">
            <Btn kind="plain" onClick={() => setJobModal({ form: { ...EMPTY_JOB } })}>Post Vacancy</Btn>
            <Btn kind="plain" onClick={() => setSchedule({})}>Schedule Interview</Btn>
            <Btn onClick={() => setCandModal({ jobId: jobFilter || undefined })}>Add Candidate</Btn>
          </div>
        </div>

        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "overview", label: "Overview" },
            { value: "vacancies", label: "Vacancies", count: jobs.filter((j) => j.status === "Open").length },
            { value: "candidates", label: "Candidates", count: stats.active ?? 0 },
            { value: "interviews", label: "Interviews", count: interviews.filter((i) => i.status === "Scheduled").length },
          ]}
        />

        {loading ? <PageLoader /> : (
          <>
            {/* ══ OVERVIEW ══ */}
            {tab === "overview" && (
              <div className="space-y-3">
                <FigureStrip items={[
                  { label: "Open seats", value: stats.open_seats ?? 0, sub: `${stats.open_positions ?? 0} open vacancies`, onClick: () => setTab("vacancies") },
                  { label: "In pipeline", value: stats.active ?? 0, sub: `${pipeline.Interview ?? 0} in interview, ${pipeline.Offer ?? 0} offered`, onClick: () => openCandidates(jobFilter, "active") },
                  { label: "On hold / waitlist", value: stats.parked ?? 0, sub: `${(stats.follow_ups || []).length} follow-up(s) due`, tone: stats.parked ? "text-[#7a5b00]" : undefined, onClick: () => openCandidates(jobFilter, "On Hold") },
                  { label: "Joined", value: pipeline.Joined ?? 0, sub: `${pipeline["Offer Declined"] ?? 0} declined offer`, tone: "text-[#2f6b1f]", onClick: () => openCandidates(jobFilter, "Joined") },
                  { label: "Rejected / dropped", value: stats.closed ?? 0, sub: `${pipeline.Rejected ?? 0} rejected, ${pipeline.Withdrawn ?? 0} withdrew`, tone: stats.closed ? "text-[#9c2b27]" : undefined, onClick: () => openCandidates(jobFilter, "Rejected") },
                ]} />

                {pendingFeedback.length > 0 && (
                  <Notice tone="warn">
                    {pendingFeedback.length} interview{pendingFeedback.length === 1 ? " is" : "s are"} over but the result is not recorded, so the candidate is stuck at Interview.{" "}
                    <span className={link} onClick={() => { setIvFilter("pending"); setTab("interviews"); }}>Record results</span>
                  </Notice>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  <Section title="Hiring funnel" right={<span className="text-[11px] text-gray-600 normal-case">bar = reached the stage, last column = there now</span>}>
                    <table className="w-full border-collapse">
                      <thead className="bg-[#d9d9d9]">
                        <tr>
                          <th className="border border-[#b5b5b5] px-2 py-1 text-left w-[110px]">Stage</th>
                          <th className="border border-[#b5b5b5] px-2 py-1 text-left">Reached</th>
                          <th className="border border-[#b5b5b5] px-2 py-1 text-right w-[60px]">%</th>
                          <th className="border border-[#b5b5b5] px-2 py-1 text-right w-[70px]">Now</th>
                        </tr>
                      </thead>
                      <tbody>
                        {PIPELINE_STAGES.map((s) => {
                          const reached = stats.reached?.[s] || 0;
                          const top = stats.reached?.Applied || 0;
                          const pct = top ? (reached / top) * 100 : 0;
                          return (
                            <tr key={s} className="cursor-pointer hover:bg-[#f2f8fb]" title={STAGE_HELP[s]} onClick={() => { setView(s === "Joined" ? "Joined" : "active"); setTab("candidates"); }}>
                              <td className="border border-[#b5b5b5] px-2 py-1">{s}</td>
                              <td className="border border-[#b5b5b5] px-2 py-1">
                                <div className="flex items-center gap-2">
                                  <div className="flex-1 h-3 bg-[#f2f2f2] border border-[#d0d0d0]">
                                    {reached > 0 && <div className={`h-full ${STAGE_BAR[s]}`} style={{ width: `${Math.max(pct, 3)}%` }} />}
                                  </div>
                                  <span className="w-6 text-right">{reached}</span>
                                </div>
                              </td>
                              <td className="border border-[#b5b5b5] px-2 py-1 text-right">{top ? `${Math.round(pct)}%` : "-"}</td>
                              <td className="border border-[#b5b5b5] px-2 py-1 text-right font-semibold">{pipeline[s] ?? 0}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </Section>

                  <Section title="Why candidates leave the pipeline">
                    {(stats.reasons || []).length === 0 ? (
                      <p className="text-gray-500 py-4 text-center">Nobody is on hold, waitlisted or rejected yet.</p>
                    ) : (
                      <>
                        <div className="flex flex-wrap gap-3 mb-2">
                          {[...PARKED_STAGES, ...CLOSED_STAGES].filter((s) => pipeline[s]).map((s) => {
                            const at = (stats.exit_at || []).filter((e) => e.stage === s).sort((a, b) => b.count - a.count);
                            return (
                              <span key={s} className="text-[12px]">
                                <StageBadge stage={s} /> <b>{pipeline[s]}</b>
                                <span className="text-gray-600"> (at {at.map((e) => `${e.at_stage} ${e.count}`).join(", ")})</span>
                              </span>
                            );
                          })}
                        </div>
                        <GridTable
                          rowKey="_k"
                          rows={(stats.reasons || []).slice(0, 8).map((r) => ({ ...r, _k: `${r.stage}-${r.reason}` }))}
                          onRowClick={(r) => { setCandSearch(r.reason === "—" ? "" : r.reason); openCandidates(jobFilter, r.stage); }}
                          columns={[
                            { key: "stage", header: "Status", width: 140, render: (r) => <StageBadge stage={r.stage} /> },
                            { key: "reason", header: "Reason" },
                            { key: "count", header: "Count", width: 70, align: "right" },
                          ]}
                        />
                      </>
                    )}
                  </Section>

                  <Section title="Interviews in the next 7 days" right={<span className={`${link} text-[12px] normal-case font-normal`} onClick={() => { setIvFilter("Scheduled"); setTab("interviews"); }}>View all</span>}>
                    <GridTable
                      empty="No interviews scheduled"
                      rows={stats.upcoming_interviews || []}
                      onRowClick={(iv) => setDrawerId(iv.candidate_id)}
                      columns={[
                        { key: "d", header: "Date", width: 120, render: (iv) => <>{fmtDate(iv.scheduled_date)} {iv.scheduled_time || ""}</> },
                        { key: "candidate_name", header: "Candidate" },
                        { key: "r", header: "Round / Role", render: (iv) => `${iv.round_name || "Interview"} - ${iv.job_title || "-"}` },
                        { key: "mode", header: "Mode", width: 90 },
                      ]}
                    />
                  </Section>

                  <Section title="Follow-ups due (on hold / waitlisted)" right={<span className={`${link} text-[12px] normal-case font-normal`} onClick={() => openCandidates(jobFilter, "On Hold")}>View all</span>}>
                    <GridTable
                      empty="No follow-ups in the next 7 days"
                      rows={stats.follow_ups || []}
                      onRowClick={(c) => setDrawerId(c.id)}
                      columns={[
                        { key: "name", header: "Candidate", render: (c) => <>{c.name} <span className="text-gray-600">({c.job_title})</span></> },
                        { key: "status_reason", header: "Reason" },
                        { key: "stage", header: "Status", width: 150, render: (c) => <StageBadge stage={c.stage} before={c.stage_before_exit} /> },
                        { key: "f", header: "Follow up", width: 100, render: (c) => <span className={c.follow_up_date <= todayStr ? "text-[#9c2b27] font-semibold" : ""}>{fmtDate(c.follow_up_date)}</span> },
                      ]}
                    />
                  </Section>
                </div>

                <Section
                  title={`All candidates (${allRows.length})`}
                  right={
                    <>
                      <select value={allView} onChange={(e) => setAllView(e.target.value)} className={`${inputCls} !w-44 normal-case font-normal`}>
                        {VIEWS.map((v) => <option key={v.key} value={v.key}>{v.label} ({overviewScoped.filter(v.match).length})</option>)}
                      </select>
                      <input type="text" placeholder="Search name, mobile, note" value={allSearch} onChange={(e) => setAllSearch(e.target.value)} className={`${inputCls} !w-56 normal-case font-normal`} />
                    </>
                  }
                >
                  <GridTable
                    empty="No candidates"
                    rows={allRows}
                    onRowClick={(c) => setDrawerId(c.id)}
                    columns={[
                      { key: "name", header: "Candidate", render: (c) => (
                        <>
                          <span className="font-semibold">{c.name}</span> <MatchScore score={c.match_score} />
                          <div className="text-[11px] text-gray-600">{[c.mobile, c.total_experience].filter(Boolean).join(", ")}</div>
                        </>
                      ) },
                      { key: "job_title", header: "Applied for", render: (c) => c.job_title || "-" },
                      { key: "stage", header: "Status", width: 170, render: (c) => <StageBadge stage={c.stage} before={c.stage_before_exit} /> },
                      { key: "interview_mode", header: "Interview mode", width: 110, render: (c) => c.interview_mode || <span className="text-gray-500">-</span> },
                      { key: "note", header: "Latest note", render: (c) => <NoteCell c={c} /> },
                      { key: "days", header: "Days in status", width: 95, align: "right", render: (c) => {
                        const d = daysSince(c.stage_changed_at);
                        return d === null ? "-" : <span className={d > 7 && !needsReason(c.stage) && c.stage !== "Joined" ? "text-[#9c2b27] font-semibold" : ""}>{d}</span>;
                      } },
                      { key: "act", header: "", width: 150, render: (c) => {
                        const nx = nextStage(c.stage);
                        if (!nx || needsReason(c.stage) || c.stage === "Offer") return null;
                        return (
                          <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                            <Btn size="sm" onClick={() => askMove(c, nx)}>{nx === "Shortlisted" ? "Shortlist" : `To ${nx}`}</Btn>
                            <Btn size="sm" kind="danger" onClick={() => askMove(c, "Rejected")}>Reject</Btn>
                          </div>
                        );
                      } },
                    ]}
                  />
                </Section>
              </div>
            )}

            {/* ══ VACANCIES ══ */}
            {tab === "vacancies" && (
              <Section
                title="Vacancies"
                right={
                  <>
                    <input type="text" placeholder="Search role" value={jobSearch} onChange={(e) => setJobSearch(e.target.value)} className={`${inputCls} !w-48`} />
                    <select value={jobStatus} onChange={(e) => setJobStatus(e.target.value)} className={`${inputCls} !w-32`}>
                      <option value="">All status</option>
                      <option>Open</option><option>On Hold</option><option>Closed</option>
                    </select>
                  </>
                }
              >
                <GridTable
                  empty="No vacancies found. Use Post Vacancy to add one."
                  rows={visibleJobs}
                  columns={[
                    { key: "title", header: "Role", render: (j) => (
                      <>
                        <span className={link} onClick={() => openCandidates(j.id)}>{j.title}</span>
                        <div className="text-[11px] text-gray-600">{[j.experience_required, j.job_type, j.location].filter(Boolean).join(", ")}</div>
                      </>
                    ) },
                    { key: "department", header: "Department", render: (j) => j.department || "-" },
                    { key: "seats", header: "Open / Seats", align: "center", width: 100, render: (j) => `${j.remaining_count} / ${j.openings_count}` },
                    { key: "applied_count", header: "Applied", align: "right", width: 70, render: (j) => j.applied_count ?? 0 },
                    { key: "in_progress_count", header: "In pipeline", align: "right", width: 85, render: (j) => j.in_progress_count ?? 0 },
                    { key: "joined_count", header: "Joined", align: "right", width: 65, render: (j) => j.joined_count ?? 0 },
                    { key: "salary_band", header: "Salary band", render: (j) => j.salary_band || "-" },
                    { key: "deadline", header: "Deadline", width: 105, render: (j) => fmtDate(j.deadline) },
                    { key: "status", header: "Status", width: 85, render: (j) => <Pill value={j.status} /> },
                    { key: "created", header: "Created On", width: 140, render: (j) => createdOnText(j) },
                    { key: "act", header: "", width: 230, render: (j) => (
                      <div className="flex gap-1 flex-wrap">
                        {j.status !== "Closed" && <Btn size="sm" onClick={() => setCandModal({ jobId: j.id })}>Candidate</Btn>}
                        <Btn size="sm" kind="plain" onClick={() => setJobModal({ id: j.id, form: Object.fromEntries(Object.keys(EMPTY_JOB).map((k) => [k, j[k] ?? ""])) })}>Edit</Btn>
                        {j.status === "Open" && <Btn size="sm" kind="draft" onClick={() => setJobState(j.id, "On Hold")}>Hold</Btn>}
                        {j.status !== "Closed" && <Btn size="sm" kind="danger" onClick={() => setJobState(j.id, "Closed")}>Close</Btn>}
                        {j.status !== "Open" && <Btn size="sm" kind="approve" onClick={() => setJobState(j.id, "Open")}>Reopen</Btn>}
                      </div>
                    ) },
                  ]}
                />
              </Section>
            )}

            {/* ══ CANDIDATES ══ */}
            {tab === "candidates" && (
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-2">
                  {VIEWS.map((v) => (
                    <label key={v.key} className="flex items-center gap-1 cursor-pointer">
                      <input type="radio" name="cand-view" checked={view === v.key} onChange={() => setView(v.key)} />
                      {v.label} ({scoped.filter(v.match).length})
                    </label>
                  ))}
                  <input type="text" placeholder="Search name, mobile, skill, reason" value={candSearch} onChange={(e) => setCandSearch(e.target.value)} className={`${inputCls} !w-64 ml-auto`} />
                  {view === "active" && (
                    <div className="flex">
                      {["board", "list"].map((l) => (
                        <button key={l} onClick={() => setLayout(l)} className={`h-[30px] px-3 border text-[12px] capitalize ${layout === l ? "bg-[#7fc3d4] border-[#4d8ea3]" : "bg-[#f2f2f2] border-[#b5b5b5]"}`}>{l}</button>
                      ))}
                    </div>
                  )}
                </div>

                {view === "active" && layout === "board" ? (
                  <div className="flex gap-2 overflow-x-auto pb-2">
                    {BOARD_STAGES.filter((s) => s !== "Joined").map((s) => {
                      const col = listed.filter((c) => c.stage === s);
                      return (
                        <div key={s} className="flex-1 min-w-[170px] border border-[#b5b5b5] bg-[#f7f7f7]">
                          <div className="bg-[#d9d9d9] border-b border-[#b5b5b5] px-2 py-1 flex justify-between font-semibold" title={STAGE_HELP[s]}>
                            <span>{s}</span><span>{col.length}</span>
                          </div>
                          <div className="p-1.5 space-y-1.5 min-h-[60px]">
                            {col.map((c) => {
                              const days = daysSince(c.stage_changed_at);
                              return (
                                <button key={c.id} onClick={() => setDrawerId(c.id)} className="w-full text-left bg-white border border-[#c8c8c8] px-2 py-1.5 hover:border-[#4d8ea3]">
                                  <div className="flex items-start justify-between gap-1">
                                    <span className="font-semibold leading-tight">{c.name}</span>
                                    <MatchScore score={c.match_score} />
                                  </div>
                                  <div className="text-[12px] text-gray-700 truncate">{c.job_title}</div>
                                  <div className="text-[11px] text-gray-600 truncate">
                                    {[c.total_experience, c.current_company].filter(Boolean).join(", ") || c.source || ""}
                                  </div>
                                  <div className="text-[11px] text-gray-600">
                                    {days !== null && <span className={days > 7 ? "text-[#9c2b27] font-semibold" : ""}>{days} day{days === 1 ? "" : "s"} here</span>}
                                    {c.interview_count > 0 && <span>, {c.interview_count} interview{c.interview_count > 1 ? "s" : ""}</span>}
                                    {c.resume_url && <span>, CV</span>}
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <GridTable
                    empty="No candidates here"
                    rows={listed}
                    onRowClick={(c) => setDrawerId(c.id)}
                    columns={[
                      { key: "name", header: "Candidate", render: (c) => (
                        <>
                          <span className="font-semibold">{c.name}</span> <MatchScore score={c.match_score} />
                          <div className="text-[11px] text-gray-600">{[c.mobile, c.email].filter(Boolean).join(", ")}</div>
                        </>
                      ) },
                      { key: "job_title", header: "Applied for", render: (c) => <>{c.job_title || "-"}<div className="text-[11px] text-gray-600">{c.source || ""}</div></> },
                      { key: "exp", header: "Experience", render: (c) => <>{c.total_experience || "-"}<div className="text-[11px] text-gray-600">{c.current_company || ""}</div></> },
                      { key: "stage", header: "Stage", width: 160, render: (c) => <StageBadge stage={c.stage} before={c.stage_before_exit} /> },
                      needsReason(view) || view === "all"
                        ? { key: "reason", header: "Reason / remarks", render: (c) => c.status_reason ? <>{c.status_reason}{c.status_remarks && <div className="text-[11px] text-gray-600 truncate max-w-xs">{c.status_remarks}</div>}</> : "-" }
                        : { key: "ctc", header: "CTC (current / expected)", render: (c) => `${c.current_ctc || "-"} / ${c.expected_ctc || "-"}` },
                      PARKED_STAGES.includes(view)
                        ? { key: "follow", header: "Follow up", width: 105, render: (c) => fmtDate(c.follow_up_date) }
                        : { key: "notice", header: "Notice", width: 90, render: (c) => c.notice_period || "-" },
                      { key: "days", header: "Days in stage", width: 95, align: "right", render: (c) => daysSince(c.stage_changed_at) ?? "-" },
                      { key: "created", header: "Created On", width: 140, render: (c) => createdOnText(c) },
                    ]}
                  />
                )}
              </div>
            )}

            {/* ══ INTERVIEWS ══ */}
            {tab === "interviews" && (
              <div>
                <div className="flex items-center gap-3 flex-wrap mb-2">
                  {IV_FILTERS.map((x) => {
                    const n = ivScoped.filter(x.match).length;
                    return (
                      <label key={x.key} className={`flex items-center gap-1 cursor-pointer ${x.key === "pending" && n ? "text-[#9c2b27] font-semibold" : ""}`}>
                        <input type="radio" name="iv-filter" checked={ivFilter === x.key} onChange={() => setIvFilter(x.key)} />
                        {x.label} ({n})
                      </label>
                    );
                  })}
                </div>
                <GridTable
                  empty="Nothing here"
                  rows={ivRows}
                  columns={[
                    { key: "d", header: "Date & time", width: 120, render: (iv) => <>{fmtDate(iv.scheduled_date)}<div className="text-[11px] text-gray-600">{iv.scheduled_time || "-"}</div></> },
                    { key: "c", header: "Candidate", render: (iv) => <><span className={link} onClick={() => setDrawerId(iv.candidate_id)}>{iv.candidate_name}</span><div className="mt-0.5"><StageBadge stage={iv.candidate_stage} /></div></> },
                    { key: "job_title", header: "Role", render: (iv) => iv.job_title || "-" },
                    { key: "round_name", header: "Round", render: (iv) => iv.round_name || "-" },
                    { key: "mode", header: "Mode", width: 85 },
                    { key: "interviewer", header: "Interviewer", render: (iv) => iv.interviewer || "-" },
                    { key: "status", header: "Status", width: 95, render: (iv) => <Pill value={iv.status} /> },
                    { key: "score", header: "Score / decision", render: (iv) => (
                      <>
                        {iv.score !== null && iv.score !== undefined ? <b>{iv.score}%</b> : "-"}
                        {iv.decision && <span> - {iv.decision}</span>}
                        {iv.feedback && <div className="text-[11px] text-gray-600 truncate max-w-[180px]" title={iv.feedback}>{iv.feedback}</div>}
                      </>
                    ) },
                    { key: "created", header: "Created On", width: 140, render: (iv) => createdOnText(iv) },
                    { key: "act", header: "", width: 170, render: (iv) => iv.status === "Scheduled" && (
                      <div className="flex gap-1">
                        <Btn size="sm" onClick={() => setResult(iv)}>Record result</Btn>
                        <Btn size="sm" kind="plain" onClick={() => setSchedule({ interview: iv })}>Reschedule</Btn>
                      </div>
                    ) },
                  ]}
                />
              </div>
            )}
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
              <Btn kind="plain" onClick={() => setJobModal(null)}>Cancel</Btn>
              <Btn data-shortcut="submit" kind="submit" onClick={saveJob}>{jobModal.id ? "Save" : "Post Vacancy"}</Btn>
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
              <label className={labelCls}>Job Description <span className="font-normal text-gray-600">(CVs are scored against this)</span></label>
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
          modes={meta?.interview_modes}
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
