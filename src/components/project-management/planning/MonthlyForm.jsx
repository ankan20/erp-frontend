"use client";

// Monthly Plan: the month's target qty for each live L1 activity.
// New plan → pick the month → rows come pre-filled with a catch-up suggestion
// (plan due by month end minus what is already done). Draft → Submit → approval.

import QtyInput from "@/components/common/QtyInput";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { apiRequest } from "@/lib/apiClient";
import { formatAmount } from "@/helper/numberFormatter";
import {
  PLAN, PLAN_PATHS, useProjectCode, STATUS_STYLE, Pill, Bar, Btn, qty, pct, num, thisMonth, monthLabel,
  inputCls, thCls, tdCls,
} from "@/lib/planning";

export default function MonthlyForm({ id, mode, canEdit, onChanged }) {
  const router = useRouter();
  const projectCode = useProjectCode();
  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(!!id);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(!id);
  const [month, setMonth] = useState(thisMonth());
  const [rows, setRows] = useState([]);
  const [remarks, setRemarks] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [existing, setExisting] = useState(null);
  const [prefillErr, setPrefillErr] = useState("");

  const status = doc?.workflowStatus || "Draft";
  const editable = canEdit && (!doc || ["Draft", "Reback"].includes(status));
  const disabled = !editable || !editing || busy;

  const prefill = async (m, targets) => {
    setPrefillErr("");
    try {
      const r = await apiRequest({ url: `${PLAN.MONTHLY.PREFILL}?projectCode=${projectCode}&month=${m}` });
      setExisting(targets ? null : r.data.existingId ? { id: r.data.existingId, no: r.data.existingNo } : null);
      setRows(r.data.rows.map((x) => {
        const t = targets ? targets[x.activityKey] : undefined;
        return {
          ...x,
          targetQty: targets ? (t ?? "") : (x.inWindow || x.behind) && x.suggestedQty > 0 ? x.suggestedQty : "",
          remarks: "",
        };
      }));
    } catch (e) {
      setRows([]);
      setPrefillErr(e.message || "Could not load activities");
    }
  };

  const load = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const r = await apiRequest({ url: `${PLAN.MONTHLY.GET_BY_ID}${id}` });
      setDoc(r.data);
      setMonth(r.data.month);
      setRemarks(r.data.remarks || "");
      setRows(r.data.items.map((it) => ({ ...it })));
      setEditing(false);
    } catch (e) {
      toast.error(e.message || "Could not load the plan");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!id && projectCode) prefill(month); }, [id, projectCode, month]); // eslint-disable-line react-hooks/exhaustive-deps

  const startEdit = async () => {
    const targets = Object.fromEntries(rows.map((r) => [r.activityKey, r.targetQty]));
    await prefill(doc.month, targets);
    setEditing(true);
  };

  const set = (i, k, v) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

  const visible = editing && !showAll ? rows.filter((r) => r.inWindow || r.behind || num(r.targetQty)) : rows;
  const total = useMemo(
    () => rows.reduce((s, r) => s + (num(r.targetQty) || 0) * Number(r.rate || 0), 0), [rows]);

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

  const items = () => rows.filter((r) => num(r.targetQty) > 0)
    .map((r) => ({ activityKey: r.activityKey, targetQty: num(r.targetQty), remarks: r.remarks || null }));

  const save = async () => {
    if (!items().length) return toast.error("Give a target for at least one activity");
    if (!id) {
      const r = await run(() => apiRequest({ url: PLAN.MONTHLY.CREATE, method: "POST",
        data: { projectCode, month, remarks, items: items() } }), "Saved as Draft");
      if (r?.data?.id) router.replace(`${PLAN_PATHS.MONTHLY}/${r.data.id}`);
      return;
    }
    const r = await run(() => apiRequest({ url: `${PLAN.MONTHLY.UPDATE}${id}`, method: "PUT",
      data: { remarks, items: items() } }), "Saved");
    if (r) load();
  };

  const act = async (url, method, ok, confirmText, after) => {
    if (confirmText && !window.confirm(confirmText)) return;
    const r = await run(() => apiRequest({ url, method }), ok);
    if (r) after(r);
  };

  if (loading) return <div className="flex h-[300px] items-center justify-center"><EdoxMark size={32} /></div>;

  const viewing = !!doc && !editing;

  return (
    <div className="space-y-3 p-3">
      <div className="grid gap-3 rounded border border-gray-200 bg-white p-3 md:grid-cols-[220px_1fr_auto]">
        <div className="space-y-2">
          <label className="block text-[11px] font-semibold uppercase text-gray-500">Month</label>
          <input type="month" className={inputCls} value={month} disabled={!!id || busy}
            onChange={(e) => setMonth(e.target.value)} aria-label="Plan month" />
          {editing && (
            <label className="flex items-center gap-2 text-[12px] text-gray-600">
              <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
              Show every live activity
            </label>
          )}
        </div>
        <div className="space-y-2">
          <label className="block text-[11px] font-semibold uppercase text-gray-500">Remarks</label>
          <textarea className={`${inputCls} h-[58px] py-1`} value={remarks} disabled={disabled} onChange={(e) => setRemarks(e.target.value)} />
        </div>
        <div className="min-w-[220px] space-y-1 text-[13px]">
          <div><span className="text-gray-500">Plan No:</span> <b>{doc?.monthlyNo || "[Auto]"}</b>
            {doc?.revisionNo ? <span className="ml-1 text-gray-500">(R{doc.revisionNo})</span> : null}</div>
          <div><span className="text-gray-500">Status:</span> <Pill text={status} cls={STATUS_STYLE(status)} />
            {doc?.isCurrent && <span className="ml-1"><Pill text="Live" cls="bg-green-600 text-white" /></span>}</div>
          <div><span className="text-gray-500">Month:</span> {monthLabel(month)}</div>
          <div><span className="text-gray-500">Target value:</span> <b>{formatAmount(total)}</b></div>
        </div>
      </div>

      {existing && !id && (
        <div className="rounded border border-amber-200 bg-amber-50 p-2 text-[13px] text-amber-900">
          {existing.no} already plans {monthLabel(month)}.{" "}
          <button type="button" className="font-semibold underline" onClick={() => router.push(`${PLAN_PATHS.MONTHLY}/${existing.id}`)}>Open it</button>
        </div>
      )}
      {prefillErr && <div className="rounded border border-red-200 bg-red-50 p-2 text-[13px] text-red-800">{prefillErr}</div>}
      {doc?.warnings?.length > 0 && (
        <ul className="list-disc rounded border border-amber-200 bg-amber-50 py-2 pl-6 pr-2 text-[12px] text-amber-900">
          {doc.warnings.map((w) => <li key={w}>{w}</li>)}
        </ul>
      )}

      <div className="max-h-[60vh] overflow-auto rounded border border-gray-200 bg-white">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className={thCls}>Activity</th>
              <th className={thCls}>Unit</th>
              <th className={`${thCls} text-right`}>Planned (L1)</th>
              <th className={thCls}>L1 Window</th>
              {editing && <th className={`${thCls} text-right`}>Done before</th>}
              {editing && <th className={`${thCls} text-right`}>Other months</th>}
              {editing && <th className={`${thCls} text-right`}>Suggested</th>}
              <th className={`${thCls} w-[120px] text-right`}>Target</th>
              {viewing && <th className={`${thCls} text-right`}>Value</th>}
              {viewing && <th className={`${thCls} w-[150px]`}>Done this month</th>}
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => {
              const i = rows.indexOf(r);
              return (
                <tr key={r.activityKey} className={r.behind ? "bg-red-50/40" : ""}>
                  <td className={`${tdCls} min-w-[240px]`}>
                    {r.itemName}
                    {r.behind && <span className="ml-2"><Pill text="Behind plan" cls="bg-red-100 text-red-700" /></span>}
                  </td>
                  <td className={tdCls}>{r.unit}</td>
                  <td className={`${tdCls} text-right tabular-nums`}>{qty(r.plannedQty)}</td>
                  <td className={`${tdCls} whitespace-nowrap text-[12px]`}>{r.plannedStart} → {r.plannedFinish}</td>
                  {editing && <td className={`${tdCls} text-right tabular-nums`}>{qty(r.achievedBefore)}</td>}
                  {editing && <td className={`${tdCls} text-right tabular-nums`}>{qty(r.otherMonthTargets)}</td>}
                  {editing && (
                    <td className={`${tdCls} text-right tabular-nums`}>
                      <button type="button" className="text-blue-700 underline disabled:no-underline" disabled={disabled}
                        onClick={() => set(i, "targetQty", r.suggestedQty)} title="Use suggestion">{qty(r.suggestedQty)}</button>
                    </td>
                  )}
                  <td className={tdCls}>
                    <QtyInput min="0" className={`${inputCls} min-w-[90px] text-right`} disabled={disabled}
                      value={r.targetQty ?? ""} onChange={(e) => set(i, "targetQty", e.target.value)} aria-label={`Target for ${r.itemName}`} />
                  </td>
                  {viewing && <td className={`${tdCls} text-right tabular-nums`}>{formatAmount(r.targetValue || 0)}</td>}
                  {viewing && (
                    <td className={tdCls}>
                      <div className="text-[12px] tabular-nums">{qty(r.achievedInMonth)} · {pct(r.achievedPct)}</div>
                      <Bar value={r.achievedPct} />
                    </td>
                  )}
                </tr>
              );
            })}
            {!visible.length && (
              <tr><td colSpan={10} className="p-6 text-center text-[13px] text-gray-500">
                {editing ? "No activity of the live L1 Schedule falls in this month — tick “Show every live activity”." : "No targets"}
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      {mode !== "view" && mode !== "approver" && canEdit && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {doc && editable && !editing && <Btn kind="ghost" onClick={startEdit} disabled={busy}>Edit</Btn>}
          {doc && editable && editing && <Btn kind="ghost" onClick={load} disabled={busy}>Cancel</Btn>}
          {doc?.workflowStatus === "Draft" && !doc?.submittedAt && !editing && (
            <Btn kind="danger" disabled={busy} onClick={() => act(`${PLAN.MONTHLY.DELETE}${id}`, "DELETE", "Deleted",
              "Delete this Draft? This cannot be undone.", () => router.replace(PLAN_PATHS.MONTHLY))}>Delete draft</Btn>
          )}
          {editable && editing && <Btn onClick={save} disabled={busy || !!existing || !!prefillErr}>{id ? "Save" : "Save as Draft"}</Btn>}
          {doc && editable && !editing && (
            <Btn disabled={busy} onClick={() => act(`${PLAN.MONTHLY.SUBMIT}${id}`, "POST", "Submitted",
              "Submit this plan for approval? It is locked once submitted.", () => { load(); onChanged?.(); })}>Submit</Btn>
          )}
          {doc?.workflowStatus === "Approved" && doc?.isCurrent && (
            <>
              <Btn kind="ghost" onClick={() => router.push(`${PLAN_PATHS.MICRO}?month=${doc.month}`)}>Plan the weeks</Btn>
              <Btn disabled={busy} onClick={() => act(`${PLAN.MONTHLY.REVISE}${id}`, "POST", "Revision created",
                "Start a new revision? The current plan stays live until the revision is approved.",
                (r) => r?.data?.id && router.push(`${PLAN_PATHS.MONTHLY}/${r.data.id}`))}>Revise</Btn>
            </>
          )}
        </div>
      )}
    </div>
  );
}
