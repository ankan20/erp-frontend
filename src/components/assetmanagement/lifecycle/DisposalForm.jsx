"use client";

// Asset Disposal — scrap / sale / write-off of this project's OWN assets
// (Available or Damaged). Approval path am_depreciation_disposal of the project.
// On final approval the quantity leaves the register and the batch cost is
// posted: Dr disposal-loss ledger (asset setting) / Cr the Asset Code's ledger.
// Sale money is billed through the normal Sales Invoice. A disposal drafted
// from a loan write-off is accounting-only (its quantity already left).

import AmountInput from "@/components/common/AmountInput";
import DateField from "@/components/common/DateField";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { EdoxMark } from "@/components/common/EdoxLoader";
import HeldAssetLines, {
  blankHeldLine, heldLinePayload, heldLineProblem,
} from "@/components/assetmanagement/lifecycle/HeldAssetLines";
import { apiRequest } from "@/lib/apiClient";
import { todayIST } from "@/lib/planning";
import {
  AM, AM_PATHS, BUCKET_LABEL, Btn, Pill, STATUS_STYLE, inputCls, num, qty, tdCls, thCls, useProjectCode,
} from "@/lib/assetMgmt";

const API = AM.DISPOSAL;
const TYPES = [["SCRAP", "Scrap"], ["SALE", "Sale"], ["WRITE_OFF", "Write-off"]];
const money = (v) => (v === null || v === undefined ? "—" : Number(v).toLocaleString("en-IN", { maximumFractionDigits: 2 }));
const Field = ({ label, children }) => (
  <div className="space-y-1">
    <label className="block text-[11px] font-semibold uppercase text-gray-500">{label}</label>
    {children}
  </div>
);

const toHeld = (x) => ({
  ...blankHeldLine(x.fromBucket || "AVAILABLE"), assetCode: x.assetCode, batchId: x.unitId ? "" : String(x.batchId),
  trackingMode: x.unitId ? "INDIVIDUAL" : "BATCH", unitIds: x.unitId ? [x.unitId] : [], qty: x.unitId ? 1 : String(x.qty),
  remarks: x.remarks || "",
});

/** unit lines of one code come back one per unit — fold them into one picker line per code + bucket */
const fold = (lines) => {
  const out = [];
  lines.forEach((x) => {
    const h = toHeld(x);
    const same = h.unitIds.length && out.find((o) => o.unitIds.length && o.assetCode === h.assetCode && o.fromBucket === h.fromBucket);
    if (same) { same.unitIds.push(...h.unitIds); same.qty = same.unitIds.length; } else out.push(h);
  });
  return out;
};

export default function DisposalForm({ id, mode, canEdit, onChanged }) {
  const router = useRouter();
  const projectCode = useProjectCode();
  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(!id);
  const [lines, setLines] = useState([blankHeldLine()]);
  const [setting, setSetting] = useState(null);
  const [ccInput, setCcInput] = useState("");
  const [f, setF] = useState({ disposalType: "SCRAP", disposalDate: todayIST(), reason: "", buyerName: "", expectedProceeds: "" });
  const set = (p) => setF((x) => ({ ...x, ...p }));

  const status = doc?.workflowStatus || "Draft";
  const editable = canEdit && (!doc || ["Draft", "Reback"].includes(status));
  const disabled = !editable || !editing || busy;
  const fromIncident = !!doc?.sourceIncidentId;

  const loadSetting = () =>
    apiRequest({ url: AM.SETTINGS }).then((r) => { setSetting(r.data); setCcInput(r.data?.disposalLossCc || ""); }).catch(() => {});

  const load = async () => {
    setLoading(true);
    loadSetting();
    try {
      if (!id) return;
      const r = await apiRequest({ url: `${API.GET_BY_ID}${id}` });
      const d = r.data;
      setDoc(d);
      setF({ disposalType: d.disposalType, disposalDate: d.disposalDate, reason: d.reason || "", buyerName: d.buyerName || "",
        expectedProceeds: d.expectedProceeds ?? "" });
      setLines(fold(d.lines));
      setEditing(false);
    } catch (e) {
      toast.error(e.message || "Failed to load");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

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
    if (!f.reason.trim()) return toast.error("Give the reason");
    const used = lines.filter((l) => l.assetCode);
    if (!fromIncident) {
      if (!used.length) return toast.error("Add at least one asset");
      const bad = used.find((l) => heldLineProblem(l, {}));
      if (bad) return toast.error(`Line ${lines.indexOf(bad) + 1}: ${heldLineProblem(bad, {})}`);
    }
    const p = { projectCode, ...f, expectedProceeds: num(f.expectedProceeds),
      ...(fromIncident ? {} : { lines: used.map(heldLinePayload) }) };
    if (!id) {
      const r = await run(() => apiRequest({ url: API.CREATE, method: "POST", data: p }), "Saved as Draft");
      if (r?.data?.id) router.replace(`${AM_PATHS.DISPOSAL}/${r.data.id}`);
      return;
    }
    const r = await run(() => apiRequest({ url: `${API.UPDATE}${id}`, method: "PUT", data: p }), "Saved");
    if (r) load();
  };

  const submit = async () => {
    if (!window.confirm("Submit for approval? On final approval the assets leave the register and the loss is posted.")) return;
    const r = await run(() => apiRequest({ url: `${API.SUBMIT}${id}`, method: "POST" }), "Submitted");
    if (r) { load(); onChanged?.(); }
  };

  const remove = async () => {
    if (!window.confirm("Cancel this Draft?")) return;
    const r = await run(() => apiRequest({ url: `${API.DELETE}${id}`, method: "DELETE" }), "Cancelled");
    if (r) router.replace(AM_PATHS.DISPOSAL);
  };

  const saveSetting = async () => {
    const r = await run(() => apiRequest({ url: AM.SETTINGS, method: "PUT", data: { disposalLossCc: ccInput.trim() } }), "Saved");
    if (r) loadSetting();
  };

  if (loading && id) return <div className="flex h-[300px] items-center justify-center"><EdoxMark size={32} /></div>;

  return (
    <div className="space-y-3 p-3">
      <div className="grid gap-4 rounded border border-gray-200 bg-white p-3 md:grid-cols-[1fr_1fr_auto]">
        <div className="space-y-2">
          <Field label="Type">
            <div className="flex gap-4 text-[13px]">
              {TYPES.map(([k, t]) => (
                <label key={k} className="flex items-center gap-1">
                  <input type="radio" name="dt" disabled={disabled || fromIncident} checked={f.disposalType === k}
                    onChange={() => set({ disposalType: k })} />{t}
                </label>
              ))}
            </div>
          </Field>
          <Field label="Date">
            <DateField className={inputCls} disabled={disabled} value={f.disposalDate}
              onChange={(e) => set({ disposalDate: e.target.value })} />
          </Field>
          {f.disposalType === "SALE" && (
            <div className="grid grid-cols-2 gap-2">
              <Field label="Buyer">
                <input className={inputCls} disabled={disabled} value={f.buyerName} maxLength={200} aria-label="Buyer"
                  onChange={(e) => set({ buyerName: e.target.value })} />
              </Field>
              <Field label="Expected proceeds">
                <AmountInput min="0" className={`${inputCls} text-right`} disabled={disabled}
                  value={f.expectedProceeds} aria-label="Expected proceeds" onChange={(e) => set({ expectedProceeds: e.target.value })} />
              </Field>
              <div className="col-span-2 text-[11px] text-gray-500">Bill the buyer through the normal Sales Invoice.</div>
            </div>
          )}
        </div>
        <div className="space-y-2">
          <Field label="Reason (required)">
            <textarea className={`${inputCls} h-[70px] py-1`} disabled={disabled} value={f.reason} aria-label="Reason"
              onChange={(e) => set({ reason: e.target.value })} />
          </Field>
          {fromIncident && (
            <div className="rounded bg-indigo-50 px-2 py-1 text-[12px] text-indigo-900">
              Drafted from loan write-off{" "}
              <Link className="font-semibold underline" href={`${AM_PATHS.INCIDENTS}/${doc.sourceIncidentId}`}>{doc.sourceIncidentNo}</Link>.
              The quantity already left the register — approving books the loss only.
            </div>
          )}
        </div>
        <div className="min-w-[230px] space-y-1 text-[13px]">
          <div><span className="text-gray-500">Disposal No:</span> <b>{doc?.disposalNo || "[Auto]"}</b></div>
          <div><span className="text-gray-500">Status:</span> <Pill text={status} cls={STATUS_STYLE(status)} /></div>
          <div><span className="text-gray-500">Book value:</span> <b>₹ {money(doc?.bookValue)}</b></div>
          {doc?.voucherNo && <div><span className="text-gray-500">Posted:</span> {doc.voucherNo}</div>}
          <div className={`mt-1 rounded px-2 py-1 text-[12px] ${setting?.disposalLossCc ? "bg-gray-50 text-gray-700" : "bg-red-50 text-red-800"}`}>
            Loss ledger:{" "}
            {setting?.disposalLossCc
              ? <b>{setting.disposalLossCc}{setting.disposalLossCcName ? ` · ${setting.disposalLossCcName}` : ""}</b>
              : <b>not set — approval is blocked</b>}
            <div className="mt-1 flex gap-1">
              <input className={`${inputCls} h-[26px]`} placeholder="CC code" value={ccInput} aria-label="Loss ledger CC code"
                onChange={(e) => setCcInput(e.target.value.toUpperCase())} />
              <button type="button" className="rounded border border-gray-300 bg-white px-2 text-[12px] font-semibold"
                onClick={saveSetting} disabled={busy}>Set</button>
            </div>
            <div className="mt-0.5 text-[11px] text-gray-500">Company-wide · administrators only</div>
          </div>
        </div>
      </div>

      {editing && editable && !fromIncident ? (
        <HeldAssetLines projectCode={projectCode} lines={lines} onChange={setLines} buckets={["AVAILABLE", "DAMAGED"]}
          ownOnly qtyLabel="Dispose Qty" showRemarks />
      ) : (
        <div className="overflow-auto rounded border border-gray-200 bg-white">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={thCls}>#</th>
                <th className={thCls}>Asset</th>
                <th className={thCls}>Batch / Tag</th>
                <th className={thCls}>From</th>
                <th className={`${thCls} text-right`}>Qty</th>
                <th className={`${thCls} text-right`}>Unit cost</th>
                <th className={`${thCls} text-right`}>Amount</th>
                <th className={thCls}>Remarks</th>
              </tr>
            </thead>
            <tbody>
              {(doc?.lines || []).map((x, i) => (
                <tr key={x.id}>
                  <td className={`${tdCls} text-gray-500`}>{i + 1}</td>
                  <td className={tdCls}><b>{x.assetCode}</b> {x.assetName}</td>
                  <td className={tdCls}>
                    <Link className="text-blue-700 hover:underline"
                      href={x.unitId ? `${AM_PATHS.UNIT}/${x.unitId}` : `${AM_PATHS.BATCH}/${x.batchId}`}>
                      {x.unitTag || x.batchNo}
                    </Link>
                    {x.serialNo && <span className="text-gray-500"> · {x.serialNo}</span>}
                  </td>
                  <td className={tdCls}>{x.fromBucket ? BUCKET_LABEL[x.fromBucket] : "already out (loan)"}</td>
                  <td className={`${tdCls} text-right`}>{qty(x.qty)}</td>
                  <td className={`${tdCls} text-right`}>{money(x.unitCost)}</td>
                  <td className={`${tdCls} text-right`}>{money(x.amount)}</td>
                  <td className={tdCls}>{x.remarks || ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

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
