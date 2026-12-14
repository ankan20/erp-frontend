"use client";

// L1 Schedule: pick an Approved Sale Order, tick its lines and give each a
// planned qty, start and finish (+ location). Draft → Submit → approval path.
// Approved = locked; a change is a Revise (new revision, old one stays history).

import QtyInput from "@/components/common/QtyInput";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { EdoxMark } from "@/components/common/EdoxLoader";
import SearchableSelect from "@/components/common/SearchableSelect";
import { apiRequest } from "@/lib/apiClient";
import { formatAmount } from "@/helper/numberFormatter";
import {
  inputBase, PLAN, PLAN_PATHS, useProjectCode, STATUS_STYLE, Pill, Bar, Btn, qty, pct, num, inputCls, thCls, tdCls,
} from "@/lib/planning";

function mergeLines(soLines, activities) {
  const byKey = Object.fromEntries((activities || []).map((a) => [a.activityKey, a]));
  return soLines.map((ln) => {
    const a = byKey[ln.activityKey];
    return {
      ...ln,
      include: !!a || !activities,
      plannedQty: a ? a.plannedQty : ln.orderQty,
      plannedStart: a?.plannedStart || "",
      plannedFinish: a?.plannedFinish || "",
      location: a?.location || "",
      achievedQty: a?.achievedQty ?? null,
      achievedPct: a?.achievedPct ?? null,
    };
  });
}

export default function L1Form({ id, mode, canEdit, onChanged }) {
  const router = useRouter();
  const projectCode = useProjectCode();
  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(!!id);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(!id);
  const [soOpts, setSoOpts] = useState([]);
  const [soId, setSoId] = useState("");
  const [lines, setLines] = useState([]);
  const [title, setTitle] = useState("");
  const [remarks, setRemarks] = useState("");
  const [bulk, setBulk] = useState({ start: "", finish: "" });

  const status = doc?.workflowStatus || "Draft";
  const editable = canEdit && (!doc || ["Draft", "Reback"].includes(status));
  const disabled = !editable || !editing || busy;

  const load = async () => {
    if (!id) return;
    setLoading(true);
    try {
      const r = await apiRequest({ url: `${PLAN.L1.GET_BY_ID}${id}` });
      const d = r.data;
      setDoc(d);
      setTitle(d.title || "");
      setRemarks(d.remarks || "");
      setSoId(String(d.saleOrderId));
      let soLines = d.activities.map((a) => ({ ...a }));
      if (["Draft", "Reback"].includes(d.workflowStatus) && canEdit) {
        const so = await apiRequest({ url: `${PLAN.L1.SO_ITEMS}${d.saleOrderId}` }).catch(() => null);
        if (so?.data?.items) soLines = so.data.items;
      }
      setLines(mergeLines(soLines, d.activities));
      setEditing(false);
    } catch (e) {
      toast.error(e.message || "Could not load the L1 Schedule");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (id || !projectCode) return;
    apiRequest({ url: `${PLAN.L1.SALE_ORDERS}?projectCode=${projectCode}` })
      .then((r) => setSoOpts((r.data || []).map((s) => ({
        ...s, id: String(s.id),
        displayLabel: `${s.erpDocNumber} : ${s.orderTitle}${s.hasL1 ? "  (has L1)" : ""}`,
      }))))
      .catch(() => toast.error("Could not load sale orders"));
  }, [id, projectCode]);

  const pickSo = async (val, opt) => {
    setSoId(val || "");
    setLines([]);
    if (!val) return;
    if (opt?.hasL1) toast.warning("This sale order already has an L1 Schedule — open it from the list (or Revise it).");
    setTitle((t) => t || opt?.orderTitle || "");
    try {
      const r = await apiRequest({ url: `${PLAN.L1.SO_ITEMS}${val}` });
      setLines(mergeLines(r.data.items || [], null));
    } catch (e) {
      toast.error(e.message || "Could not load sale order lines");
    }
  };

  const set = (i, k, v) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, [k]: v } : l)));

  const applyBulk = () => {
    if (!bulk.start && !bulk.finish) return;
    setLines((ls) => ls.map((l) => (l.include ? {
      ...l, plannedStart: bulk.start || l.plannedStart, plannedFinish: bulk.finish || l.plannedFinish,
    } : l)));
  };

  const included = lines.filter((l) => l.include);
  const totals = useMemo(() => ({
    value: included.reduce((s, l) => s + Number(l.plannedQty || 0) * Number(l.rate || 0), 0),
    start: included.map((l) => l.plannedStart).filter(Boolean).sort()[0] || "",
    finish: included.map((l) => l.plannedFinish).filter(Boolean).sort().slice(-1)[0] || "",
  }), [included]);

  const payload = () => ({
    projectCode, saleOrderId: Number(soId), title, remarks,
    activities: included.map((l) => ({
      activityKey: l.activityKey, plannedQty: num(l.plannedQty) ?? 0,
      plannedStart: l.plannedStart || null, plannedFinish: l.plannedFinish || null, location: l.location || null,
    })),
  });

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
    if (!soId) return toast.error("Pick a sale order");
    if (!included.length) return toast.error("Tick at least one line");
    for (const l of included) {
      if (l.plannedStart && l.plannedFinish && l.plannedFinish < l.plannedStart)
        return toast.error(`${l.itemName}: finish is before start`);
    }
    if (!id) {
      const r = await run(() => apiRequest({ url: PLAN.L1.CREATE, method: "POST", data: payload() }), "Saved as Draft");
      if (r?.data?.id) router.replace(`${PLAN_PATHS.L1}/${r.data.id}`);
      return;
    }
    const r = await run(() => apiRequest({ url: `${PLAN.L1.UPDATE}${id}`, method: "PUT", data: payload() }), "Saved");
    if (r) load();
  };

  const submit = async () => {
    if (!window.confirm("Submit this L1 Schedule for approval? It is locked once submitted.")) return;
    const r = await run(() => apiRequest({ url: `${PLAN.L1.SUBMIT}${id}`, method: "POST" }), "Submitted");
    if (r) { load(); onChanged?.(); }
  };

  const remove = async () => {
    if (!window.confirm("Delete this Draft? This cannot be undone.")) return;
    const r = await run(() => apiRequest({ url: `${PLAN.L1.DELETE}${id}`, method: "DELETE" }), "Deleted");
    if (r) router.replace(PLAN_PATHS.L1);
  };

  const revise = async () => {
    if (!window.confirm("Start a new revision? The current L1 stays live until the revision is approved.")) return;
    const r = await run(() => apiRequest({ url: `${PLAN.L1.REVISE}${id}`, method: "POST" }), "Revision created");
    if (r?.data?.id) router.push(`${PLAN_PATHS.L1}/${r.data.id}`);
  };

  if (loading) return <div className="flex h-[300px] items-center justify-center"><EdoxMark size={32} /></div>;

  const showProgress = !!doc && !editing;

  return (
    <div className="space-y-3 p-3">
      {/* header facts */}
      <div className="grid gap-3 rounded border border-gray-200 bg-white p-3 md:grid-cols-[1fr_1fr_auto]">
        <div className="space-y-2">
          <label className="block text-[11px] font-semibold uppercase text-gray-500">Sale Order</label>
          {id ? (
            <div className="text-[13px]"><b>{doc?.saleOrderNo}</b> : {doc?.saleOrderTitle}</div>
          ) : (
            <SearchableSelect
              options={soOpts} value={soId} onChange={pickSo} placeholder="Select approved sale order…"
              labelKey="displayLabel" valueKey="id" searchKeys={["displayLabel"]}
            />
          )}
          <label className="block text-[11px] font-semibold uppercase text-gray-500">Title</label>
          <input className={inputCls} value={title} disabled={disabled} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
        </div>
        <div className="space-y-2">
          <label className="block text-[11px] font-semibold uppercase text-gray-500">Remarks</label>
          <textarea className={`${inputCls} h-[78px] py-1`} value={remarks} disabled={disabled} onChange={(e) => setRemarks(e.target.value)} />
        </div>
        <div className="min-w-[220px] space-y-1 text-[13px]">
          <div><span className="text-gray-500">L1 No:</span> <b>{doc?.l1No || "[Auto]"}</b>
            {doc?.revisionNo ? <span className="ml-1 text-gray-500">(R{doc.revisionNo})</span> : null}</div>
          <div><span className="text-gray-500">Status:</span> <Pill text={status} cls={STATUS_STYLE(status)} />
            {doc?.isCurrent && <span className="ml-1"><Pill text="Live" cls="bg-green-600 text-white" /></span>}
            {doc?.status === "Superseded" && <span className="ml-1"><Pill text="Superseded" /></span>}</div>
          <div><span className="text-gray-500">Window:</span> {totals.start || "—"} → {totals.finish || "—"}</div>
          <div><span className="text-gray-500">Planned value:</span> <b>{formatAmount(totals.value)}</b></div>
          <div><span className="text-gray-500">Activities:</span> {included.length}</div>
        </div>
      </div>

      {!disabled && lines.length > 0 && (
        <div className="flex flex-wrap items-end gap-2 rounded border border-blue-100 bg-blue-50 p-2 text-[12px]">
          <span className="font-semibold text-blue-900">Set dates on all ticked lines:</span>
          <input type="date" className={`${inputBase} w-[150px]`} value={bulk.start} onChange={(e) => setBulk((b) => ({ ...b, start: e.target.value }))} aria-label="Start for all" />
          <input type="date" className={`${inputBase} w-[150px]`} value={bulk.finish} onChange={(e) => setBulk((b) => ({ ...b, finish: e.target.value }))} aria-label="Finish for all" />
          <Btn kind="ghost" onClick={applyBulk}>Apply</Btn>
        </div>
      )}

      <div className="max-h-[60vh] overflow-auto rounded border border-gray-200 bg-white">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              {!disabled && <th className={`${thCls} w-[36px]`}>
                <input type="checkbox" aria-label="Tick all"
                  checked={lines.length > 0 && lines.every((l) => l.include)}
                  onChange={(e) => setLines((ls) => ls.map((l) => ({ ...l, include: e.target.checked })))} />
              </th>}
              <th className={thCls}>Code</th>
              <th className={thCls}>Activity (SO line)</th>
              <th className={thCls}>Unit</th>
              <th className={`${thCls} text-right`}>Order Qty</th>
              <th className={`${thCls} text-right`}>Rate</th>
              <th className={`${thCls} w-[110px] text-right`}>Planned Qty</th>
              <th className={`${thCls} w-[140px]`}>Start</th>
              <th className={`${thCls} w-[140px]`}>Finish</th>
              <th className={`${thCls} w-[150px]`}>Location</th>
              {showProgress && <th className={`${thCls} w-[130px]`}>Done</th>}
            </tr>
          </thead>
          <tbody>
            {(disabled ? included : lines).map((l) => {
              const i = lines.indexOf(l);
              const off = disabled || !l.include;
              return (
                <tr key={l.activityKey} className={l.include ? "" : "opacity-50"}>
                  {!disabled && <td className={tdCls}>
                    <input type="checkbox" checked={l.include} aria-label={`Include ${l.itemName}`}
                      onChange={(e) => set(i, "include", e.target.checked)} />
                  </td>}
                  <td className={`${tdCls} whitespace-nowrap text-gray-500`}>{l.itemCode || (l.itemType === "boq" ? "BOQ" : "")}</td>
                  <td className={`${tdCls} min-w-[240px]`}>{l.itemName}</td>
                  <td className={tdCls}>{l.unit}</td>
                  <td className={`${tdCls} text-right tabular-nums`}>{qty(l.orderQty)}</td>
                  <td className={`${tdCls} text-right tabular-nums`}>{formatAmount(l.rate || 0)}</td>
                  <td className={tdCls}>
                    <QtyInput min="0" className={`${inputCls} min-w-[90px] text-right`} disabled={off}
                      value={l.plannedQty ?? ""} onChange={(e) => set(i, "plannedQty", e.target.value)} aria-label="Planned qty" />
                  </td>
                  <td className={tdCls}>
                    <input type="date" className={`${inputCls} min-w-[130px]`} disabled={off} value={l.plannedStart || ""}
                      onChange={(e) => set(i, "plannedStart", e.target.value)} aria-label="Planned start" />
                  </td>
                  <td className={tdCls}>
                    <input type="date" className={`${inputCls} min-w-[130px] ${l.plannedStart && l.plannedFinish && l.plannedFinish < l.plannedStart ? "border-red-500" : ""}`}
                      disabled={off} value={l.plannedFinish || ""} min={l.plannedStart || undefined}
                      onChange={(e) => set(i, "plannedFinish", e.target.value)} aria-label="Planned finish" />
                  </td>
                  <td className={tdCls}>
                    <input className={`${inputCls} min-w-[120px]`} disabled={off} value={l.location || ""} maxLength={200}
                      onChange={(e) => set(i, "location", e.target.value)} aria-label="Location" />
                  </td>
                  {showProgress && (
                    <td className={tdCls}>
                      <div className="text-[12px] tabular-nums">{qty(l.achievedQty || 0)} · {pct(l.achievedPct)}</div>
                      <Bar value={l.achievedPct} />
                    </td>
                  )}
                </tr>
              );
            })}
            {!lines.length && (
              <tr><td colSpan={11} className="p-6 text-center text-[13px] text-gray-500">
                {id ? "No activities" : "Pick an Approved sale order to load its lines."}
              </td></tr>
            )}
          </tbody>
        </table>
      </div>

      {mode !== "view" && mode !== "approver" && canEdit && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          {doc && editable && !editing && <Btn kind="ghost" onClick={() => setEditing(true)} disabled={busy}>Edit</Btn>}
          {doc && editable && editing && <Btn kind="ghost" onClick={load} disabled={busy}>Cancel</Btn>}
          {doc?.workflowStatus === "Draft" && !doc?.submittedAt && !editing && (
            <Btn kind="danger" onClick={remove} disabled={busy}>Delete draft</Btn>
          )}
          {editable && editing && <Btn onClick={save} disabled={busy || !soId}>{id ? "Save" : "Save as Draft"}</Btn>}
          {doc && editable && !editing && <Btn onClick={submit} disabled={busy}>Submit</Btn>}
          {doc?.workflowStatus === "Approved" && doc?.isCurrent && <Btn onClick={revise} disabled={busy}>Revise</Btn>}
        </div>
      )}
    </div>
  );
}
