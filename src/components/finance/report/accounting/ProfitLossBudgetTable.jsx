"use client";

/**
 * Profit & Loss — Budget vs Actual (project analysis view).
 *
 * Same Group → Sub Group → Account tree as the P&L, with per-account columns
 * the backend computes from each source module (profit-loss API, ?analysis=1):
 *
 *   Order / Budget  income: approved sale orders excl. GST (the order value)
 *                   expense: Budget module — direct CC (qty × per-unit value)
 *                   + project / employee overheads
 *   Work Done       income: certified value · expense: cost incurred (incl.
 *                   services received, not yet billed)
 *   Billed          income: sale invoices · expense: vendor bills + directly
 *                   booked costs
 *   Actual          the ledger figure (same as the other P&L views)
 *
 * Every amount column has a % beside it: the row's share of total Sale
 * (section A) in the SAME column — the reading the Budget screen uses
 * (overhead % of order value). Variance = Budget − Actual; "% of Budget" =
 * Actual ÷ Budget.
 *
 * buildBudgetRows() feeds the table, the PDF and the Excel export, so the
 * three can never disagree. Group rows sum their accounts.
 *
 * Columns: drag a column group (Amount + %) to reorder it, drag a header edge
 * to resize (useResizableTable — order saved per user).
 *
 * The table scrolls inside its own box: the two header rows stay at the top
 * and the result row (C. Profit / Loss) stays at the bottom while scrolling.
 */

import { useMemo, useState, useCallback } from "react";
import RowHint from "./RowHint";
import { ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, FileSearch } from "lucide-react";
import { formatAmount } from "@/helper/numberFormatter";
import { useResizableTable } from "@/hooks/useResizableTable";
import { isSearchHit, forcedOpenIds, isRowVisible, hitProps } from "./reportSearch";


export const BUDGET_COLS = [
  { key: "budget",   label: "Order / Budget" },
  { key: "workDone", label: "Work Done" },
  { key: "billed",   label: "Billed" },
  { key: "net",      label: "Actual" },
];
const KEYS = BUDGET_COLS.map((c) => c.key);

const zero = () => KEYS.reduce((a, k) => ({ ...a, [k]: 0 }), {});
const add = (a, b) => KEYS.reduce((o, k) => ({ ...o, [k]: (a[k] || 0) + (Number(b?.[k]) || 0) }), {});

function flatten(groups, prefix, income) {
  const rows = [];
  const pushAcc = (a, depth, ancestors, parent) =>
    rows.push({
      type: "acc", id: `${prefix}_a_${a.ccId}_${parent}`, depth, ancestors,
      code: a.ccCode, label: a.ccName, ccId: a.ccId, vals: add(zero(), a), income, hint: a._hint,
      reconType: a._reconType,       // e.g. STOCK rows reconcile to their item list
    });
  const walkSg = (sg, depth, ancestors) => {
    const id = `${prefix}_sg_${sg.subGroupId}`;
    const idx = rows.length;
    rows.push(null);
    let tot = zero();
    (sg.children || []).forEach((c) => { tot = add(tot, walkSg(c, depth + 1, [...ancestors, id])); });
    (sg.accounts || []).forEach((a) => { pushAcc(a, depth + 1, [...ancestors, id], id); tot = add(tot, a); });
    rows[idx] = { type: "grp", id, depth, ancestors, code: sg.subGroupCode || "", label: sg.subGroupName, vals: tot, income };
    return tot;
  };
  let section = zero();
  (groups || []).forEach((g) => {
    const id = `${prefix}_g_${g.groupId}`;
    const idx = rows.length;
    rows.push(null);
    let tot = zero();
    (g.subGroups || []).forEach((sg) => { tot = add(tot, walkSg(sg, 1, [id])); });
    (g.accounts || []).forEach((a) => { pushAcc(a, 1, [id], id); tot = add(tot, a); });
    rows[idx] = { type: "grp", id, depth: 0, ancestors: [], code: "", label: g.groupName, vals: tot, income, top: true, hint: g.hint };
    section = add(section, tot);
  });
  return { rows, section };
}

/** All rows (sections, groups, accounts, result) with values; base = Sale totals per column. */
export function buildBudgetRows(incomeGroups, expenseGroups) {
  const inc = flatten(incomeGroups, "inc", true);
  const exp = flatten(expenseGroups, "exp", false);
  const result = KEYS.reduce(
    (o, k) => ({ ...o, [k]: (inc.section[k] || 0) - (exp.section[k] || 0) }), {});
  const rows = [
    { type: "section", id: "A", label: "A. Income / Revenue", vals: inc.section, income: true, cls: "bg-[#d7eadd] text-[#14532d] border-t border-[#9cc8aa]" },
    ...inc.rows,
    { type: "section", id: "B", label: "B. Expenses", vals: exp.section, income: false, cls: "bg-[#f2dada] text-[#7f1d1d] border-t border-[#d9a3a3]" },
    ...exp.rows,
    { type: "section", id: "C", label: result.net >= 0 ? "C. Profit (A − B)" : "C. Loss (A − B)", vals: result, income: true, cls: "bg-white text-[#0f172a] border-t-2 border-t-[#475569] border-b-[3px] border-b-[#475569] border-double" },
  ];
  return { rows, base: inc.section };
}

export const pctOf = (v, base) => (base && v ? (v / base) * 100 : null);
export const variance = (vals) => (vals.budget ? vals.budget - vals.net : null);
export const usedPct = (vals) => (vals.budget ? (vals.net / vals.budget) * 100 : null);

// Income rows in muted greens, expense rows in muted reds, lighter with
// each level, plus a thin left marker on top-level groups.
const SHADES = {
  income:  ["bg-[#e7f2ea] text-[#14532d] font-semibold", "bg-[#f1f8f3] text-[#166534] font-medium", "bg-[#f7fbf8] text-[#166534] font-medium"],
  expense: ["bg-[#f7e8e8] text-[#7f1d1d] font-semibold", "bg-[#fbf1f1] text-[#991b1b] font-medium", "bg-[#fdf7f7] text-[#991b1b] font-medium"],
};
const groupShade = (r) => {
  const set = SHADES[r.income ? "income" : "expense"];
  return `${set[Math.min(r.depth || 0, set.length - 1)]} hover:brightness-[0.97]`;
};
const groupMarker = (r) => (r.income ? "border-l-[3px] border-l-[#15803d]" : "border-l-[3px] border-l-[#b91c1c]");

function Amt({ v, strong, dark }) {
  if (!v) return <span className={dark ? "text-white/50" : "text-[#9ca3af]"}>—</span>;
  const neg = v < 0 ? (dark ? "text-[#fecaca]" : "text-[#b91c1c]") : "";
  return <span className={`tabular-nums ${strong ? "font-semibold" : ""} ${neg}`}>{formatAmount(v)}</span>;
}

function Pct({ v, dark }) {
  if (v == null) return <span className={dark ? "text-white/40" : "text-[#cbd5e1]"}>—</span>;
  return <span className={`tabular-nums ${dark ? "text-white/85" : "text-[#6b7280]"}`}>{v.toFixed(2)}%</span>;
}

function VarianceCells({ vals, income, dark }) {
  const v = variance(vals);
  const u = usedPct(vals);
  const muted = dark ? "text-white/50" : "text-[#9ca3af]";
  if (v == null) return <><td className={`px-2 text-right ${muted}`}>—</td><td className={`px-2 text-right ${muted}`}>—</td></>;
  const adverse = income ? v > 0 : v < 0;          // income short of order / cost over budget
  if (dark) {
    return (
      <>
        <td className={`px-2 text-right tabular-nums ${adverse ? "text-[#fecaca]" : "text-[#bbf7d0]"}`}>{formatAmount(v)}</td>
        <td className="px-2 text-right tabular-nums text-white">{u.toFixed(1)}%</td>
      </>
    );
  }
  return (
    <>
      <td className={`px-2 text-right tabular-nums ${adverse ? "text-[#b91c1c]" : "text-[#15803d]"}`}>{formatAmount(v)}</td>
      <td className={`px-2 text-right tabular-nums ${!income && u > 100 ? "text-[#b91c1c] font-semibold" : "text-[#374151]"}`}>{u.toFixed(1)}%</td>
    </>
  );
}

export default function ProfitLossBudgetTable({ incomeGroups, expenseGroups, analysis, onReconcile, searchTerm = "" }) {
  const [collapsed, setCollapsed] = useState(new Set());
  const { rows, base } = useMemo(() => buildBudgetRows(incomeGroups, expenseGroups), [incomeGroups, expenseGroups]);

  const toggle = useCallback((id) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  // Column groups (Amount + %) can be dragged to reorder; every leaf column
  // can be resized from its header edge. Order is remembered per user.
  const GROUPS = useMemo(() => [...BUDGET_COLS.map((c) => ({ id: c.key, label: c.label })),
    { id: "variance", label: "Budget vs Actual" }], []);
  const { columnOrder: savedOrder, tableRef, getThProps } = useResizableTable({
    columns: GROUPS, storageKey: "accountingPLBudgetVsActual",
  });
  // a saved order may still list a column that no longer exists (e.g. Stock)
  const columnOrder = useMemo(() => {
    const known = savedOrder.filter((id) => GROUPS.some((g) => g.id === id));
    return [...known, ...GROUPS.map((g) => g.id).filter((id) => !known.includes(id))];
  }, [savedOrder, GROUPS]);

  const forced = useMemo(() => forcedOpenIds(rows, searchTerm), [rows, searchTerm]);

  // Expand all / Collapse all: every group and sub-group row
  const groupIds = useMemo(() => rows.filter((r) => r.type === "grp").map((r) => r.id), [rows]);
  const allCollapsed = groupIds.length > 0 && groupIds.every((id) => collapsed.has(id));
  const expandAll = () => setCollapsed(new Set());
  const collapseAll = () => setCollapsed(new Set(groupIds));

  const draft = analysis?.budgetsDraftUsed || [];
  const resultRow = rows.find((r) => r.id === "C");
  const cells = (vals, strong, income, dark = false) =>
    columnOrder.map((id) => (id === "variance"
      ? <VarianceCells key={id} vals={vals} income={income} dark={dark} />
      : [
        <td key={id} className="px-2 text-right"><Amt v={vals[id]} strong={strong} dark={dark} /></td>,
        <td key={`${id}%`} className={`px-1.5 text-right text-[11px] border-r ${dark ? "border-white/15" : "border-[#eef2f7]"}`}><Pct v={pctOf(vals[id], base[id])} dark={dark} /></td>,
      ]));

  return (
    <div className="space-y-2">
      <div className="flex justify-end gap-1.5">
        <button
          type="button"
          onClick={expandAll}
          disabled={!groupIds.length || collapsed.size === 0}
          className="flex items-center gap-1 px-2.5 py-[5px] border border-[#d1d5db] text-[11px] text-[#374151] bg-white hover:bg-[#f3f4f6] disabled:opacity-40"
        >
          <ChevronsUpDown size={12} /> Expand all
        </button>
        <button
          type="button"
          onClick={collapseAll}
          disabled={!groupIds.length || allCollapsed}
          className="flex items-center gap-1 px-2.5 py-[5px] border border-[#d1d5db] text-[11px] text-[#374151] bg-white hover:bg-[#f3f4f6] disabled:opacity-40"
        >
          <ChevronsDownUp size={12} /> Collapse all
        </button>
      </div>
      <div className="text-[11px] text-[#475569] leading-relaxed border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2">
        <b>Order / Budget</b> income: approved sale orders (excl. GST) · expense: Budget module — direct CC (qty × per-unit value)
        + project / employee overheads, whole contract (not date-filtered).{" "}
        <b>Work Done</b> income: certified · expense: cost incurred incl. services received not yet billed.{" "}
        <b>Billed</b> sale invoices / vendor bills + directly booked costs.{" "}
        <b>Actual</b> = ledger. <b>%</b> = share of Sale (A) in the same column. Variance = Budget − Actual.
        {draft.length > 0 && (
          <span className="ml-1 font-semibold text-[#b45309]">Draft budget used (none approved yet): {draft.join(", ")}.</span>
        )}
      </div>
      {/* own scroll box: header pinned on top, result row pinned at the bottom */}
      {/* shrinks to the rows when there are few (no empty band under the result row) */}
      <div className="border border-[#d1d5db] overflow-auto max-h-[calc(100vh-260px)]">
        <table ref={tableRef} className="w-full text-[12px] border-collapse min-w-[1250px]">
          <thead className="sticky top-0 z-20 shadow-[0_1px_0_#1f2d3d]">
            <tr className="bg-[#1f2d3d] text-white text-[11px]">
              <th rowSpan={2} className="px-2 py-[6px] text-left w-[70px]">Code</th>
              <th rowSpan={2} className="px-2 py-[6px] text-left" data-col-min="180">Particulars</th>
              {columnOrder.map((id) => {
                const g = GROUPS.find((x) => x.id === id);
                return (
                  <th key={id} colSpan={2} {...getThProps(id, "px-2 py-[4px] text-center border-l border-[#3f5568]")}>
                    {g?.label}
                  </th>
                );
              })}
            </tr>
            <tr className="bg-[#2f4256] text-[#e2e8f0] text-[10.5px]">
              {columnOrder.map((id) => (id === "variance"
                ? [
                  <th key={id} className="px-2 py-[3px] text-right border-l border-[#3f5568]">Variance</th>,
                  <th key={`${id}%`} className="px-2 py-[3px] text-right" data-col-resize-last="true">% of Budget</th>,
                ]
                : [
                  <th key={id} className="px-2 py-[3px] text-right border-l border-[#3f5568]">Amount</th>,
                  <th key={`${id}%`} className="px-1.5 py-[3px] text-right">%</th>,
                ]))}
            </tr>
          </thead>
          <tbody>
            {rows
              .filter((r) => r.id !== "C" && isRowVisible(r, collapsed, forced))
              .map((r) => {
                if (r.type === "section") {
                  return (
                    <tr key={r.id} className={`${r.cls} font-semibold border-b border-[#cbd5e1]`}>
                      <td className="px-2 py-[6px]" colSpan={2}>{r.label}</td>
                      {cells(r.vals, true, r.income)}
                    </tr>
                  );
                }
                const pad = { paddingLeft: `${8 + r.depth * 14}px` };
                if (r.type === "grp") {
                  return (
                    <tr
                      key={r.id}
                      onClick={() => toggle(r.id)}
                      title={collapsed.has(r.id) ? "Click to expand" : "Click to collapse"}
                      className={`${groupShade(r)} cursor-pointer select-none border-b border-[#e5e7eb]`}
                    >
                      <td className={`px-2 py-[5px] ${r.depth === 0 ? groupMarker(r) : ""}`} colSpan={2} style={pad}>
                        <span className="inline-flex items-center gap-1">
                          {collapsed.has(r.id) ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
                          {r.label}
                          <RowHint text={r.hint} />
                        </span>
                      </td>
                      {cells(r.vals, r.top, r.income)}
                    </tr>
                  );
                }
                return (
                  <tr key={r.id} {...hitProps(isSearchHit(r, searchTerm))} className="border-b border-[#f1f5f9] hover:bg-[#f8fafc]">
                    <td className="px-2 py-[4px] font-mono text-[11px] text-[#64748b]" style={pad}>{r.code}</td>
                    <td className="px-2 py-[4px] text-[#1f2937]">
                      <span className="inline-flex items-center gap-1">
                        {r.label}
                        <RowHint text={r.hint} />
                        {onReconcile && (
                          <button type="button" title="Reconcile" onClick={() => onReconcile(r.reconType || "CC", r.ccId, `${r.code} - ${r.label}`)}
                                  className="text-[#94a3b8] hover:text-[#1c3a5e]">
                            <FileSearch size={12} />
                          </button>
                        )}
                      </span>
                    </td>
                    {cells(r.vals, false, r.income)}
                  </tr>
                );
              })}
          </tbody>
          {resultRow && (
            <tfoot className="sticky bottom-0 z-10 shadow-[0_-2px_0_#475569]">
              {/* solid row background so scrolled rows never show through */}
              <tr className="bg-white text-[#0f172a] font-semibold">
                <td className="px-2 py-[7px]" colSpan={2}>{resultRow.label}</td>
                {cells(resultRow.vals, true, resultRow.income)}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
