"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import { getPageActions } from "@/components/common/PageActionButtons";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { getPageAccess } from "@/helper/getPageAccess";
import { API_ENDPOINTS } from "@/config/api.config";
import {
  Btn, Field, HrDialog, Notice, PageLoader, ReadValue, SelectInput, Steps, TextArea, TextInput,
  fmtDate, fmtDateTime, hrCall, today,
} from "@/components/hr/common/HrKit";
import { LETTER_TYPES, LetterBody } from "./letterConfig";
import { printPage } from "@/lib/printPreview";

const L = API_ENDPOINTS.HR.LETTERS;

export default function LetterEditor({ type: typeProp, id }) {
  const router = useRouter();
  const params = useSearchParams();
  const [letter, setLetter] = useState(null);
  const type = letter?.letter_type || typeProp || params.get("type") || "offer";
  const cfg = LETTER_TYPES[type] || LETTER_TYPES.offer;
  const access = getPageAccess({ pageCode: cfg.pageCode, pageType: id ? "EDIT" : "ADD" });

  const [loading, setLoading] = useState(true);
  const [sources, setSources] = useState([]);
  const [source, setSource] = useState(null); // {kind, id}
  const [details, setDetails] = useState({});
  const [letterDate, setLetterDate] = useState(today());
  const [company, setCompany] = useState({});
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState("");
  const [dialog, setDialog] = useState(null); // "decline" | "cancel" | "accept"
  const [dlg, setDlg] = useState({ reason: "", remarks: "" });

  const editable = !id || letter?.status === "Draft";
  const canEdit = access.canEdit !== false && access.allowed && !access.disabled;

  // ─── load ─────────────────────────────────────────────────────
  const loadLetter = useCallback(async () => {
    const r = await hrCall({ url: `${L.BASE}${id}`, method: "GET" });
    if (r?.data) {
      setLetter(r.data);
      setDetails(r.data.details || {});
      setLetterDate(r.data.letter_date || today());
      setCompany(r.data.company || {});
    }
    setLoading(false);
  }, [id]);

  const pick = useCallback(async (kind, pid) => {
    if (!kind || !pid) return;
    setSource({ kind, id: Number(pid) });
    const r = await hrCall({ url: L.PREFILL, method: "GET", params: { type, [`${kind}_id`]: pid } });
    if (r?.data) {
      const { _company, ...rest } = r.data;
      setDetails(rest);
      setCompany(_company || {});
      setErrors({});
    }
  }, [type]);

  useEffect(() => {
    if (!access.allowed) return;
    if (id) {
       
      loadLetter();
      return;
    }
    (async () => {
      const r = await hrCall({ url: L.SOURCES, method: "GET", params: { type } });
      setSources(r?.data || []);
      const c = params.get("candidate");
      const e = params.get("employee");
      if (c) await pick("candidate", c);
      else if (e) await pick("employee", e);
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, access.allowed, type]);

  // ─── helpers ──────────────────────────────────────────────────
  const set = (k) => (val) => {
    setDetails((d) => ({ ...d, [k]: val }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: false }));
  };

  const monthlyParts = useMemo(
    () => ["basic_monthly", "hra_monthly", "special_allowance", "other_allowances"].reduce((s, k) => s + (Number(details[k]) || 0), 0),
    [details],
  );
  const ctcGap = type === "appointment" && details.ctc_annual ? Number(details.ctc_annual) - monthlyParts * 12 : null;

  const requiredMissing = () => {
    const miss = {};
    cfg.sections.forEach((s) => s.fields.forEach((f) => {
      if (f.required && (details[f.key] === undefined || details[f.key] === null || details[f.key] === "")) miss[f.key] = true;
    }));
    return miss;
  };

  // ─── actions ──────────────────────────────────────────────────
  const saveDraft = async () => {
    if (!id && !source) return toast.error(`Select the ${cfg.sourceLabel.toLowerCase()} first`);
    setBusy("save");
    if (id) {
      const r = await hrCall({ url: `${L.BASE}${id}`, method: "PUT", data: { details, letter_date: letterDate } }, { success: true });
      if (r?.data) setLetter((l) => ({ ...l, ...r.data }));
      setBusy("");
      return r;
    }
    const r = await hrCall(
      { url: L.CREATE, method: "POST", data: { letter_type: type, [`${source.kind}_id`]: source.id, details, letter_date: letterDate } },
      { success: true },
    );
    setBusy("");
    if (r?.data?.id) router.replace(`${cfg.base}/${r.data.id}`);
    return r;
  };

  const issue = async () => {
    const miss = requiredMissing();
    if (Object.keys(miss).length) {
      setErrors(miss);
      return toast.error("Fill the fields marked in red before issuing");
    }
    if (ctcGap !== null && ctcGap < -0.5) return toast.error("Monthly salary × 12 is more than the annual CTC");
    // save any changes first
    if (!id) {
      const r = await saveDraft();
      if (!r?.data?.id) return;
      setBusy("issue");
      const ir = await hrCall({ url: `${L.BASE}${r.data.id}/issue`, method: "POST" }, { success: true });
      setBusy("");
      if (ir) router.replace(`${cfg.base}/${r.data.id}`);
      return;
    }
    setBusy("issue");
    const s = await hrCall({ url: `${L.BASE}${id}`, method: "PUT", data: { details, letter_date: letterDate } });
    if (s) {
      const r = await hrCall({ url: `${L.BASE}${id}/issue`, method: "POST" }, { success: true });
      if (r) await loadLetter();
    }
    setBusy("");
  };

  const doDialog = async () => {
    setBusy("dialog");
    let r;
    if (dialog === "cancel") {
      r = await hrCall({ url: `${L.BASE}${id}/cancel`, method: "POST", data: { remarks: dlg.remarks } }, { success: true });
    } else {
      r = await hrCall(
        { url: `${L.BASE}${id}/respond`, method: "POST", data: { response: dialog === "accept" ? "Accepted" : "Declined", reason: dlg.reason, remarks: dlg.remarks } },
        { success: true },
      );
    }
    setBusy("");
    if (r) {
      setDialog(null);
      setDlg({ reason: "", remarks: "" });
      loadLetter();
    }
  };

  const actions = getPageActions({
    router,
    onPrint: letter?.print_uuid ? printPage(`/print/hr-letter/${letter.print_uuid}`) : undefined,
    onDownload: letter?.print_uuid ? printPage(`/print/hr-letter/${letter.print_uuid}`) : undefined,
  });

  if (!access.allowed) return <PageNotAvailable />;
  if (loading) return <PageLoader />;
  if (id && !letter) return <HeaderWrapper header={<PageHeader actions={actions} />}><div className="p-3 text-sm">Letter not found.</div></HeaderWrapper>;

  const status = letter?.status || "New";
  const steps = cfg.respond ? ["Draft", "Issued", status === "Declined" ? "Declined" : "Accepted"] : ["Draft", "Issued"];
  const stepNow = status === "New" ? "Draft" : status === "Cancelled" ? null : status;
  const ready = sources.filter((s) => !s.blocked);

  return (
    <HeaderWrapper header={<PageHeader actions={actions} />}>
      <div className="p-3 space-y-3">
        {/* status line */}
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[15px] font-semibold">{cfg.label}{letter?.ref_no ? ` · ${letter.ref_no}` : " · New"}</span>
          {stepNow && <Steps steps={steps} current={stepNow} failed={status === "Declined"} />}
          {status === "Cancelled" && <span className="text-red-600 font-semibold text-sm">Cancelled</span>}
        </div>
        {letter && (
          <div className="space-y-1">
            {status === "Draft" && <Notice tone="warn">Draft — not yet given to {letter.name || "the person"}. Check the letter on the right, then press <b>Issue Letter</b>.</Notice>}
            {status === "Issued" && cfg.respond && (
              <Notice>
                Issued {fmtDateTime(letter.issued_at)} by {letter.issued_by || "-"}.
                {type === "offer" && letter.valid_till ? <> Waiting for the reply by <b>{fmtDate(letter.valid_till)}</b>.</> : " Waiting for the signed copy."}
              </Notice>
            )}
            {status === "Issued" && !cfg.respond && <Notice tone="ok">Issued {fmtDateTime(letter.issued_at)} by {letter.issued_by || "-"}.</Notice>}
            {status === "Accepted" && (
              <Notice tone="ok">
                Accepted on {fmtDateTime(letter.responded_at)}{letter.response_remarks ? ` — ${letter.response_remarks}` : ""}.
                {type === "offer" && <> Next: prepare the <b>appointment letter</b>.</>}
                {type === "appointment" && letter.candidate_stage === "Offer" && <> Next: press <b>Mark Joined</b> in <button type="button" className="text-[#1f5f8b] underline cursor-pointer" onClick={() => router.push("/hr-management/employee/onboarding")}>Onboarding</button> when they join.</>}
              </Notice>
            )}
            {status === "Declined" && <Notice tone="error">Declined on {fmtDateTime(letter.responded_at)}{letter.response_remarks ? ` — ${letter.response_remarks}` : ""}.</Notice>}
            {status === "Cancelled" && <Notice tone="error">Cancelled{letter.response_remarks ? ` — ${letter.response_remarks}` : ""}.</Notice>}
            {letter.history?.length > 0 && (
              <div className="text-[12px] text-gray-600">
                Earlier letters for this person:{" "}
                {letter.history.map((h, i) => (
                  <span key={h.id}>
                    {i ? ", " : ""}
                    <button type="button" className="text-[#1f5f8b] underline" onClick={() => router.push(`${cfg.base}/${h.id}`)}>{h.ref_no}</button> ({h.status})
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="md:flex gap-3 items-start">
          {/* LEFT: fields */}
          <div className="w-full md:w-[430px] shrink-0 bg-[#f7f7f7] space-y-3">
            <div className="space-y-0.5">
              <Field label={cfg.sourceLabel} required>
                {id ? (
                  <ReadValue>{letter?.name}{letter?.emp_code ? ` (${letter.emp_code})` : ""}</ReadValue>
                ) : (
                  <SelectInput
                    value={source ? `${source.kind}:${source.id}` : ""}
                    onChange={(v) => { const [k, i] = v.split(":"); pick(k, i); }}
                    placeholder={ready.length ? `Select ${cfg.sourceLabel.toLowerCase()}` : "Nobody is ready for this letter"}
                    options={ready.map((s) => ({ value: `${s.kind}:${s.id}`, label: `${s.name}${s.sub ? ` — ${s.sub}` : ""}${s.kind === "employee" && type === "appointment" ? " (employee)" : ""}` }))}
                  />
                )}
              </Field>
              <Field label="Ref No"><ReadValue>{letter?.ref_no || "Given on save"}</ReadValue></Field>
              <Field label="Letter date" required>
                <TextInput type="date" value={letterDate} onChange={setLetterDate} disabled={!editable || !canEdit} />
              </Field>
            </div>

            {cfg.sections.map((sec) => (
              <div key={sec.title}>
                <div className="text-[12px] font-bold uppercase tracking-wide text-[#1f4e79] border-b border-[#b5b5b5] mb-1 pb-0.5">{sec.title}</div>
                <div className="space-y-0.5">
                  {sec.fields.map((f) => {
                    const dis = !editable || !canEdit;
                    let ctl;
                    if (f.type === "area") ctl = <TextArea value={details[f.key]} onChange={set(f.key)} disabled={dis} />;
                    else if (f.type === "select") ctl = <SelectInput value={details[f.key]} onChange={set(f.key)} options={f.options} disabled={dis} error={errors[f.key]} />;
                    else ctl = <TextInput type={f.type === "date" ? "date" : f.type === "number" ? "number" : "text"} value={details[f.key]} onChange={set(f.key)} disabled={dis} error={errors[f.key]} />;
                    return <Field key={f.key} label={f.label} required={f.required} hint={f.hint}>{ctl}</Field>;
                  })}
                </div>
                {sec.title.startsWith("Salary") && (
                  <div className={`text-[12px] mt-1 px-1 ${ctcGap !== null && ctcGap < -0.5 ? "text-red-600 font-semibold" : "text-gray-600"}`}>
                    Gross ₹{monthlyParts.toLocaleString("en-IN")} / month = ₹{(monthlyParts * 12).toLocaleString("en-IN")} / year
                    {ctcGap !== null && (ctcGap >= 0.5
                      ? ` · ₹${ctcGap.toLocaleString("en-IN")} of CTC is outside monthly pay (PF, bonus …)`
                      : ctcGap < -0.5 ? " · more than the annual CTC" : " · matches CTC")}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="hidden md:block w-px self-stretch bg-sky-300" />

          {/* RIGHT: letter */}
          <div className="flex-1 min-w-0">
            <div className="border border-[#b5b5b5] bg-[#e8f0df] px-2 py-1 font-bold text-[14px] uppercase tracking-wide">Letter preview</div>
            <div className="border border-t-0 border-[#b5b5b5] bg-[#ececec] p-4 overflow-auto">
              <div className="bg-white mx-auto shadow-sm px-12 py-10 max-w-[794px] min-h-[1000px]">
                <LetterBody type={type} d={details} refNo={letter?.ref_no} letterDate={letterDate} company={company} draft={status === "Draft" || status === "New"} />
              </div>
            </div>
          </div>
        </div>

        {/* buttons */}
        {canEdit && status !== "Cancelled" && (
          <div className="flex flex-wrap justify-end gap-3 pt-2 border-t border-[#d0d0d0]">
            {editable && <Btn kind="draft" loading={busy === "save"} onClick={saveDraft}>Save as Draft</Btn>}
            {editable && <Btn kind="submit" loading={busy === "issue"} onClick={issue} data-shortcut="submit">Issue Letter</Btn>}
            {status === "Issued" && cfg.respond && (
              <>
                <Btn kind="approve" onClick={() => setDialog("accept")}>Record Acceptance</Btn>
                <Btn kind="danger" onClick={() => setDialog("decline")}>Record Decline</Btn>
              </>
            )}
            {["Draft", "Issued", "Accepted"].includes(status) && letter && !(letter.candidate_stage === "Joined" && status === "Accepted") && (
              <Btn kind="plain" onClick={() => setDialog("cancel")}>{status === "Draft" ? "Discard Draft" : "Cancel Letter"}</Btn>
            )}
          </div>
        )}
      </div>

      <HrDialog
        open={!!dialog}
        onClose={() => setDialog(null)}
        title={dialog === "accept" ? "Record acceptance" : dialog === "decline" ? "Record decline" : status === "Draft" ? "Discard draft" : "Cancel letter"}
        footer={
          <>
            <Btn kind="plain" onClick={() => setDialog(null)}>Close</Btn>
            <Btn kind={dialog === "accept" ? "approve" : "danger"} loading={busy === "dialog"} onClick={doDialog} data-shortcut="submit">
              {dialog === "accept" ? "Save acceptance" : dialog === "decline" ? "Save decline" : "Confirm"}
            </Btn>
          </>
        }
      >
        {dialog === "accept" && (
          <p className="text-[13px]">{letter?.name} has accepted {letter?.ref_no}{letter?.date_of_joining ? `, joining on ${fmtDate(letter.date_of_joining)}` : ""}. Keep the signed copy on file.</p>
        )}
        {dialog === "decline" && type === "offer" && (
          <Field label="Reason" required>
            <SelectInput value={dlg.reason} onChange={(v) => setDlg((d) => ({ ...d, reason: v }))} options={letter?.decline_reasons || []} />
          </Field>
        )}
        {dialog === "decline" && type === "offer" && (
          <p className="text-[12px] text-gray-600">The candidate will move to <b>Offer Declined</b> in Recruitment.</p>
        )}
        {dialog === "cancel" && status !== "Draft" && (
          <p className="text-[12px] text-gray-600">The letter stays on record as cancelled. You can then make a new one for this person.</p>
        )}
        <Field label={dialog === "cancel" && status !== "Draft" ? "Why cancelled" : "Remarks"} required={dialog === "cancel" && status !== "Draft"}>
          <TextArea value={dlg.remarks} onChange={(v) => setDlg((d) => ({ ...d, remarks: v }))} />
        </Field>
      </HrDialog>
    </HeaderWrapper>
  );
}
