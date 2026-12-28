"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import { getPageActions } from "@/components/common/PageActionButtons";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { getPageAccess } from "@/helper/getPageAccess";
import { API_ENDPOINTS } from "@/config/api.config";
import { hasPayroll, isHrLogin } from "@/lib/hrLogin";
import { apiRequest } from "@/lib/apiClient";
import ScoreCard from "@/components/hr/performance/ScoreCard";
import {
  Btn, Field, FigureStrip, GridTable, HrDialog, Notice, PageLoader, Pill, Section, SelectInput, Tabs, TextArea, TextInput,
  fmtDate, hrCall,
} from "@/components/hr/common/HrKit";
import EmployeeForm, { validateEmployee } from "@/components/hr/employee/EmployeeForm";
import { LETTER_TYPES, letterPath } from "@/components/hr/letters/letterConfig";

const E = API_ENDPOINTS.HR.EMPLOYEE;
const P = API_ENDPOINTS.HR.PERFORMANCE;
const FIXED_DOCS = [
  { docType: "cv", label: "Resume / CV" },
  { docType: "pan_card", label: "PAN card", numKey: "pan_number" },
  { docType: "aadhaar", label: "Aadhaar card", numKey: "aadhaar_masked" },
  { docType: "passport", label: "Passport", numKey: "passport_number" },
  { docType: "photo", label: "Photograph" },
  { docType: "education", label: "Education certificates" },
  { docType: "experience", label: "Previous experience / relieving letter" },
  { docType: "bank_proof", label: "Cancelled cheque / bank proof" },
];
const EMPTY_REVIEW = { cycle_name: "", rating: "", goals_completion_pct: "", status: "Pending", pip_active: false, notes: "", next_review_date: "" };
const EMPTY_CASE = { incident_type: "", severity: "Low", incident_date: "", action_taken: "", status: "Active", description: "" };

const parseDocs = (s) => {
  try {
    const v = JSON.parse(s || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

export default function EmployeeDetailPage() {
  const { empId } = useParams();
  const router = useRouter();
  const access = isHrLogin() ? getPageAccess({ pageCode: "employee_management", pageType: "EDIT" }) : { allowed: false };
  const payroll = hasPayroll();
  const pageActions = getPageActions({ router });
  const canEdit = access.allowed && !access.disabled;

  const [emp, setEmp] = useState(null);
  const [form, setForm] = useState({});
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("profile");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [departments, setDepartments] = useState([]);

  const [uploading, setUploading] = useState("");
  const [linkOpen, setLinkOpen] = useState(false);
  const [link, setLink] = useState({ name: "", url: "" });

  const [perf, setPerf] = useState({ loaded: false, reviews: [], cases: [], score: null });
  const [reviewOpen, setReviewOpen] = useState(false);
  const [caseOpen, setCaseOpen] = useState(false);
  const [review, setReview] = useState(EMPTY_REVIEW);
  const [disc, setDisc] = useState(EMPTY_CASE);
  const [savingPerf, setSavingPerf] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginOpts, setLoginOpts] = useState([]);
  const [loginPick, setLoginPick] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await hrCall({ url: `${E.GET_BY_ID}${empId}`, method: "GET" });
    if (r?.data) {
      setEmp(r.data);
      setForm(r.data);
    }
    setLoading(false);
  }, [empId]);

  const loadPerf = useCallback(async () => {
    const [rv, dc, sc] = await Promise.all([
      hrCall({ url: P.REVIEWS_LIST, method: "GET", params: { employee_id: empId } }),
      hrCall({ url: P.DISCIPLINE_LIST, method: "GET", params: { employee_id: empId } }),
      // the auto score must never block the page
      apiRequest({ url: `${P.SCORE_SUBJECT}e${empId}`, method: "GET", params: { period: "month" } }).catch(() => null),
    ]);
    setPerf({ loaded: true, reviews: rv?.data || [], cases: dc?.data || [], score: sc?.data || null });
  }, [empId]);

  useEffect(() => {
    if (!access.allowed) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    hrCall({ url: E.DEPARTMENTS, method: "GET" }).then((r) => setDepartments(r?.data || []));
  }, [access.allowed, load]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (tab === "performance" && !perf.loaded) loadPerf();
  }, [tab, perf.loaded, loadPerf]);

  if (!access.allowed) return <PageNotAvailable />;
  if (loading) return <PageLoader />;
  if (!emp) return <HeaderWrapper header={<PageHeader actions={pageActions} />}><div className="p-3 text-sm">Employee not found.</div></HeaderWrapper>;

  const docs = parseDocs(emp.other_doc_urls);

  // ─── profile save ─────────────────────────────────────────────
  const save = async () => {
    const errs = validateEmployee(form);
    setErrors(errs);
    if (Object.keys(errs).length) return toast.error("Fill the fields marked in red");
    setSaving(true);
     
    const { onboarding, letters, exit, reporting_manager, login, createdTs, created_at, updated_at, ...data } = form;
    const r = await hrCall({ url: `${E.UPDATE}${empId}`, method: "PUT", data }, { success: "Employee updated" });
    setSaving(false);
    if (r) {
      setEditing(false);
      load();
    }
  };

  // ─── documents ────────────────────────────────────────────────
  const upload = async (file, docType, docName) => {
    if (!file) return;
    setUploading(docType);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("doc_type", docType);
    fd.append("doc_name", docName);
    const r = await hrCall({ url: `${E.UPLOAD_DOC}${empId}/upload-doc`, method: "POST", data: fd }, { success: `${docName} uploaded` });
    setUploading("");
    if (r) load();
  };
  const saveDocs = async (list, msg) => {
    const r = await hrCall({ url: `${E.UPDATE}${empId}`, method: "PUT", data: { other_doc_urls: JSON.stringify(list) } }, { success: msg });
    if (r) load();
  };
  const addLink = async () => {
    if (!link.name.trim() || !link.url.trim()) return toast.error("Enter the document name and link");
    await saveDocs([...docs, { id: `link-${docs.length + 1}-${link.name.trim()}`, name: link.name.trim(), url: link.url.trim(), doc_type: "other" }], "Document added");
    setLink({ name: "", url: "" });
    setLinkOpen(false);
  };

  // ─── performance ──────────────────────────────────────────────
  const saveReview = async () => {
    if (!review.cycle_name.trim()) return toast.error("Enter the review cycle");
    setSavingPerf(true);
    const r = await hrCall({ url: P.REVIEWS_LIST, method: "POST", data: { ...review, employee_id: Number(empId) } }, { success: "Review added" });
    setSavingPerf(false);
    if (r) {
      setReviewOpen(false);
      setReview(EMPTY_REVIEW);
      loadPerf();
    }
  };
  const saveCase = async () => {
    if (!disc.incident_type.trim()) return toast.error("Enter the incident type");
    setSavingPerf(true);
    const r = await hrCall({ url: P.DISCIPLINE_LIST, method: "POST", data: { ...disc, employee_id: Number(empId) } }, { success: "Discipline case added" });
    setSavingPerf(false);
    if (r) {
      setCaseOpen(false);
      setDisc(EMPTY_CASE);
      loadPerf();
    }
  };

  // ─── ERP login link ───────────────────────────────────────────
  const openLogin = async () => {
    setLoginPick("");
    setLoginOpen(true);
    const r = await hrCall({ url: E.LOGIN_OPTIONS, method: "GET" });
    setLoginOpts(r?.data || []);
  };
  const saveLogin = async (userId) => {
    setLoginBusy(true);
    const r = await hrCall({ url: `${E.LOGIN}${empId}/login`, method: "PUT", data: { user_id: userId } }, { success: true });
    setLoginBusy(false);
    if (r) { setLoginOpen(false); load(); }
  };

  const status = emp.employee_status || "Active";
  const ob = emp.onboarding;
  const ex = emp.exit;
  const rated = perf.reviews.filter((r) => r.rating);
  const avgRating = rated.length ? (rated.reduce((s, r) => s + Number(r.rating), 0) / rated.length).toFixed(1) : "-";

  const fixedDocs = payroll ? FIXED_DOCS : FIXED_DOCS.filter((d) => d.docType !== "bank_proof");
  const docRow = (d) => {
    const existing = d.docType === "cv" ? (emp.cv_url ? { url: emp.cv_url } : null) : docs.find((x) => x.doc_type === d.docType);
    return { ...d, url: existing?.url, number: d.numKey ? emp[d.numKey] : null };
  };
  const otherDocs = docs.filter((x) => !FIXED_DOCS.some((d) => d.docType === x.doc_type));

  return (
    <HeaderWrapper header={<PageHeader actions={pageActions} />}>
      <div className="p-3 space-y-3">
        {/* identity line */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-[#d0d0d0] pb-2">
          <span className="text-[16px] font-semibold">{emp.full_name}</span>
          <span className="text-[13px] text-gray-700">{emp.emp_code}</span>
          <Pill value={status} />
          <span className="text-[13px] text-gray-700">{[emp.designation, emp.department, emp.work_location].filter(Boolean).join(" · ")}</span>
          <span className="text-[13px] text-gray-700">Joined {fmtDate(emp.date_of_joining)}</span>
          <span className="text-[13px]">
            ERP login: {emp.login
              ? <b>{emp.login.username}{emp.login.is_active ? "" : " (suspended)"}</b>
              : <span className="text-[#9c2b27]">none</span>}
            {canEdit && <button type="button" className="ml-1 text-[#1f5f8b] underline" onClick={openLogin}>{emp.login ? "change" : "link"}</button>}
          </span>
          <div className="ml-auto flex gap-2">
            <Btn size="sm" kind="plain" onClick={() => router.push(`/hr-management/employee/onboarding/${emp.id}`)}>
              Onboarding {ob ? `${ob.done}/${ob.total}` : "— not started"}
            </Btn>
            {!payroll ? null : ex ? (
              <Btn size="sm" kind="plain" onClick={() => router.push(`/hr-management/employee/fnf/${ex.id}`)}>Exit {ex.exit_no} · {ex.status}</Btn>
            ) : status !== "Inactive" && (
              <Btn size="sm" kind="plain" onClick={() => router.push(`/hr-management/employee/fnf/new?employee=${emp.id}`)}>Record exit</Btn>
            )}
          </div>
        </div>

        {ex && ex.status !== "Paid" && (
          <Notice tone="warn">
            Exit {ex.exit_no} ({ex.exit_type}) — last working day {fmtDate(ex.last_working_day)}, settlement {ex.status.toLowerCase()}.
          </Notice>
        )}
        {emp.probation_end_date && !emp.confirmation_date && status === "Active" && (
          <Notice tone={new Date(emp.probation_end_date) < new Date() ? "error" : "info"}>
            Probation {new Date(emp.probation_end_date) < new Date() ? "ended" : "ends"} on {fmtDate(emp.probation_end_date)} — set the <b>Confirmed on</b> date after review.
          </Notice>
        )}

        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "profile", label: "Profile" },
            { value: "documents", label: "Documents", count: fixedDocs.map(docRow).filter((d) => d.url).length + otherDocs.length },
            { value: "performance", label: "Performance" },
            { value: "history", label: "Letters & History", count: (emp.letters || []).length },
          ]}
        />

        {tab === "profile" && (
          <>
            <EmployeeForm form={form} setForm={setForm} editing={editing} errors={errors} departments={departments} />
            {canEdit && (
              <div className="flex justify-end gap-3 pt-2 border-t border-[#d0d0d0]">
                {editing ? (
                  <>
                    <Btn kind="plain" onClick={() => { setForm(emp); setErrors({}); setEditing(false); }}>Cancel</Btn>
                    <Btn kind="submit" loading={saving} onClick={save} data-shortcut="submit">Save Changes</Btn>
                  </>
                ) : (
                  <Btn kind="primary" onClick={() => setEditing(true)}>Edit</Btn>
                )}
              </div>
            )}
          </>
        )}

        {tab === "documents" && (
          <div className="space-y-3">
            <Section title="Joining documents" bodyClass="">
              <GridTable
                rowKey="docType"
                columns={[
                  { key: "sl", header: "Sl", width: 40, align: "center", render: (_, i) => i + 1 },
                  { key: "label", header: "Document" },
                  { key: "number", header: "Number on record", render: (r) => r.number || "-" },
                  { key: "state", header: "File", width: 110, render: (r) => r.url ? <Pill value="Done" label="On file" /> : <Pill value="Pending" label="Missing" /> },
                  {
                    key: "act", header: "", width: 190, align: "center",
                    render: (r) => (
                      <div className="flex gap-1.5 justify-center">
                        {r.url && <a href={r.url} target="_blank" rel="noreferrer"><Btn size="sm" kind="plain">View</Btn></a>}
                        {canEdit && (
                          <label className={`h-6 px-2 text-[12px] rounded-sm border inline-flex items-center cursor-pointer bg-[#7fc3d4] border-[#4d8ea3] hover:bg-[#6bb3c6] ${uploading === r.docType ? "opacity-60 pointer-events-none" : ""}`}>
                            {uploading === r.docType ? "Uploading…" : r.url ? "Replace" : "Upload"}
                            <input type="file" className="hidden" onChange={(e) => upload(e.target.files?.[0], r.docType, r.label)} />
                          </label>
                        )}
                      </div>
                    ),
                  },
                ]}
                rows={fixedDocs.map(docRow)}
              />
            </Section>
            <Section title="Other documents" bodyClass="" right={canEdit && <Btn size="sm" onClick={() => setLinkOpen(true)}>+ Add link</Btn>}>
              <GridTable
                empty="No other documents."
                columns={[
                  { key: "sl", header: "Sl", width: 40, align: "center", render: (_, i) => i + 1 },
                  { key: "name", header: "Document" },
                  { key: "url", header: "Link", render: (r) => <a href={r.url} target="_blank" rel="noreferrer" className="text-[#1f5f8b] underline break-all">{r.url}</a> },
                  {
                    key: "act", header: "", width: 90, align: "center",
                    render: (r) => canEdit && <Btn size="sm" kind="danger" onClick={() => saveDocs(docs.filter((x) => x !== r), "Document removed")}>Remove</Btn>,
                  },
                ]}
                rows={otherDocs}
              />
            </Section>
          </div>
        )}

        {tab === "performance" && (
          !perf.loaded ? <PageLoader /> : (
            <div className="space-y-3">
              {perf.score && <ScoreCard row={perf.score} title="Performance score (this month)" />}
              <FigureStrip
                items={[
                  { label: "Reviews", value: perf.reviews.length, sub: `${perf.reviews.filter((r) => r.status === "Completed").length} completed` },
                  { label: "Average rating", value: avgRating === "-" ? "-" : `${avgRating} / 5` },
                  { label: "On PIP", value: perf.reviews.some((r) => r.pip_active) ? "Yes" : "No", tone: perf.reviews.some((r) => r.pip_active) ? "text-red-600" : undefined },
                  { label: "Open discipline cases", value: perf.cases.filter((c) => c.status !== "Resolved").length, tone: perf.cases.some((c) => c.status !== "Resolved") ? "text-red-600" : undefined },
                ]}
              />
              <Section title="Performance reviews" bodyClass="" right={canEdit && <Btn size="sm" onClick={() => setReviewOpen(true)}>+ Add review</Btn>}>
                <GridTable
                  empty="No reviews yet."
                  columns={[
                    { key: "cycle_name", header: "Cycle" },
                    { key: "rating", header: "Rating", width: 80, align: "center", render: (r) => r.rating ? `${r.rating} / 5` : "-" },
                    { key: "goals_completion_pct", header: "Goals done", width: 100, align: "center", render: (r) => r.goals_completion_pct != null ? `${r.goals_completion_pct}%` : "-" },
                    { key: "status", header: "Status", width: 110, render: (r) => <>{<Pill value={r.status} />}{r.pip_active && <span className="ml-1"><Pill value="Overdue" label="PIP" /></span>}</> },
                    { key: "notes", header: "Notes" },
                    { key: "next_review_date", header: "Next review", width: 120, render: (r) => fmtDate(r.next_review_date) },
                    { key: "created_at", header: "Added", width: 120, render: (r) => fmtDate(r.created_at?.slice(0, 10)) },
                  ]}
                  rows={perf.reviews}
                />
              </Section>
              <Section title="Discipline cases" bodyClass="" right={canEdit && <Btn size="sm" onClick={() => setCaseOpen(true)}>+ Add case</Btn>}>
                <GridTable
                  empty="No discipline cases."
                  columns={[
                    { key: "incident_date", header: "Date", width: 120, render: (r) => fmtDate(r.incident_date) },
                    { key: "incident_type", header: "Incident" },
                    { key: "severity", header: "Severity", width: 90 },
                    { key: "description", header: "Description" },
                    { key: "action_taken", header: "Action taken" },
                    { key: "status", header: "Status", width: 110, render: (r) => <Pill value={r.status === "Resolved" ? "Done" : "Pending"} label={r.status} /> },
                  ]}
                  rows={perf.cases}
                />
              </Section>
            </div>
          )
        )}

        {tab === "history" && (
          <div className="space-y-3">
            <Section title="Letters" bodyClass="">
              <GridTable
                empty="No letters for this employee."
                onRowClick={payroll ? (l) => router.push(letterPath(l)) : undefined}
                columns={[
                  { key: "ref_no", header: "Ref No", width: 160 },
                  { key: "letter_type", header: "Letter", render: (l) => LETTER_TYPES[l.letter_type]?.label || l.letter_type },
                  { key: "letter_date", header: "Date", width: 130, render: (l) => fmtDate(l.letter_date) },
                  { key: "status", header: "Status", width: 110, render: (l) => <Pill value={l.status} /> },
                ]}
                rows={emp.letters || []}
              />
            </Section>
            {payroll && (status !== "Active" || ex) ? (
              <div className="flex flex-wrap gap-2">
                {["relieving", "experience"].map((t) => (
                  <Btn key={t} kind="plain" size="sm" onClick={() => router.push(`/hr-management/employee/fnf/letter/new?type=${t}&employee=${emp.id}`)}>
                    + {LETTER_TYPES[t].label}
                  </Btn>
                ))}
              </div>
            ) : null}
            <Section title="Onboarding & exit">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-4 gap-y-0.5">
                <Field label="Onboarding">
                  <div className="flex items-center gap-2 px-1 text-[13px]">
                    {ob ? <><Pill value={ob.pct === 100 ? "Completed" : "In Progress"} /> {ob.done} of {ob.total} tasks done</> : "Not started"}
                  </div>
                </Field>
                <Field label="Exit">
                  <div className="flex items-center gap-2 px-1 text-[13px]">
                    {ex ? <><Pill value={ex.status} /> {ex.exit_no} · {ex.exit_type} · LWD {fmtDate(ex.last_working_day)}</> : "-"}
                  </div>
                </Field>
              </div>
            </Section>
          </div>
        )}
      </div>

      <HrDialog
        open={loginOpen}
        onClose={() => setLoginOpen(false)}
        title={`ERP login — ${emp.full_name}`}
        footer={<>
          <Btn kind="plain" onClick={() => setLoginOpen(false)}>Close</Btn>
          {emp.login && <Btn kind="danger" loading={loginBusy} onClick={() => saveLogin(null)}>Remove Link</Btn>}
          <Btn kind="submit" loading={loginBusy} disabled={!loginPick} onClick={() => saveLogin(Number(loginPick))}>Link Login</Btn>
        </>}
      >
        <Field label="Linked now"><div className="px-1 text-[13px]">{emp.login ? `${emp.login.username} (${emp.login.emp_code || "-"}, ${emp.login.email})` : "No login"}</div></Field>
        <Field label="Link to">
          <SelectInput value={loginPick} onChange={setLoginPick} placeholder={`Login without an employee (${loginOpts.length})`}
            options={loginOpts.map((u) => ({ value: String(u.id), label: `${u.username} — ${u.emp_code || "no code"}, ${u.email}${u.is_active ? "" : " [suspended]"}` }))} />
        </Field>
        <Notice tone="info">
          Removing the link keeps both: the employee stays in HR and the login keeps working, just without attendance, leave and payslips.
          To make a new login for this employee use Settings › User ID &amp; Password › + Add User and pick them from the employee directory.
        </Notice>
      </HrDialog>

      <HrDialog
        open={linkOpen}
        onClose={() => setLinkOpen(false)}
        title="Add document link"
        footer={<><Btn kind="plain" onClick={() => setLinkOpen(false)}>Close</Btn><Btn kind="submit" onClick={addLink} data-shortcut="submit">Add</Btn></>}
      >
        <Field label="Document name" required><TextInput value={link.name} onChange={(v) => setLink((l) => ({ ...l, name: v }))} /></Field>
        <Field label="Link (URL)" required><TextInput value={link.url} onChange={(v) => setLink((l) => ({ ...l, url: v }))} placeholder="https://" /></Field>
      </HrDialog>

      <HrDialog
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        title="Add performance review"
        footer={<><Btn kind="plain" onClick={() => setReviewOpen(false)}>Close</Btn><Btn kind="submit" loading={savingPerf} onClick={saveReview} data-shortcut="submit">Save review</Btn></>}
      >
        <Field label="Cycle" required><TextInput value={review.cycle_name} onChange={(v) => setReview((r) => ({ ...r, cycle_name: v }))} placeholder="e.g. FY 2026-27 H1" /></Field>
        <Field label="Rating (1–5)"><TextInput type="number" min={1} max={5} step={0.5} value={review.rating} onChange={(v) => setReview((r) => ({ ...r, rating: v }))} /></Field>
        <Field label="Goals done (%)"><TextInput type="number" min={0} max={100} value={review.goals_completion_pct} onChange={(v) => setReview((r) => ({ ...r, goals_completion_pct: v }))} /></Field>
        <Field label="Status"><SelectInput value={review.status} onChange={(v) => setReview((r) => ({ ...r, status: v }))} options={["Pending", "Completed", "Overdue"]} /></Field>
        <Field label="Next review"><TextInput type="date" value={review.next_review_date} onChange={(v) => setReview((r) => ({ ...r, next_review_date: v }))} /></Field>
        <Field label="On PIP">
          <label className="flex items-center gap-2 px-2 h-[30px] text-sm"><input type="checkbox" className="accent-[#3b6ea5] w-4 h-4" checked={review.pip_active} onChange={(e) => setReview((r) => ({ ...r, pip_active: e.target.checked }))} /> Performance improvement plan</label>
        </Field>
        <Field label="Notes"><TextArea value={review.notes} onChange={(v) => setReview((r) => ({ ...r, notes: v }))} rows={3} /></Field>
      </HrDialog>

      <HrDialog
        open={caseOpen}
        onClose={() => setCaseOpen(false)}
        title="Add discipline case"
        footer={<><Btn kind="plain" onClick={() => setCaseOpen(false)}>Close</Btn><Btn kind="submit" loading={savingPerf} onClick={saveCase} data-shortcut="submit">Save case</Btn></>}
      >
        <Field label="Incident" required><TextInput value={disc.incident_type} onChange={(v) => setDisc((d) => ({ ...d, incident_type: v }))} placeholder="e.g. Unauthorised absence" /></Field>
        <Field label="Date"><TextInput type="date" value={disc.incident_date} onChange={(v) => setDisc((d) => ({ ...d, incident_date: v }))} /></Field>
        <Field label="Severity"><SelectInput value={disc.severity} onChange={(v) => setDisc((d) => ({ ...d, severity: v }))} options={["Low", "Medium", "High", "Critical"]} /></Field>
        <Field label="Status"><SelectInput value={disc.status} onChange={(v) => setDisc((d) => ({ ...d, status: v }))} options={["Active", "Resolved", "PIP Active"]} /></Field>
        <Field label="Description"><TextArea value={disc.description} onChange={(v) => setDisc((d) => ({ ...d, description: v }))} rows={3} /></Field>
        <Field label="Action taken"><TextInput value={disc.action_taken} onChange={(v) => setDisc((d) => ({ ...d, action_taken: v }))} /></Field>
      </HrDialog>
    </HeaderWrapper>
  );
}
