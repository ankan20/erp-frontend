"use client";

/**
 * Cash Flow › Budgeted Cash Flow tab. A dashboard on top adds up its two input tabs:
 *   Liabilities = the chosen month, Investment = the month after it, in the same weeks as the System tab.
 * Every figure starts as the system's own. Typing over it saves only that figure; clearing it goes back
 * to the system's. The System tab never changes from here.
 */
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Loader2, RotateCcw } from "lucide-react";

import SaveButton from "@/components/common/SaveButton";
import StepTabs from "@/components/common/StepTabs";
import { LEGACY } from "@/components/profile/DashboardOverview";
import { API_ENDPOINTS } from "@/config/api.config";
import { formatAmount, sanitizeDecimalInput } from "@/helper/numberFormatter";
import { apiRequest } from "@/lib/apiClient";
import { rs } from "./CashFlowCharts";

const EP = API_ENDPOINTS.FINANCE.CASH_FLOW;
const ROWS = [
  { label: "Sale bills", fields: [["inflow", "booked"], ["received", "received"]] },
  { label: "Purchase bills", fields: [["outflow", "booked"], ["paid", "paid"]] },
];
const TYPED_BG = "#fdeeb5";                  // on the cell: the app's table styles clear the box inside it
const { th: TH, td: TD } = LEGACY;
const SUM = "bg-[#ececec] font-bold";      // net row, total row and month column
const shortDate = (s) => new Date(`${s}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
const monthLabel = (m) => new Date(`${m}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
const keyOf = (month, weekNo, field) => `${month}|${weekNo}|${field}`;
const PARTS = [{ value: "liabilities", label: "Liabilities" }, { value: "investment", label: "Investment" }];
const paise = (v) => Math.round(Number(v || 0) * 100);
const isFigure = (text) => text !== undefined && text !== "" && text !== ".";   // "." = ".5" being typed
const negative = (v) => (v < 0 ? "text-rose-700" : "text-gray-900");

/** One figure. `text` is what was typed; undefined = the system's figure. */
function Cell({ label, system, text, disabled, onChange }) {
  const [focused, setFocused] = useState(false);
  const typed = isFigure(text);
  return (
    <>
      <input
        aria-label={label} inputMode="decimal" disabled={disabled}
        value={focused ? (text ?? String(system)) : formatAmount(typed ? text : system)}
        onFocus={(e) => { const el = e.target; setFocused(true); requestAnimationFrame(() => el.select()); }}
        onBlur={() => setFocused(false)}
        onChange={(e) => onChange(sanitizeDecimalInput(e.target.value, 2))}
        className={`h-7 w-full min-w-[104px] border px-1.5 text-right text-xs tabular-nums outline-none focus:border-indigo-500 disabled:cursor-default ${
          typed ? "border-amber-400 bg-transparent font-semibold text-gray-900" : "border-gray-200 bg-transparent text-gray-700"}`}
      />
      <div className="mt-0.5 flex h-4 items-center justify-end gap-1 text-[10px] text-gray-500">
        {typed && (
          <>
            <span className="tabular-nums">System {formatAmount(system)}</span>
            {!disabled && (
              <button type="button" onClick={() => onChange("")} aria-label={`${label}: use the system figure`} title="Use the system figure"
                className="text-gray-500 hover:text-indigo-700"><RotateCcw className="h-3 w-3" /></button>
            )}
          </>
        )}
      </div>
    </>
  );
}

const net = (get) => [get("inflow") - get("outflow"), get("received") - get("paid")];
/** The figure in use, in paise: the typed one, else the system's. */
const figure = (data, textOf, w, field) => {
  const t = textOf(data, w.weekNo, field);
  return paise(isFigure(t) ? t : w[field]);
};
const monthTotal = (data, textOf, field) => data.weeks.reduce((s, w) => s + figure(data, textOf, w, field), 0);

/** Liabilities + Investment = Total, week by week, from the figures on the screen (also those not saved yet). */
function Dashboard({ tables, textOf }) {
  // a month can have its own number of weeks: a week it does not have counts as zero
  const count = Math.max(...tables.flatMap((d) => d.weeks.map((w) => w.weekNo)));
  const columns = [...Array.from({ length: count }, (_, i) => i + 1), null];       // null = all weeks
  const partSum = (d) => (weekNo, field) => {
    if (weekNo === null) return monthTotal(d, textOf, field);
    const w = d.weeks.find((x) => x.weekNo === weekNo);
    return w ? figure(d, textOf, w, field) : 0;
  };
  const sums = tables.map(partSum);
  const groups = [
    ...tables.map((d, i) => ({ name: PARTS[i].label, note: monthLabel(d.month), get: sums[i] })),
    { name: "Total", note: "Liabilities + Investment", get: (weekNo, field) => sums.reduce((s, get) => s + get(weekNo, field), 0) },
  ];
  return (
    <section className={LEGACY.panel}>
      <h2 className={`${LEGACY.bar} px-2.5 py-1 text-[12px] font-bold`}>Budget dashboard</h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1480px] border-collapse text-[12px]">
          <thead className={LEGACY.thead}>
            <tr>
              <th rowSpan={2} className={`${TH} text-left`}>Budget</th>
              <th rowSpan={2} className={`${TH} text-left`}>Particulars</th>
              {columns.map((n) => <th key={n ?? "all"} colSpan={2} className={`${TH} text-center`}>{n ? `W${n}` : "Total"}</th>)}
            </tr>
            <tr>
              {columns.map((n) => ["Booked", "Got / Paid"].map((h) => (
                <th key={`${n}-${h}`} className={`${TH} whitespace-nowrap text-right`}>{h}</th>
              )))}
            </tr>
          </thead>
          <tbody>
            {groups.map((g, at) => {
              const last = at === groups.length - 1;
              return [...ROWS, { label: "Net" }].map((row, n) => (
                <tr key={g.name + row.label} className={last || !row.fields ? SUM : LEGACY.zebra(n)}>
                  {n === 0 && (
                    <td rowSpan={ROWS.length + 1} className={`${TD} whitespace-nowrap align-top font-bold ${last ? "" : "bg-white"}`}>
                      {g.name}<span className="block text-[11px] font-normal text-gray-600">{g.note}</span>
                    </td>
                  )}
                  <td className={`${TD} whitespace-nowrap`}>{row.label}</td>
                  {columns.map((w) => {
                    const pair = row.fields ? row.fields.map(([f]) => g.get(w, f)) : net((f) => g.get(w, f));
                    return pair.map((v, i) => (
                      <td key={`${w}-${i}`} className={`${TD} whitespace-nowrap text-right tabular-nums ${w === null ? SUM : ""} ${negative(v)}`}>{rs(v / 100)}</td>
                    ));
                  })}
                </tr>
              ));
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function MonthTable({ title, data, textOf, onType, disabled }) {
  const { weeks, month } = data;
  const value = (w, field) => figure(data, textOf, w, field);
  const total = (field) => monthTotal(data, textOf, field);
  const columns = [...weeks, null];          // null = the month
  return (
    <section className={LEGACY.panel}>
      <h2 className={`${LEGACY.bar} px-2.5 py-1 text-[12px] font-bold`}>{title}: {monthLabel(month)}</h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1480px] border-collapse text-[12px]">
          <thead className={LEGACY.thead}>
            <tr>
              <th rowSpan={2} className={`${TH} sticky left-0 z-10 w-[120px] bg-[#e6e6e6] text-left`}>Particulars</th>
              {columns.map((w) => (
                <th key={w ? w.weekNo : "month"} colSpan={2} className={`${TH} whitespace-nowrap text-center`}>
                  {w ? <>{w.label} <span className="font-normal">({shortDate(w.start)} – {shortDate(w.end)})</span></> : "Month total"}
                </th>
              ))}
            </tr>
            <tr>
              {columns.map((w) => ["Booked", "Got / Paid"].map((h) => (
                <th key={`${w ? w.weekNo : "m"}-${h}`} className={`${TH} whitespace-nowrap text-right`}>{h}</th>
              )))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row, n) => (
              <tr key={row.label} className={LEGACY.zebra(n)}>
                <td className={`${TD} sticky left-0 z-10 whitespace-nowrap font-semibold ${LEGACY.zebra(n)}`}>{row.label}</td>
                {weeks.map((w) => row.fields.map(([field, name]) => (
                  <td key={w.weekNo + field} style={isFigure(textOf(data, w.weekNo, field)) ? { background: TYPED_BG } : undefined}
                    className="border border-[#d4d4d4] p-0.5 align-top">
                    <Cell label={`${row.label} ${name}, ${w.label} ${monthLabel(month)}`} system={w[field]} disabled={disabled}
                      text={textOf(data, w.weekNo, field)} onChange={(v) => onType(keyOf(month, w.weekNo, field), v)} />
                  </td>
                )))}
                {row.fields.map(([field]) => (
                  <td key={field} className={`${TD} ${SUM} whitespace-nowrap text-right tabular-nums`}>{rs(total(field) / 100)}</td>
                ))}
              </tr>
            ))}
            <tr className={SUM}>
              <td className={`${TD} sticky left-0 z-10 bg-[#ececec]`}>Net</td>
              {columns.map((w) => net(w ? (f) => value(w, f) : total).map((v, i) => (
                <td key={`${w ? w.weekNo : "m"}-${i}`} className={`${TD} whitespace-nowrap text-right tabular-nums ${negative(v)}`}>{rs(v / 100)}</td>
              )))}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Mount with a key per month + scope: typed figures belong to what is on the screen. */
export default function CashFlowInput({ months, projectCode, statuses, reload, onDirty }) {
  const [tables, setTables] = useState(null);
  const [error, setError] = useState("");
  const [typed, setTyped] = useState({});       // unsaved: { "month|week|field": text }, "" = back to the system
  const [saving, setSaving] = useState(false);
  const [saves, setSaves] = useState(0);
  const [part, setPart] = useState("liabilities");
  const [first, second] = months;

  useEffect(() => {
    let live = true;
    Promise.all([first, second].map((month) =>
      apiRequest({ url: `${EP.GET}?${new URLSearchParams({ month, statuses, projectCode })}`, method: "GET" })))
      .then((r) => { if (live) { setTables(r.map((x) => x.data)); setError(""); } })
      .catch((e) => { if (live) setError(e?.message || "Could not load the cash flow"); });
    return () => { live = false; };
  }, [first, second, projectCode, statuses, reload, saves]);

  const savedText = (data, weekNo, field) => {
    const v = data.inputs?.[weekNo]?.[field];
    return v === undefined ? undefined : String(v);
  };
  const textOf = (data, weekNo, field) => typed[keyOf(data.month, weekNo, field)] ?? savedText(data, weekNo, field);

  const changes = useMemo(() => (tables || []).flatMap((d) => d.weeks.flatMap((w) =>
    ROWS.flatMap((r) => r.fields.map(([field]) => {
      const text = typed[keyOf(d.month, w.weekNo, field)];
      const was = d.inputs?.[w.weekNo]?.[field];
      if (text === undefined || (!isFigure(text) ? was === undefined : was !== undefined && paise(text) === paise(was))) return null;
      return { month: d.month, weekNo: w.weekNo, field, amount: isFigure(text) ? text : null };
    })))).filter(Boolean), [tables, typed]);
  const dirty = changes.length > 0;

  useEffect(() => { onDirty(dirty); return () => onDirty(false); }, [dirty, onDirty]);
  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const save = async () => {
    setSaving(true);
    try {
      await apiRequest({ url: EP.SAVE_INPUTS, method: "POST", data: { projectCode, changes } });
      // show what was saved at once, then read it again
      setTables((all) => all.map((d) => {
        const inputs = Object.fromEntries(Object.entries(d.inputs || {}).map(([k, v]) => [k, { ...v }]));
        changes.filter((c) => c.month === d.month).forEach((c) => {
          inputs[c.weekNo] ??= {};
          if (c.amount === null) delete inputs[c.weekNo][c.field]; else inputs[c.weekNo][c.field] = Number(c.amount);
        });
        return { ...d, inputs };
      }));
      setTyped({});
      setSaves((n) => n + 1);
      toast.success("Budgeted cash flow saved");
    } catch (e) {
      toast.error(e?.message || "Could not save");
    } finally {
      setSaving(false);
    }
  };

  if (error) return <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-700">{error}</div>;
  if (!tables) return <div className="flex items-center justify-center gap-2 py-16 text-gray-500"><Loader2 className="h-4 w-4 animate-spin" /> Loading cash flow…</div>;

  const canEdit = tables[0].canEditWeeks;
  const at = PARTS.findIndex((p) => p.value === part);
  const shown = tables[at];
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
        <p className="mr-auto max-w-[75ch]">
          {canEdit
            ? "Figures come from the system. Type over any of them; yellow means typed by hand. Clear a figure to use the system's again."
            : "Figures come from the system. Yellow means typed by hand. You can view them but not change them."}
        </p>
        {canEdit && (
          <>
            {dirty && <span className="text-amber-700">{changes.length} not saved</span>}
            <SaveButton onClick={save} loading={saving} disabled={!dirty || saving} />
          </>
        )}
      </div>
      <Dashboard tables={tables} textOf={textOf} />
      <StepTabs label="Budget input" value={part} onChange={setPart}
        tabs={PARTS.map((p, i) => ({ ...p, label: `${p.label} · ${monthLabel(tables[i].month)}` }))} />
      <MonthTable key={shown.month} data={shown} title={PARTS[at].label} textOf={textOf} disabled={!canEdit || saving}
        onType={(k, v) => setTyped((t) => ({ ...t, [k]: v }))} />
    </div>
  );
}
