"use client";

import { useMemo, useState } from "react";
import { AlertOctagon, AlertTriangle, CheckCircle2, Info } from "lucide-react";

const SEVERITY = {
  error: { icon: AlertOctagon, bar: "bg-red-500", iconCls: "text-red-600", label: "Mismatch", plural: "Mismatches" },
  warning: { icon: AlertTriangle, bar: "bg-amber-500", iconCls: "text-amber-600", label: "Pending", plural: "Pending" },
  info: { icon: Info, bar: "bg-[#9fb3c8]", iconCls: "text-[#3b6ea5]", label: "Note", plural: "Notes" },
};
const RANK = { error: 0, warning: 1, info: 2 };

export function countExceptions(list = []) {
  return list.reduce((a, e) => ({ ...a, [e.severity]: (a[e.severity] || 0) + 1 }), { error: 0, warning: 0, info: 0 });
}

/**
 * Issues grouped under the document they belong to (worst first), so a sale
 * order with four open points reads as one block, not four lines that all
 * start with the same number. Flow-wide notes come last.
 */
export default function ExceptionsPanel({ exceptions = [], nodesByKey = {}, onDoc }) {
  const [filter, setFilter] = useState("all");
  const counts = useMemo(() => countExceptions(exceptions), [exceptions]);

  const groups = useMemo(() => {
    const shown = exceptions.filter((e) => filter === "all" || e.severity === filter);
    const map = new Map();
    for (const e of shown) {
      const k = e.docKey || "__flow";
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(e);
    }
    return [...map.entries()]
      .map(([k, list]) => ({ key: k, node: nodesByKey[k], list: list.sort((a, b) => RANK[a.severity] - RANK[b.severity]) }))
      .sort((a, b) => (a.key === "__flow") - (b.key === "__flow") || RANK[a.list[0].severity] - RANK[b.list[0].severity]);
  }, [exceptions, filter, nodesByKey]);

  if (!exceptions.length) {
    return (
      <div className="flex items-center gap-2 rounded-[6px] border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-[13px] text-emerald-800">
        <CheckCircle2 className="h-4 w-4" /> Nothing open: no pending quantities, mismatches or notes in this flow.
      </div>
    );
  }

  // "SI/…/0058: ₹ 1,50,000 …" → "₹ 1,50,000 …" once the group header names the document
  const strip = (msg, node) => {
    if (!node?.docNo) return msg;
    for (const p of [`${node.docNo}: `, `${node.typeLabel} ${node.docNo} `]) if (msg.startsWith(p)) return msg.slice(p.length).replace(/^./, (c) => c.toUpperCase());
    return msg;
  };

  return (
    <div className="space-y-2.5">
      <div className="inline-flex flex-wrap rounded-[5px] border border-[#b9cadb] bg-[#f3f7fb] p-0.5 text-[12px]" role="group" aria-label="Show">
        {[["all", `All ${exceptions.length}`], ...["error", "warning", "info"].filter((k) => counts[k]).map((k) => [k, `${SEVERITY[k].plural} ${counts[k]}`])].map(([k, label]) => (
          <button
            key={k}
            type="button"
            aria-pressed={filter === k}
            onClick={() => setFilter(k)}
            className={`rounded-[4px] px-2.5 py-1 font-medium ${filter === k ? "bg-[#1c3a5e] text-white" : "text-[#1c3a5e] hover:bg-white"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-[6px] border border-[#c9d8e6] bg-white">
        {groups.map((g) => (
          <section key={g.key} className="border-b border-[#e8edf2] last:border-b-0">
            <header className="flex items-center gap-2 bg-[#f7fafd] px-3 py-1.5">
              {g.key === "__flow" ? (
                <span className="text-[12px] font-semibold text-[#1c3a5e]">This flow</span>
              ) : (
                <button type="button" onClick={() => onDoc(g.key)} className="min-w-0 truncate text-left text-[12.5px] font-semibold text-[#1c3a5e] hover:underline" title="Show in flow">
                  {g.node?.docNo || "Document"}
                  <span className="ml-1.5 font-normal text-gray-500">{g.node?.typeLabel}</span>
                </button>
              )}
              <span className="ml-auto shrink-0 text-[11px] text-gray-500">{g.list.length > 1 ? `${g.list.length} points` : ""}</span>
            </header>
            <ul>
              {g.list.map((e, i) => {
                const cfg = SEVERITY[e.severity] || SEVERITY.info;
                const Icon = cfg.icon;
                return (
                  <li key={i} className="relative flex items-start gap-2 py-1.5 pl-4 pr-3 text-[12.5px] text-gray-800">
                    <span aria-hidden className={`absolute inset-y-1 left-0 w-[3px] rounded-r ${cfg.bar}`} />
                    <Icon className={`mt-[2px] h-3.5 w-3.5 shrink-0 ${cfg.iconCls}`} aria-label={cfg.label} />
                    <span className="flex-1 leading-snug">{strip(e.message, g.node)}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
