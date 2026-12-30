"use client";

/**
 * Fund Heads — where the money of every head is.
 *
 *   Bank-wise     head × bank / cash account   (this project, or all projects together)
 *   Project-wise  head × project               (only when "All projects" is chosen)
 *
 * A shared head has separate money in each account: a payment uses only the account it is paid from.
 * Each figure is the head's OWN available money; rows and columns are totalled.
 * Money lent and not yet repaid is not in "available": it is shown as a loan under
 * the account / project that gave it. Hover it to see who has it, click for the full list.
 */
import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { colourOf, rs } from "./FundHeadParts";

const TD = "border border-[var(--erp-panel-border)] px-2 py-1";
const NUM = `${TD} whitespace-nowrap text-right tabular-nums`;
const NO_BANK = "none";                       // old entries saved without an account
const sum = (list, f) => Math.round(list.reduce((t, x) => t + Number(f(x) || 0), 0) * 100) / 100;
const amtCls = (v) => (v < 0 ? "text-red-600 font-semibold" : v > 0 ? "text-emerald-700 font-semibold" : "text-gray-400");

/** A loan figure: hover = who has the money, click = full list. side "given" | "taken". */
function LoanFigure({ loans, side, title, onOpen, prefix = "" }) {
  if (!loans.length) return null;
  const other = side === "given" ? "borrower" : "lender";
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" onClick={() => onOpen({ title, side, loans })}
          className="whitespace-nowrap tabular-nums text-amber-700 underline decoration-dotted underline-offset-2 hover:text-amber-900">
          {prefix}{rs(sum(loans, (l) => l.outstanding))}
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-[min(420px,90vw)]">
        <div className="mb-0.5 font-semibold">{side === "given" ? "Loaned to" : "Borrowed from"}</div>
        {loans.slice(0, 6).map((l, i) => (
          <div key={i} className="flex justify-between gap-4 tabular-nums">
            <span>{l[other].projectCode} · {l[other].head}{l[other].bank ? ` · ${l[other].bank}` : ""}</span><b>{rs(l.outstanding)}</b>
          </div>
        ))}
        {loans.length > 6 && <div>and {loans.length - 6} more — click to see all</div>}
      </TooltipContent>
    </Tooltip>
  );
}

function LoanDialog({ detail, onClose }) {
  const who = (s) => <><b>{s.projectCode}</b> · {s.head}<div className="text-[11px] text-gray-500">{s.bank || "No account"}</div></>;
  const total = (k) => rs(sum(detail.loans, (l) => l[k]));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="erp-dialog erp-dialog-lg flex max-h-[85vh] flex-col">
        <DialogHeader><DialogTitle>{detail.side === "given" ? "Loan given" : "Loan taken"} — {detail.title}</DialogTitle></DialogHeader>
        <div className="min-h-0 overflow-auto p-3">
          <table className="erp-skin w-full border-collapse text-[12.5px]">
            <thead><tr>
              <th className={`${TD} text-left`}>Given by</th><th className={`${TD} text-left`}>Loaned to</th>
              <th className={NUM}>Lent</th><th className={NUM}>Repaid</th><th className={NUM}>Still owed</th>
            </tr></thead>
            <tbody>
              {detail.loans.map((l, i) => (
                <tr key={i}>
                  <td className={TD}>{who(l.lender)}</td><td className={TD}>{who(l.borrower)}</td>
                  <td className={NUM}>{rs(l.lent)}</td><td className={NUM}>{rs(l.repaid)}</td>
                  <td className={`${NUM} font-semibold text-amber-700`}>{rs(l.outstanding)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr>
              <td className={TD} colSpan={2}>Total</td>
              <td className={NUM}>{total("lent")}</td><td className={NUM}>{total("repaid")}</td><td className={NUM}>{total("outstanding")}</td>
            </tr></tfoot>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * One head × column table. columns: [{ key, label }]; cellKey(cell) / loanKey(loan) say which column
 * a balance / a loan given belongs to; canUse(head, key) false = the head is not used there ("—").
 */
function CrossTable({ title, columns, data, colours, cellKey, loanKey, given, taken, canUse, onOpen }) {
  const { heads, cells } = data;
  const subtree = useMemo(() => {             // head id → ids of the head and everything under it
    const m = {};
    heads.forEach((h) => { m[h.id] = [h.id]; });
    [...heads].reverse().forEach((h) => { if (m[h.parentId]) m[h.parentId].push(...m[h.id]); });
    return m;
  }, [heads]);
  const grid = useMemo(() => {
    const m = {};
    cells.forEach((c) => { const k = `${c.headId}|${cellKey(c)}`; m[k] = (m[k] || 0) + c.available; });
    return m;
  }, [cells, cellKey]);
  const at = (id, key) => Math.round((grid[`${id}|${key}`] || 0) * 100) / 100;
  const own = (id) => sum(columns, (c) => at(id, c.key));
  const hasSubs = heads.some((h) => h.depth > 0);
  const negative = heads.some((h) => columns.some((c) => at(h.id, c.key) < 0));

  return (
    <div className="rounded-sm border border-[#b5b5b5] bg-white">
      <p className="border-b border-[#b5b5b5] bg-[#eef3f7] px-2.5 py-1 text-[12px] font-semibold text-gray-700">{title}</p>
      <div className="overflow-x-auto">
        <table className="erp-skin w-full border-separate border-spacing-0 text-[12.5px] [&_td]:!border-l-0 [&_td]:!border-t-0 [&_th]:!border-l-0 [&_th]:!border-t-0">
          <thead><tr>
            <th className={`${TD} sticky left-0 z-10 min-w-[190px] text-left`}>Head</th>
            {columns.map((c) => <th key={c.key} className={`${TD} min-w-[120px] text-right`} title={c.hint}>{c.label}</th>)}
            <th className={`${TD} min-w-[125px] text-right`}>Total available</th>
            {hasSubs && <th className={`${TD} min-w-[125px] text-right`}>With sub-heads</th>}
            <th className={`${TD} min-w-[115px] text-right`}>Loan given</th>
            <th className={`${TD} min-w-[115px] text-right`}>Loan taken</th>
          </tr></thead>
          <tbody>
            {!heads.length && <tr><td colSpan={columns.length + 5} className="py-6 text-center text-gray-500">No heads yet.</td></tr>}
            {heads.map((h) => {
              const lent = given.filter((l) => l.lender.headId === h.id);
              const total = own(h.id);
              return (
                <tr key={h.id}>
                  <td className={`${TD} sticky left-0 z-10`} title={h.path}
                    style={{ paddingLeft: 12 + h.depth * 16, boxShadow: `inset 4px 0 0 ${colours[h.id]}`,
                      background: `linear-gradient(${colours[h.id]}1c, ${colours[h.id]}1c), #fff` }}>
                    <span className={h.depth ? "" : "font-semibold"}>{h.headName}</span>
                    {h.status !== "Active" && <span className="ml-1 text-[11px] text-gray-500">(inactive)</span>}
                  </td>
                  {columns.map((c) => {
                    const v = at(h.id, c.key);
                    return (
                      <td key={c.key} className={NUM}>
                        {v === 0 && !canUse(h, c.key) ? <span className="text-gray-300" title="This head is not used here">—</span>
                          : <span className={amtCls(v)}>{rs(v)}</span>}
                        <div className="text-[11px] leading-tight empty:hidden">
                          <LoanFigure loans={lent.filter((l) => loanKey(l) === c.key)} side="given" prefix="Loan " title={`${h.path} · ${c.label}`} onOpen={onOpen} />
                        </div>
                      </td>
                    );
                  })}
                  <td className={`${NUM} ${amtCls(total)}`} style={{ backgroundColor: "#edf4fb" }}>{rs(total)}</td>
                  {hasSubs && <td className={NUM}>{subtree[h.id].length > 1 ? rs(sum(subtree[h.id], own)) : ""}</td>}
                  <td className={NUM}><LoanFigure loans={lent} side="given" title={h.path} onOpen={onOpen} /></td>
                  <td className={NUM}><LoanFigure loans={taken.filter((l) => l.borrower.headId === h.id)} side="taken" title={h.path} onOpen={onOpen} /></td>
                </tr>
              );
            })}
          </tbody>
          <tfoot><tr>
            <td className={`${TD} sticky left-0 z-10`}>Total</td>
            {columns.map((c) => (
              <td key={c.key} className={NUM}>
                {rs(sum(heads, (h) => at(h.id, c.key)))}
                <div className="text-[11px] font-normal leading-tight empty:hidden">
                  <LoanFigure loans={given.filter((l) => loanKey(l) === c.key)} side="given" prefix="Loan " title={c.label} onOpen={onOpen} />
                </div>
              </td>
            ))}
            <td className={NUM}>{rs(sum(heads, (h) => own(h.id)))}</td>
            {hasSubs && <td className={NUM} />}
            <td className={NUM}><LoanFigure loans={given} side="given" title="all heads" onOpen={onOpen} /></td>
            <td className={NUM}><LoanFigure loans={taken} side="taken" title="all heads" onOpen={onOpen} /></td>
          </tr></tfoot>
        </table>
      </div>
      {negative && (
        <p className="px-2.5 py-1 text-[11px] text-gray-600">
          Red = more was paid from this account than came into it for that head, from before each account had its own money. Correct it with Adjust balance.
        </p>
      )}
    </div>
  );
}

const bankOfCell = (c) => c.bankId ?? NO_BANK;
const bankOfLoan = (l) => l.lender.bankId ?? NO_BANK;
const projectOfCell = (c) => c.projectCode;
const projectOfLoan = (l) => l.lender.projectCode;

/** scope = project code, "" = all projects. */
export default function FundBreakdown({ scope, refreshKey }) {
  const [state, setState] = useState({ scope: null, data: null, error: "" });
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    let live = true;
    apiRequest({ url: `${API_ENDPOINTS.FINANCE.FUND_HEAD.BREAKDOWN}?projectCode=${encodeURIComponent(scope)}`, method: "GET" })
      .then((r) => { if (live) setState({ scope, data: r.data, error: "" }); })
      .catch((e) => { if (live) setState({ scope, data: null, error: e?.message || "Could not load the breakdown" }); });
    return () => { live = false; };
  }, [scope, refreshKey]);

  const { data, error } = state;
  const colours = useMemo(() => {             // sub-heads take the colour of their top-level head
    const m = {};
    let root = -1, colour;
    (data?.heads || []).forEach((h) => { if (h.depth === 0) colour = colourOf(h.headName, ++root); m[h.id] = colour; });
    return m;
  }, [data]);

  if (state.scope !== scope) {
    return <div className="rounded-sm border border-[#b5b5b5] bg-white py-8"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></div>;
  }
  if (!data) return <p className="rounded-sm border border-[#b5b5b5] bg-white p-4 text-center text-[13px] text-red-600">{error}</p>;

  const given = data.loans.filter((l) => !scope || l.lender.projectCode === scope);
  const taken = data.loans.filter((l) => !scope || l.borrower.projectCode === scope);
  const noBank = data.cells.some((c) => c.bankId == null) || given.some((l) => l.lender.bankId == null);
  const bankCols = [
    ...data.banks.map((b) => ({ key: b.id, label: b.label })),
    ...(noBank ? [{ key: NO_BANK, label: "No account", hint: "Old entries saved without a bank / cash account" }] : []),
  ];
  const common = { data, colours, given, taken, onOpen: setDetail };

  return (
    <TooltipProvider delayDuration={150}>
      <CrossTable {...common} title={scope ? `Bank-wise available funds — project ${scope}` : "Bank-wise available funds — all projects together"}
        columns={bankCols} cellKey={bankOfCell} loanKey={bankOfLoan}
        canUse={(h, k) => k !== NO_BANK && (h.bankIds === null || h.bankIds.includes(k))} />
      {!scope && (
        <CrossTable {...common} title="Project-wise available funds" columns={data.projects.map((p) => ({ key: p, label: p }))}
          cellKey={projectOfCell} loanKey={projectOfLoan} canUse={() => true} />
      )}
      {detail && <LoanDialog detail={detail} onClose={() => setDetail(null)} />}
    </TooltipProvider>
  );
}
