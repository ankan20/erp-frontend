"use client";

// One maintenance record: edit its information, close it (repaired / beyond
// repair), reopen a wrong close, or cancel an open record.

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";

import PageHeader from "@/components/layout/PageHeader";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { getPageActions } from "@/components/common/PageActionButtons";
import { getPageAccess } from "@/helper/getPageAccess";
import MaintInfoFields, { Field } from "@/components/assetmanagement/lifecycle/MaintInfoFields";
import { apiRequest } from "@/lib/apiClient";
import { todayIST } from "@/lib/planning";
import { AM, AM_PATHS, BUCKET_LABEL, Btn, MAINT_STATUS_STYLE, Pill, inputCls, loanStatusText, qty } from "@/lib/assetMgmt";

const INFO = ["maintType", "doneBy", "vendorName", "orderRef", "problem", "workDone", "cost", "downtimeHours", "nextServiceDue"];

export default function Page() {
  const { id } = useParams();
  const router = useRouter();
  const access = getPageAccess({ pageCode: "am_maintenance_repair", pageType: "EDIT" });
  const [m, setM] = useState(null);
  const [f, setF] = useState({});
  const [close, setClose] = useState({ outcome: "REPAIRED", endDate: todayIST() });
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (p) => setF((x) => ({ ...x, ...p }));

  const load = () =>
    apiRequest({ url: `${AM.MAINTENANCE}/${id}` })
      .then((r) => { setM(r.data); setF(Object.fromEntries(INFO.map((k) => [k, r.data[k] ?? ""]))); setEditing(false); })
      .catch((e) => toast.error(e.message || "Failed to load"));
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const actions = getPageActions({ router });   // calls a hook: keep before the early returns
  if (!access.allowed) return <PageNotAvailable />;
  if (!m) return <div className="flex h-[300px] items-center justify-center"><EdoxMark size={32} /></div>;

  const canEdit = !access.disabled;
  const body = () => ({ projectCode: m.projectCode, ...f,
    cost: f.cost === "" ? null : f.cost, downtimeHours: f.downtimeHours === "" ? null : f.downtimeHours });

  const act = async (fn, ok) => {
    setBusy(true);
    try {
      const r = await fn();
      toast.success(r?.message || ok);
      await load();
    } catch (e) {
      toast.error(e.message || "Something went wrong");
    } finally {
      setBusy(false);
    }
  };
  const withRemark = (action, q) => {
    const remark = window.prompt(q);
    if (!remark) return;
    act(() => apiRequest({ url: AM.MAINT_ACTION(id, action), method: "POST", data: { projectCode: m.projectCode, remark } }), "Done");
  };
  const doClose = () => {
    if (!window.confirm(close.outcome === "REPAIRED" ? "Close as repaired? It goes back to Available."
      : "Close as beyond repair? It moves to Damaged (dispose it from Asset Disposal).")) return;
    act(() => apiRequest({ url: AM.MAINT_ACTION(id, "close"), method: "POST", data: { ...body(), ...close } }), "Closed");
  };

  const open = m.status === "OPEN";
  const statusText = m.status === "CLOSED" ? (m.outcome === "REPAIRED" ? "Repaired" : "Beyond repair") : loanStatusText(m.status);

  return (
    <HeaderWrapper header={<PageHeader actions={actions} />}>
      <div className="space-y-3 p-3">
        <div className="grid gap-4 rounded border border-gray-200 bg-white p-3 text-[13px] md:grid-cols-3">
          <div className="space-y-1">
            <div className="text-[15px] font-semibold">{m.maintNo}</div>
            <div><b>{m.assetCode}</b> {m.assetName}</div>
            <div>
              <Link className="text-blue-700 hover:underline"
                href={m.unitId ? `${AM_PATHS.UNIT}/${m.unitId}` : `${AM_PATHS.BATCH}/${m.batchId}`}>
                {m.unitTag || m.batchNo}
              </Link>{" "}× {qty(m.qty)}
              {m.borrowed && <span className="ml-1 text-[11px] text-indigo-600">(borrowed from {m.ownerProjectCode})</span>}
            </div>
          </div>
          <div className="space-y-1">
            <div><span className="text-gray-500">From:</span> {BUCKET_LABEL[m.fromBucket]}</div>
            <div><span className="text-gray-500">Started:</span> {m.startDate} by {m.createdBy}</div>
            {m.endDate && <div><span className="text-gray-500">Ended:</span> {m.endDate} · {m.downtimeHours ?? "—"} h downtime</div>}
            {open && <div className="text-orange-700">{m.daysOpen} day(s) in maintenance</div>}
          </div>
          <div className="space-y-1">
            <div><span className="text-gray-500">Status:</span>{" "}
              <Pill text={statusText} cls={m.outcome === "BEYOND_REPAIR" ? "bg-red-100 text-red-700" : MAINT_STATUS_STYLE[m.status]} />
            </div>
            {m.nextServiceDue && (
              <div className={m.serviceDue ? "font-semibold text-red-600" : ""}>Next service: {m.nextServiceDue}</div>
            )}
          </div>
        </div>

        <div className="space-y-3 rounded border border-gray-200 bg-white p-3">
          <MaintInfoFields f={f} set={set} disabled={!editing && !open} closing />
          {canEdit && m.status !== "CANCELLED" && !open && (
            <div className="flex justify-end gap-2">
              {editing ? <>
                <Btn kind="ghost" onClick={load} disabled={busy}>Cancel</Btn>
                <Btn onClick={() => act(() => apiRequest({ url: `${AM.MAINTENANCE}/${id}`, method: "PUT", data: body() }), "Saved")}
                  disabled={busy}>Save</Btn>
              </> : <Btn kind="ghost" onClick={() => setEditing(true)} disabled={busy}>Edit details</Btn>}
            </div>
          )}
        </div>

        {canEdit && open && (
          <div className="flex flex-wrap items-end gap-3 rounded border border-orange-200 bg-orange-50 p-3">
            <Field label="Outcome">
              <div className="flex gap-3 text-[13px]">
                {[["REPAIRED", "Repaired → Available"], ["BEYOND_REPAIR", "Beyond repair → Damaged"]].map(([k, t]) => (
                  <label key={k} className="flex items-center gap-1">
                    <input type="radio" name="oc" checked={close.outcome === k} onChange={() => setClose((c) => ({ ...c, outcome: k }))} />{t}
                  </label>
                ))}
              </div>
            </Field>
            <Field label="End date">
              <input type="date" className={inputCls} value={close.endDate}
                onChange={(e) => setClose((c) => ({ ...c, endDate: e.target.value }))} />
            </Field>
            <span className="ml-auto flex gap-2">
              <Btn kind="danger" onClick={() => withRemark("cancel", "Cancel this record (as if never sent)? Reason:")} disabled={busy}>
                Cancel record
              </Btn>
              <Btn onClick={doClose} disabled={busy}>Close</Btn>
            </span>
          </div>
        )}
        {canEdit && m.status === "CLOSED" && (
          <div className="flex justify-end">
            <Btn kind="ghost" onClick={() => withRemark("reopen", "Reopen (undo the close)? Reason:")} disabled={busy}>Reopen</Btn>
          </div>
        )}
      </div>
    </HeaderWrapper>
  );
}
