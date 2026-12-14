"use client";

// Micro Planning: split the month's approved targets into weeks (Mon–Sun),
// with who is responsible and where. No approval — the monthly plan carries it.

import QtyInput from "@/components/common/QtyInput";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { EdoxMark } from "@/components/common/EdoxLoader";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { getPageActions } from "@/components/common/PageActionButtons";
import { getPageAccess } from "@/helper/getPageAccess";
import { apiRequest } from "@/lib/apiClient";
import {
  inputBase, PLAN, PLAN_PATHS, useProjectCode, Btn, qty, num, thisMonth, shortDay, inputCls, thCls, tdCls,
} from "@/lib/planning";

export default function Page() {
  const router = useRouter();
  const search = useSearchParams();
  const access = getPageAccess({ pageCode: "micro_planning", pageType: "EDIT" });
  const projectCode = useProjectCode();
  const [month, setMonth] = useState(search.get("month") || thisMonth());
  const [data, setData] = useState(null);
  const [rows, setRows] = useState([]);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

  const canEdit = access.mode === "edit" && data?.editable;

  const load = async () => {
    if (!projectCode) return;
    setLoading(true);
    setErr("");
    try {
      const r = await apiRequest({ url: `${PLAN.MICRO.BY_MONTH}?projectCode=${projectCode}&month=${month}` });
      setData(r.data);
      setRows(r.data.items.map((it) => {
        const first = it.weeks.find((w) => w.responsibleName || w.location) || {};
        return {
          ...it,
          responsibleName: first.responsibleName || "",
          location: first.location || "",
          cells: it.weeks.map((w) => ({ ...w, targetQty: w.targetQty ?? "" })),
        };
      }));
      setDirty(false);
    } catch (e) {
      setData(null);
      setRows([]);
      setErr(e.message || "Could not load");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [projectCode, month]); // eslint-disable-line react-hooks/exhaustive-deps

  const setCell = (i, wi, v) => {
    setDirty(true);
    setRows((rs) => rs.map((r, j) => (j !== i ? r : { ...r, cells: r.cells.map((c, k) => (k === wi ? { ...c, targetQty: v } : c)) })));
  };
  const setRow = (i, k, v) => { setDirty(true); setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r))); };

  /** Spread the month target evenly over the weeks inside the month. */
  const spread = (i) => {
    const r = rows[i];
    const inMonth = r.cells.map((c, k) => ({ k, d: c.weekStart })).filter(({ d }) => {
      const end = new Date(`${d}T00:00:00Z`); end.setUTCDate(end.getUTCDate() + 6);
      return end.toISOString().slice(0, 10) >= data.monthStart && d <= data.monthEnd;
    }).map(({ k }) => k);
    // whole thousandths per week; the last week takes the remainder so the sum is exact
    const total = Math.round(Number(r.monthTarget || 0) * 1000);
    const each = Math.floor(total / inMonth.length);
    const last = inMonth[inMonth.length - 1];
    setDirty(true);
    setRows((rs) => rs.map((x, j) => (j !== i ? x : {
      ...x,
      cells: x.cells.map((c, k) => ({
        ...c,
        targetQty: !inMonth.includes(k) ? "" : (k === last ? total - each * (inMonth.length - 1) : each) / 1000,
      })),
    })));
  };

  const totals = useMemo(() => rows.map((r) => r.cells.reduce((s, c) => s + (num(c.targetQty) || 0), 0)), [rows]);

  const save = async () => {
    const payload = [];
    rows.forEach((r) => r.cells.forEach((c) => {
      const t = num(c.targetQty);
      if ((t && t > 0) || (t !== null && (r.responsibleName || r.location))) {
        payload.push({ activityKey: r.activityKey, weekStart: c.weekStart, targetQty: t || 0,
          responsibleName: r.responsibleName || null, location: r.location || null });
      }
    }));
    setBusy(true);
    try {
      const r = await apiRequest({ url: `${PLAN.MICRO.SAVE}${data.monthlyId}`, method: "PUT", data: { rows: payload } });
      toast.success(r.message || "Saved");
      (r.data.warnings || []).forEach((w) => toast.warning(w));
      await load();
    } catch (e) {
      toast.error(e.message || "Could not save");
    } finally {
      setBusy(false);
    }
  };

  if (!access.allowed) return <PageNotAvailable />;

  return (
    <HeaderWrapper header={<PageHeader actions={getPageActions({ router })} />}>
      <div className="space-y-3 p-3">
        <div className="flex flex-wrap items-end gap-3 rounded border border-gray-200 bg-white p-3">
          <div>
            <label className="block text-[11px] font-semibold uppercase text-gray-500">Month</label>
            <input type="month" className={`${inputBase} w-[170px]`} value={month} aria-label="Month"
              onChange={(e) => { if (!dirty || window.confirm("Discard unsaved week targets?")) setMonth(e.target.value); }} />
          </div>
          {data && (
            <div className="text-[13px]">
              Monthly plan <button type="button" className="font-semibold text-blue-700 underline"
                onClick={() => router.push(`${PLAN_PATHS.MONTHLY}/${data.monthlyId}`)}>{data.monthlyNo}</button>
              {!data.editable && <span className="ml-2 text-amber-700">(not the live approved plan — view only)</span>}
            </div>
          )}
          <div className="ml-auto flex gap-2">
            {canEdit && <Btn onClick={save} disabled={busy || !dirty}>Save weeks</Btn>}
          </div>
        </div>

        {loading ? (
          <div className="flex h-[200px] items-center justify-center"><EdoxMark size={28} /></div>
        ) : err ? (
          <div className="rounded border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-900">
            {err}{" "}
            <button type="button" className="font-semibold underline" onClick={() => router.push(`${PLAN_PATHS.MONTHLY}/new`)}>Make the monthly plan</button>
          </div>
        ) : (
          <>
            {data?.warnings?.length > 0 && (
              <ul className="list-disc rounded border border-amber-200 bg-amber-50 py-2 pl-6 pr-2 text-[12px] text-amber-900">
                {data.warnings.map((w) => <li key={w}>{w}</li>)}
              </ul>
            )}
            <div className="max-h-[65vh] overflow-auto rounded border border-gray-200 bg-white">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className={thCls}>Activity</th>
                    <th className={`${thCls} text-right`}>Month target</th>
                    {data?.weeks.map((w) => <th key={w} className={`${thCls} w-[110px] text-right`}>Wk {shortDay(w)}</th>)}
                    <th className={`${thCls} text-right`}>Weeks total</th>
                    <th className={`${thCls} w-[150px]`}>Responsible</th>
                    <th className={`${thCls} w-[140px]`}>Location</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.activityKey}>
                      <td className={`${tdCls} min-w-[220px]`}>
                        <div>{r.itemName}</div>
                        {canEdit && <button type="button" className="text-[11px] text-blue-700 underline" onClick={() => spread(i)}>Spread evenly</button>}
                      </td>
                      <td className={`${tdCls} text-right tabular-nums`}>{qty(r.monthTarget)} <span className="text-gray-400">{r.unit}</span></td>
                      {r.cells.map((c, wi) => (
                        <td key={c.weekStart} className={tdCls}>
                          <QtyInput min="0" className={`${inputCls} min-w-[80px] text-right`} disabled={!canEdit || busy}
                            value={c.targetQty} onChange={(e) => setCell(i, wi, e.target.value)} aria-label={`${r.itemName} week ${c.weekStart}`} />
                          <div className={`text-right text-[11px] tabular-nums ${c.achievedQty >= (num(c.targetQty) || Infinity) ? "text-green-700" : "text-gray-500"}`}>
                            done {qty(c.achievedQty)}
                          </div>
                        </td>
                      ))}
                      <td className={`${tdCls} text-right tabular-nums ${totals[i] > Number(r.monthTarget || 0) + 1e-6 ? "font-bold text-red-600" : ""}`}>{qty(totals[i])}</td>
                      <td className={tdCls}><input className={`${inputCls} min-w-[120px]`} disabled={!canEdit || busy} value={r.responsibleName}
                        onChange={(e) => setRow(i, "responsibleName", e.target.value)} aria-label="Responsible" /></td>
                      <td className={tdCls}><input className={`${inputCls} min-w-[110px]`} disabled={!canEdit || busy} value={r.location}
                        onChange={(e) => setRow(i, "location", e.target.value)} aria-label="Location" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </HeaderWrapper>
  );
}
