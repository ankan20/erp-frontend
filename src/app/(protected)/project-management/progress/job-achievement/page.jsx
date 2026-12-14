"use client";

// Job Achievement: the site enters the quantity done each day per L1 activity
// ("Daily entry"); "Report" compares it with the L1 plan and the month / week targets.

import QtyInput from "@/components/common/QtyInput";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { EdoxMark } from "@/components/common/EdoxLoader";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { getPageActions } from "@/components/common/PageActionButtons";
import { getPageAccess } from "@/helper/getPageAccess";
import { apiRequest } from "@/lib/apiClient";
import { formatAmount } from "@/helper/numberFormatter";
import {
  inputBase, PLAN, PLAN_PATHS, useProjectCode, todayIST, thisMonth, longDay, STATE_STYLE, Pill, Bar, Btn, qty, pct, num,
  inputCls, thCls, tdCls,
} from "@/lib/planning";

function DailyEntry({ projectCode, canEdit }) {
  const router = useRouter();
  const [day, setDay] = useState(todayIST());
  const [sheet, setSheet] = useState(null);
  const [inputs, setInputs] = useState({});
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [onlyPlanned, setOnlyPlanned] = useState(true);

  const load = async () => {
    setErr("");
    try {
      const r = await apiRequest({ url: `${PLAN.ACHIEVEMENT.DAY_SHEET}?projectCode=${projectCode}&date=${day}` });
      setSheet(r.data);
      setInputs({});
    } catch (e) {
      setSheet(null);
      setErr(e.message || "Could not load");
    }
  };
  useEffect(() => { if (projectCode) load(); }, [projectCode, day]); // eslint-disable-line react-hooks/exhaustive-deps

  const setIn = (k, f, v) => setInputs((s) => ({ ...s, [k]: { ...s[k], [f]: v } }));
  const pending = Object.entries(inputs).filter(([, v]) => num(v.qty) > 0);

  const save = async () => {
    setBusy(true);
    try {
      const r = await apiRequest({ url: PLAN.ACHIEVEMENT.ENTRIES, method: "POST", data: {
        projectCode, entryDate: day,
        entries: pending.map(([k, v]) => ({ activityKey: k, qty: num(v.qty), location: v.location || null, remarks: v.remarks || null })),
      } });
      toast.success(r.message);
      (r.data.warnings || []).forEach((w) => toast.warning(w));
      await load();
    } catch (e) {
      toast.error(e.message || "Could not save");
    } finally {
      setBusy(false);
    }
  };

  const del = async (e) => {
    if (!window.confirm(`Delete ${qty(e.qty)} ${e.unit || ""} of ${e.itemName}?`)) return;
    try {
      await apiRequest({ url: `${PLAN.ACHIEVEMENT.ENTRIES}/${e.id}`, method: "DELETE" });
      toast.success("Entry deleted");
      load();
    } catch (x) {
      toast.error(x.message || "Could not delete");
    }
  };

  const rows = (sheet?.rows || []).filter((r) => !onlyPlanned || r.inPlanToday || r.monthTarget || r.weekTarget || r.entries.length);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3 rounded border border-gray-200 bg-white p-3">
        <div>
          <label className="block text-[11px] font-semibold uppercase text-gray-500">Date</label>
          <input type="date" className={`${inputBase} w-[170px]`} value={day} max={todayIST()}
            onChange={(e) => e.target.value && setDay(e.target.value)} aria-label="Entry date" />
        </div>
        <div className="text-[13px] text-gray-600">{longDay(day)}{sheet?.monthlyNo ? ` · targets from ${sheet.monthlyNo}` : " · no approved monthly plan"}</div>
        <label className="flex items-center gap-2 text-[12px] text-gray-600">
          <input type="checkbox" checked={onlyPlanned} onChange={(e) => setOnlyPlanned(e.target.checked)} />
          Only activities planned now
        </label>
        {canEdit && <div className="ml-auto"><Btn onClick={save} disabled={busy || !pending.length}>Save {pending.length || ""} quantit{pending.length === 1 ? "y" : "ies"}</Btn></div>}
      </div>

      {err ? (
        <div className="rounded border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-900">{err}</div>
      ) : !sheet ? (
        <div className="flex h-[200px] items-center justify-center"><EdoxMark size={28} /></div>
      ) : !sheet.rows.length ? (
        <div className="rounded border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-900">
          No Approved L1 Schedule for this project yet.{" "}
          <button type="button" className="font-semibold underline" onClick={() => router.push(PLAN_PATHS.L1)}>Open L1 Schedule</button>
        </div>
      ) : (
        <div className="max-h-[65vh] overflow-auto rounded border border-gray-200 bg-white">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={thCls}>Activity</th>
                <th className={`${thCls} text-right`}>Week target</th>
                <th className={`${thCls} text-right`}>Done this week</th>
                <th className={`${thCls} text-right`}>Month target</th>
                <th className={`${thCls} text-right`}>Done this month</th>
                <th className={thCls}>Entered on this day</th>
                {canEdit && <th className={`${thCls} w-[110px] text-right`}>Add qty</th>}
                {canEdit && <th className={`${thCls} w-[150px]`}>Location</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.activityKey}>
                  <td className={`${tdCls} min-w-[220px]`}>{r.itemName} <span className="text-gray-400">({r.unit})</span></td>
                  <td className={`${tdCls} text-right tabular-nums`}>{r.weekTarget != null ? qty(r.weekTarget) : "—"}</td>
                  <td className={`${tdCls} text-right tabular-nums`}>{qty(r.doneThisWeek)}</td>
                  <td className={`${tdCls} text-right tabular-nums`}>{r.monthTarget != null ? qty(r.monthTarget) : "—"}</td>
                  <td className={`${tdCls} text-right tabular-nums`}>{qty(r.doneThisMonth)}</td>
                  <td className={tdCls}>
                    <div className="flex flex-wrap gap-1">
                      {r.entries.map((e) => (
                        <span key={e.id} className="inline-flex items-center gap-1 rounded bg-blue-50 px-1.5 py-0.5 text-[12px] text-blue-900"
                          title={`${e.createdBy || ""}${e.location ? ` · ${e.location}` : ""}`}>
                          {qty(e.qty)}{e.location ? ` @ ${e.location}` : ""}
                          {canEdit && <button type="button" className="text-red-600" onClick={() => del(e)} aria-label="Delete entry">×</button>}
                        </span>
                      ))}
                    </div>
                  </td>
                  {canEdit && (
                    <td className={tdCls}>
                      <QtyInput min="0" className={`${inputCls} min-w-[90px] text-right`} value={inputs[r.activityKey]?.qty || ""}
                        onChange={(e) => setIn(r.activityKey, "qty", e.target.value)} aria-label={`Qty for ${r.itemName}`} />
                    </td>
                  )}
                  {canEdit && (
                    <td className={tdCls}>
                      <input className={`${inputCls} min-w-[120px]`} placeholder={r.location || ""} value={inputs[r.activityKey]?.location || ""}
                        onChange={(e) => setIn(r.activityKey, "location", e.target.value)} aria-label="Location" />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Report({ projectCode }) {
  const [month, setMonth] = useState(thisMonth());
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!projectCode) return;
    apiRequest({ url: `${PLAN.ACHIEVEMENT.SUMMARY}?projectCode=${projectCode}&month=${month}` })
      .then((r) => { setData(r.data); setErr(""); })
      .catch((e) => { setData(null); setErr(e.message || "Could not load"); });
  }, [projectCode, month]);

  const t = data?.totals || {};
  const card = (label, value, sub) => (
    <div className="rounded border border-gray-200 bg-white p-3">
      <div className="text-[11px] font-semibold uppercase text-gray-500">{label}</div>
      <div className="text-[18px] font-bold tabular-nums">{value}</div>
      {sub && <div className="text-[12px] text-gray-500">{sub}</div>}
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3 rounded border border-gray-200 bg-white p-3">
        <div>
          <label className="block text-[11px] font-semibold uppercase text-gray-500">Month</label>
          <input type="month" className={`${inputBase} w-[170px]`} value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Report month" />
        </div>
        {data && <div className="text-[13px] text-gray-600">As of {longDay(data.asOf)}{data.monthlyNo ? ` · ${data.monthlyNo}` : ""}</div>}
      </div>
      {err && <div className="rounded border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-900">{err}</div>}
      {data && (
        <>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {card("Overall done", pct(t.overallPct), `${formatAmount(t.doneValue)} of ${formatAmount(t.plannedValue)}`)}
            {card("Plan says by now", pct(t.planToDatePct), formatAmount(t.planToDateValue))}
            {card("This month", pct(t.monthPct), `${formatAmount(t.monthDoneValue)} of ${formatAmount(t.monthTargetValue)}`)}
            {card("Activities behind", String(data.rows.filter((r) => r.state === "Behind").length), `of ${data.rows.length}`)}
          </div>
          <div className="max-h-[60vh] overflow-auto rounded border border-gray-200 bg-white">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={thCls}>Activity</th>
                  <th className={thCls}>Unit</th>
                  <th className={`${thCls} text-right`}>Planned</th>
                  <th className={`${thCls} text-right`}>Plan by now</th>
                  <th className={`${thCls} text-right`}>Done</th>
                  <th className={`${thCls} w-[120px]`}>Overall</th>
                  <th className={`${thCls} text-right`}>Month target</th>
                  <th className={`${thCls} text-right`}>Month done</th>
                  <th className={`${thCls} w-[120px]`}>Month</th>
                  <th className={`${thCls} text-right`}>Value done</th>
                  <th className={thCls}>State</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.activityKey}>
                    <td className={`${tdCls} min-w-[220px]`}>{r.itemName}</td>
                    <td className={tdCls}>{r.unit}</td>
                    <td className={`${tdCls} text-right tabular-nums`}>{qty(r.plannedQty)}</td>
                    <td className={`${tdCls} text-right tabular-nums`}>{qty(r.planToDateQty)}</td>
                    <td className={`${tdCls} text-right tabular-nums`}>{qty(r.doneQty)}</td>
                    <td className={tdCls}><div className="text-[12px]">{pct(r.overallPct)}</div><Bar value={r.overallPct} /></td>
                    <td className={`${tdCls} text-right tabular-nums`}>{r.monthTargetQty != null ? qty(r.monthTargetQty) : "—"}</td>
                    <td className={`${tdCls} text-right tabular-nums`}>{qty(r.monthDoneQty)}</td>
                    <td className={tdCls}><div className="text-[12px]">{pct(r.monthPct)}</div><Bar value={r.monthPct} /></td>
                    <td className={`${tdCls} text-right tabular-nums`}>{formatAmount(r.doneValue)}</td>
                    <td className={tdCls}><Pill text={r.state} cls={STATE_STYLE[r.state]} /></td>
                  </tr>
                ))}
                {!data.rows.length && <tr><td colSpan={11} className="p-6 text-center text-[13px] text-gray-500">No Approved L1 Schedule yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

export default function Page() {
  const router = useRouter();
  const access = getPageAccess({ pageCode: "job_achievement", pageType: "EDIT" });
  const projectCode = useProjectCode();
  const [tab, setTab] = useState("entry");

  if (!access.allowed) return <PageNotAvailable />;

  return (
    <HeaderWrapper header={<PageHeader actions={getPageActions({ router })} />}>
      <div className="space-y-3 p-3">
        <div className="flex gap-1 border-b border-gray-200" role="tablist">
          {[["entry", "Daily entry"], ["report", "Report"]].map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={`-mb-px border-b-2 px-3 py-1.5 text-[13px] font-semibold ${tab === k ? "border-[#1e40af] text-[#1e40af]" : "border-transparent text-gray-500"}`}>
              {l}
            </button>
          ))}
        </div>
        {tab === "entry"
          ? <DailyEntry projectCode={projectCode} canEdit={access.mode === "edit"} />
          : <Report projectCode={projectCode} />}
      </div>
    </HeaderWrapper>
  );
}
