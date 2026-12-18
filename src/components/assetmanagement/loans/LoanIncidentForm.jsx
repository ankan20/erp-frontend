"use client";

// Loan Incident — the borrower reports a borrowed asset damaged or lost.
// Raised by the borrower, approved on the LENDER's path (am_loan_incident),
// because the lender carries the loss.
//   DAMAGED → moves to Damaged at the borrower; it still has to come back.
//   LOST    → WRITE_OFF (loan closes for that qty; responsibility on borrower)
//             or REPLACE (stays outstanding; borrower returns an equivalent).

import DateField from "@/components/common/DateField";
import QtyInput from "@/components/common/QtyInput";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { apiRequest } from "@/lib/apiClient";
import { todayIST } from "@/lib/planning";
import { AM, AM_PATHS, Btn, Pill, STATUS_STYLE, inputCls, num, qty, useProjectCode } from "@/lib/assetMgmt";

const API = AM.LOAN_INCIDENT;
const Field = ({ label, children }) => (
  <div className="space-y-1">
    <label className="block text-[11px] font-semibold uppercase text-gray-500">{label}</label>
    {children}
  </div>
);

export default function LoanIncidentForm({ id, mode, canEdit, onChanged }) {
  const router = useRouter();
  const projectCode = useProjectCode();
  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(!id);
  const [loans, setLoans] = useState([]);
  const [loanLines, setLoanLines] = useState([]);
  const [f, setF] = useState({ loanId: "", loanLineId: "", kind: "DAMAGED", resolution: "RETURN_DAMAGED", qty: "",
    incidentDate: todayIST(), remarks: "" });

  const status = doc?.workflowStatus || "Draft";
  const editable = canEdit && (!doc || ["Draft", "Reback"].includes(status));
  const disabled = !editable || !editing || busy;
  const line = useMemo(() => loanLines.find((l) => String(l.id) === String(f.loanLineId)), [loanLines, f.loanLineId]);
  const set = (patch) => setF((x) => ({ ...x, ...patch }));

  const loadLines = async (lid) => {
    if (!lid) { setLoanLines([]); return; }
    try {
      const r = await apiRequest({ url: `${AM.LOANS}/${lid}` });
      // item loan lines are repaid in kind (Loan Return), never raised as incidents
      setLoanLines((r.data?.lines || []).filter((l) => !l.isItem && (l.outstanding > 0 || String(l.id) === String(f.loanLineId))));
    } catch (e) {
      toast.error(e.message || "Could not load the loan");
    }
  };

  const load = async () => {
    setLoading(true);
    try {
      if (!id) {
        const r = await apiRequest({ url: `${AM.LOANS}?projectCode=${projectCode}&role=borrower` });
        setLoans((r.data || []).filter((l) => l.outstanding > 0 && ["OPEN", "PARTIALLY_RETURNED"].includes(l.status)));
        const pre = new URLSearchParams(window.location.search).get("loanId") || "";
        if (pre) { set({ loanId: pre }); await loadLines(pre); }
        return;
      }
      const r = await apiRequest({ url: `${API.GET_BY_ID}${id}` });
      const d = r.data;
      setDoc(d);
      setF({ loanId: String(d.loanId), loanLineId: String(d.loanLineId), kind: d.kind, resolution: d.resolution,
        qty: String(d.qty), incidentDate: d.incidentDate || "", remarks: d.remarks || "" });
      if (["Draft", "Reback"].includes(d.workflowStatus)) await loadLines(d.loanId);
      setEditing(false);
    } catch (e) {
      toast.error(e.message || "Failed to load");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { if (projectCode) load(); }, [id, projectCode]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (fn, ok) => {
    setBusy(true);
    try {
      const r = await fn();
      toast.success(r?.message || ok);
      return r;
    } catch (e) {
      toast.error(e.message || "Something went wrong");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!f.loanId || !f.loanLineId) return toast.error("Pick the loan and the asset");
    if (!line?.unitId && !(num(f.qty) > 0)) return toast.error("Quantity");
    if (!f.remarks.trim()) return toast.error("Describe what happened");
    const p = { projectCode, loanId: Number(f.loanId), loanLineId: Number(f.loanLineId), kind: f.kind,
      resolution: f.resolution, qty: line?.unitId ? 1 : num(f.qty), incidentDate: f.incidentDate, remarks: f.remarks };
    if (!id) {
      const r = await run(() => apiRequest({ url: API.CREATE, method: "POST", data: p }), "Saved as Draft");
      if (r?.data?.id) router.replace(`${AM_PATHS.INCIDENTS}/${r.data.id}`);
      return;
    }
    const r = await run(() => apiRequest({ url: `${API.UPDATE}${id}`, method: "PUT", data: p }), "Saved");
    if (r) load();
  };

  const submit = async () => {
    if (!window.confirm("Submit? It goes to the lending project's approvers.")) return;
    const r = await run(() => apiRequest({ url: `${API.SUBMIT}${id}`, method: "POST" }), "Submitted");
    if (r) { load(); onChanged?.(); }
  };

  const remove = async () => {
    if (!window.confirm("Cancel this Draft?")) return;
    const r = await run(() => apiRequest({ url: `${API.DELETE}${id}`, method: "DELETE" }), "Cancelled");
    if (r) router.replace(AM_PATHS.INCIDENTS);
  };

  if (loading) return <div className="flex h-[300px] items-center justify-center"><EdoxMark size={32} /></div>;

  const effect = f.kind === "DAMAGED"
    ? "Moves to Damaged at our site. It still has to be returned (as damaged) or replaced."
    : f.resolution === "WRITE_OFF"
      ? "Written off: the loan closes for this quantity. Responsibility is recorded against our project."
      : "Stays outstanding: we owe the lender an equivalent — raise a Loan Return (equivalent) when we have one.";

  return (
    <div className="space-y-3 p-3">
      <div className="grid gap-4 rounded border border-gray-200 bg-white p-3 md:grid-cols-[1fr_1fr_auto]">
        <div className="space-y-2">
          <Field label="Loan">
            {id ? (
              <Link className="text-[13px] font-semibold text-blue-700 hover:underline" href={`${AM_PATHS.LOANS}/${doc.loanId}`}>
                {doc.loanNo}
              </Link>
            ) : (
              <select className={inputCls} value={f.loanId} disabled={disabled} aria-label="Loan"
                onChange={(e) => { set({ loanId: e.target.value, loanLineId: "" }); loadLines(e.target.value); }}>
                <option value="">Pick a borrowed loan…</option>
                {loans.map((l) => (
                  <option key={l.id} value={l.id}>{l.loanNo} · from {l.lenderProjectCode} · {l.assets}</option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Asset">
            {disabled ? (
              <div className="text-[13px]">{doc?.assetCode} {doc?.assetName} · {doc?.unitTag || doc?.batchNo}</div>
            ) : (
              <select className={inputCls} value={f.loanLineId} aria-label="Asset"
                onChange={(e) => set({ loanLineId: e.target.value, qty: "" })}>
                <option value="">Pick…</option>
                {loanLines.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.assetCode} {l.assetName} · {l.unitTag || l.batchNo} · {qty(l.outstanding)} with us
                  </option>
                ))}
              </select>
            )}
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Date">
              <DateField className={inputCls} value={f.incidentDate} disabled={disabled}
                onChange={(e) => set({ incidentDate: e.target.value })} />
            </Field>
            <Field label="Qty">
              <QtyInput min="0" className={`${inputCls} text-right`} aria-label="Qty"
                disabled={disabled || !!line?.unitId} value={line?.unitId ? "1" : f.qty}
                onChange={(e) => set({ qty: e.target.value })} />
            </Field>
          </div>
        </div>
        <div className="space-y-2">
          <Field label="What happened">
            <div className="flex gap-4 text-[13px]">
              {["DAMAGED", "LOST"].map((k) => (
                <label key={k} className="flex items-center gap-1">
                  <input type="radio" name="kind" disabled={disabled} checked={f.kind === k}
                    onChange={() => set({ kind: k, resolution: k === "DAMAGED" ? "RETURN_DAMAGED" : "WRITE_OFF" })} />
                  {k === "DAMAGED" ? "Damaged" : "Lost"}
                </label>
              ))}
            </div>
          </Field>
          {f.kind === "LOST" && (
            <Field label="Settle by">
              <div className="flex gap-4 text-[13px]">
                {[["WRITE_OFF", "Write off"], ["REPLACE", "We will replace it"]].map(([k, t]) => (
                  <label key={k} className="flex items-center gap-1">
                    <input type="radio" name="res" disabled={disabled} checked={f.resolution === k}
                      onChange={() => set({ resolution: k })} />
                    {t}
                  </label>
                ))}
              </div>
            </Field>
          )}
          <div className="rounded bg-amber-50 px-2 py-1 text-[12px] text-amber-900">{effect}</div>
          <Field label="Remarks (required)">
            <textarea className={`${inputCls} h-[64px] py-1`} value={f.remarks} disabled={disabled} maxLength={1000}
              placeholder="How / where it happened" onChange={(e) => set({ remarks: e.target.value })} />
          </Field>
        </div>
        <div className="min-w-[200px] space-y-1 text-[13px]">
          <div><span className="text-gray-500">Incident No:</span> <b>{doc?.incidentNo || "[Auto]"}</b></div>
          <div><span className="text-gray-500">Status:</span> <Pill text={status} cls={STATUS_STYLE(status)} /></div>
          {doc && <div><span className="text-gray-500">Approvers:</span> {doc.lenderProjectCode} (lender)</div>}
        </div>
      </div>

      {mode !== "view" && mode !== "approver" && canEdit && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {doc && editable && !editing && <Btn kind="ghost" onClick={() => setEditing(true)} disabled={busy}>Edit</Btn>}
          {doc && editable && editing && <Btn kind="ghost" onClick={load} disabled={busy}>Cancel</Btn>}
          {doc?.workflowStatus === "Draft" && !doc?.submittedAt && !editing && (
            <Btn kind="danger" onClick={remove} disabled={busy}>Cancel draft</Btn>
          )}
          {editable && editing && <Btn onClick={save} disabled={busy || !projectCode}>{id ? "Save" : "Save as Draft"}</Btn>}
          {doc && editable && !editing && <Btn onClick={submit} disabled={busy}>Submit</Btn>}
        </div>
      )}
    </div>
  );
}
