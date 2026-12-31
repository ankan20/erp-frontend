"use client";

// Custody slip: what is out with the custodian, record returns (partial, or
// damaged), reverse a wrong return, or cancel the whole slip (only while no
// return stands).

import QtyInput from "@/components/common/QtyInput";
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
import { apiRequest } from "@/lib/apiClient";
import { todayIST } from "@/lib/planning";
import {
  AM, AM_PATHS, Btn, CUSTODY_STATUS_STYLE, Pill, inputBase, inputCls, loanStatusText, qty, tdCls, thCls,
} from "@/lib/assetMgmt";
import { serverDateTime } from "@/lib/serverTime";

export default function Page() {
  const { id } = useParams();
  const router = useRouter();
  const access = getPageAccess({ pageCode: "am_daily_issue_return", pageType: "EDIT" });
  const [c, setC] = useState(null);
  const [busy, setBusy] = useState(false);
  const [ret, setRet] = useState({});     // lineId → {qty, damaged, remark}
  const [retDate, setRetDate] = useState(todayIST());
  const [retRemarks, setRetRemarks] = useState("");

  const load = () =>
    apiRequest({ url: `${AM.CUSTODY}/${id}` })
      .then((r) => { setC(r.data); setRet({}); })
      .catch((e) => toast.error(e.message || "Failed to load"));
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const actions = getPageActions({ router });   // calls a hook: keep before the early returns
  if (!access.allowed) return <PageNotAvailable />;
  if (!c) return <div className="flex h-[300px] items-center justify-center"><EdoxMark size={32} /></div>;

  const canEdit = !access.disabled;
  const live = ["OPEN", "PARTIALLY_RETURNED"].includes(c.status);
  const val = (l) => ret[l.id] || { qty: "", damaged: false, remark: "" };
  const setVal = (l, p) => setRet((m) => ({ ...m, [l.id]: { ...val(l), ...p } }));
  const allBack = () => setRet(Object.fromEntries(c.lines.filter((l) => l.outstanding > 0)
    .map((l) => [l.id, { qty: String(l.outstanding), damaged: false, remark: "" }])));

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

  const saveReturn = () => {
    const lines = c.lines.map((l) => ({ l, v: val(l) })).filter(({ v }) => Number(v.qty) > 0);
    if (!lines.length) return toast.error("Enter what came back");
    const over = lines.find(({ l, v }) => Number(v.qty) > l.outstanding);
    if (over) return toast.error(`${over.l.assetCode}: only ${qty(over.l.outstanding)} out`);
    return act(() => apiRequest({
      url: AM.CUSTODY_RETURN(id), method: "POST",
      data: { projectCode: c.projectCode, returnDate: retDate, remarks: retRemarks,
        lines: lines.map(({ l, v }) => ({ lineId: l.id, qty: Number(v.qty), damaged: v.damaged, remark: v.remark })) },
    }), "Return recorded");
  };

  const reverse = (r) => {
    const remark = window.prompt(`Reverse the return of ${r.returnDate}? Reason:`);
    if (!remark) return;
    act(() => apiRequest({ url: AM.CUSTODY_REVERSE(id, r.id), method: "POST", data: { projectCode: c.projectCode, remark } }),
      "Return reversed");
  };

  const cancel = () => {
    const remark = window.prompt("Cancel this slip (as if never issued)? Reason:");
    if (!remark) return;
    act(() => apiRequest({ url: AM.CUSTODY_CANCEL(id), method: "POST", data: { projectCode: c.projectCode, remark } }),
      "Cancelled");
  };

  const unitHref = (l) => (l.unitId ? `${AM_PATHS.UNIT}/${l.unitId}` : `${AM_PATHS.BATCH}/${l.batchId}`);
  const standing = c.returns.filter((r) => !r.isReversed);

  return (
    <HeaderWrapper header={<PageHeader actions={actions} />}>
      <div className="space-y-3 p-3">
        <div className="grid gap-4 rounded border border-gray-200 bg-white p-3 text-[13px] md:grid-cols-3">
          <div className="space-y-1">
            <div className="text-[15px] font-semibold">{c.custodyNo}</div>
            <div><span className="text-gray-500">Custodian:</span> <b>{c.custodianName}</b>
              {c.empCode ? <span className="text-gray-500"> · {c.empCode}</span> : <span className="text-gray-500"> · outside party</span>}
            </div>
            <div><span className="text-gray-500">Location:</span> {c.location || "—"}</div>
            <div><span className="text-gray-500">Purpose:</span> {c.purpose || "—"}</div>
          </div>
          <div className="space-y-1">
            <div><span className="text-gray-500">Issued:</span> {c.issueDate} by {c.createdBy}</div>
            <div><span className="text-gray-500">Due back:</span>{" "}
              {c.expectedReturnDate
                ? <span className={c.overdue ? "font-semibold text-red-600" : ""}>{c.expectedReturnDate}{c.overdue ? " · overdue" : ""}</span>
                : "long-term placement"}
            </div>
            <div><span className="text-gray-500">Issued / out:</span> {qty(c.totalQty)} / <b>{qty(c.outstandingQty)}</b></div>
          </div>
          <div className="space-y-1">
            <div><span className="text-gray-500">Status:</span>{" "}
              <Pill text={loanStatusText(c.status)} cls={CUSTODY_STATUS_STYLE[c.status]} /></div>
            {c.cancelRemarks && <div className="text-gray-600">Cancelled: {c.cancelRemarks}</div>}
            {canEdit && c.status !== "CANCELLED" && standing.length === 0 && (
              <div className="pt-1"><Btn kind="danger" onClick={cancel} disabled={busy}>Cancel slip</Btn></div>
            )}
          </div>
        </div>

        <div className="rounded border border-gray-200 bg-white">
          <div className="flex flex-wrap items-center gap-2 border-b bg-[#f8fafc] px-3 py-2 text-[13px]">
            <b>Assets</b>
            {canEdit && live && (
              <span className="ml-auto flex flex-wrap items-center gap-2">
                <label className="text-gray-600">Returned on</label>
                <input type="date" className={inputBase} value={retDate} onChange={(e) => setRetDate(e.target.value)} />
                <button type="button" className="text-[12px] font-semibold text-blue-700 hover:underline" onClick={allBack}>All back</button>
              </span>
            )}
          </div>
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={thCls}>Asset</th>
                <th className={thCls}>Batch / Tag</th>
                <th className={`${thCls} text-right`}>Issued</th>
                <th className={`${thCls} text-right`}>Returned</th>
                <th className={`${thCls} text-right`}>Damaged</th>
                <th className={`${thCls} text-right`}>Out</th>
                {canEdit && live && <>
                  <th className={`${thCls} w-[100px] text-right`}>Return now</th>
                  <th className={`${thCls} w-[80px]`}>Damaged?</th>
                  <th className={`${thCls} min-w-[160px]`}>Remark</th>
                </>}
              </tr>
            </thead>
            <tbody>
              {c.lines.map((l) => {
                const v = val(l);
                return (
                  <tr key={l.id}>
                    <td className={tdCls}><b>{l.assetCode}</b> <span className="text-gray-600">{l.assetName}</span>
                      {l.borrowed && <span className="ml-1 text-[11px] text-indigo-600">(borrowed from {l.ownerProjectCode})</span>}
                    </td>
                    <td className={tdCls}>
                      <Link className="text-blue-700 hover:underline" href={unitHref(l)}>{l.unitTag || l.batchNo}</Link>
                      {l.serialNo && <span className="text-gray-500"> · {l.serialNo}</span>}
                    </td>
                    <td className={`${tdCls} text-right`}>{qty(l.qty)}</td>
                    <td className={`${tdCls} text-right`}>{l.qtyReturned ? qty(l.qtyReturned) : ""}</td>
                    <td className={`${tdCls} text-right text-red-600`}>{l.qtyDamaged ? qty(l.qtyDamaged) : ""}</td>
                    <td className={`${tdCls} text-right font-semibold`}>{qty(l.outstanding)}</td>
                    {canEdit && live && <>
                      <td className={tdCls}>
                        {l.outstanding > 0 && (
                          <QtyInput min="0" className={`${inputCls} text-right`} aria-label="Return qty"
                            value={v.qty} max={l.outstanding} disabled={busy}
                            onChange={(e) => setVal(l, { qty: l.unitId ? (e.target.value ? "1" : "") : e.target.value })} />
                        )}
                      </td>
                      <td className={tdCls}>
                        {l.outstanding > 0 && (
                          <input type="checkbox" style={{ width: 14, height: 14, minWidth: 14 }} aria-label="Damaged"
                            checked={v.damaged} onChange={(e) => setVal(l, { damaged: e.target.checked })} />
                        )}
                      </td>
                      <td className={tdCls}>
                        {l.outstanding > 0 && (
                          <input className={inputCls} value={v.remark} maxLength={500} aria-label="Remark"
                            onChange={(e) => setVal(l, { remark: e.target.value })} />
                        )}
                      </td>
                    </>}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {canEdit && live && (
            <div className="flex items-center gap-2 border-t px-3 py-2">
              <input className={`${inputCls} max-w-[420px]`} placeholder="Return remarks (optional)" value={retRemarks}
                onChange={(e) => setRetRemarks(e.target.value)} />
              <span className="ml-auto" />
              <Btn data-shortcut="submit" onClick={saveReturn} disabled={busy}>Record return</Btn>
            </div>
          )}
        </div>

        <div className="rounded border border-gray-200 bg-white">
          <div className="border-b bg-[#f8fafc] px-3 py-2 text-[13px] font-semibold">Returns</div>
          {c.returns.length === 0 ? (
            <div className="p-3 text-[13px] text-gray-500">Nothing returned yet.</div>
          ) : (
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={thCls}>Date</th>
                  <th className={thCls}>What came back</th>
                  <th className={thCls}>Remarks</th>
                  <th className={thCls}>By</th>
                  <th className={thCls} />
                </tr>
              </thead>
              <tbody>
                {c.returns.map((r) => (
                  <tr key={r.id} className={r.isReversed ? "text-gray-400 line-through" : ""}>
                    <td className={tdCls}>{r.returnDate}</td>
                    <td className={tdCls}>
                      {r.lines.map((x) => `${x.assetCode}${x.unitTag ? ` ${x.unitTag}` : ""} × ${qty(x.qty)}${x.damaged ? " (damaged)" : ""}`).join(", ")}
                    </td>
                    <td className={tdCls}>{[r.remarks, ...r.lines.map((x) => x.remark)].filter(Boolean).join(" · ")}</td>
                    <td className={tdCls}>{r.by} · {serverDateTime(r.createdAt)}</td>
                    <td className={`${tdCls} text-right`}>
                      {r.isReversed ? <span className="no-underline">reversed</span> : canEdit && c.status !== "CANCELLED" && (
                        <button type="button" className="text-[12px] font-semibold text-red-600 hover:underline"
                          onClick={() => reverse(r)} disabled={busy}>Reverse</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </HeaderWrapper>
  );
}
