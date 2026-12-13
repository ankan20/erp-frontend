"use client";

// Right-side sheet with context-aware history for the field / row the user is
// working on (last purchase rates of an item, receipts on a PO line, …).
// Data comes from GET /suggestions/<context> — see erp_backend
// HISTORICAL_SUGGESTIONS_PLAN.md. Read-only: nothing here changes the form.

import Link from "next/link";
import { ExternalLink, History, Loader2, RefreshCw } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { docRoute, fmtAmt, fmtDate, fmtPercent, fmtQty } from "@/components/master/traceability/wbUtils";
import Kbd from "@/components/shortcuts/Kbd";

function fmt(kind, v) {
  if (v === null || v === undefined || v === "") return "—";
  if (kind === "money") return fmtAmt(v);
  if (kind === "qty") return fmtQty(v);
  if (kind === "percent") return fmtPercent(v);
  if (kind === "date") return fmtDate(v);
  if (kind === "count") return String(v);
  return String(v);
}

// "+7.1%" vs a reference value; colour says whether the current value is high
function Delta({ current, reference, label, higherIsBad = true }) {
  if (current === null || current === undefined || current === "" || !reference) return null;
  const pct = ((Number(current) - Number(reference)) / Number(reference)) * 100;
  if (!Number.isFinite(pct)) return null;
  const abs = Math.abs(pct);
  const bad = higherIsBad ? pct > 0 : pct < 0;
  const tone = abs < 2 ? "text-gray-600 bg-gray-100" : bad ? (abs > 10 ? "text-red-700 bg-red-50" : "text-amber-700 bg-amber-50") : "text-emerald-700 bg-emerald-50";
  return (
    <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${tone}`}>
      {pct > 0 ? "+" : ""}
      {pct.toFixed(1)}% {label}
    </span>
  );
}

function CompareStrip({ data, current, currentLabel }) {
  const key = data?.compareKey;
  if (!key || current === null || current === undefined || current === "" || Number.isNaN(Number(current))) return null;
  const stats = Object.fromEntries((data.stats || []).map((s) => [s.key, s.value]));
  const kind = key === "qty" ? "qty" : "money";
  const showDelta = key === "rate" || key === "amount";
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-blue-200 bg-blue-50/60 px-3 py-2">
      <span className="text-[11px] font-medium uppercase tracking-wide text-blue-700">{currentLabel || "Current"}</span>
      <span className="text-sm font-bold text-gray-900">{fmt(kind, current)}</span>
      {showDelta && <Delta current={current} reference={stats.last} label="vs last" />}
      {showDelta && <Delta current={current} reference={stats.avg} label="vs average" />}
      {showDelta && stats.vendorLast ? <Delta current={current} reference={stats.vendorLast} label="vs this vendor" /> : null}
      {key === "qty" && stats.balance !== undefined && Number(current) > Number(stats.balance) ? (
        <span className="rounded bg-red-50 px-1.5 py-0.5 text-[11px] font-semibold text-red-700">more than balance</span>
      ) : null}
    </div>
  );
}

function Stats({ stats }) {
  if (!stats?.length) return null;
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
      {stats.map((s) => (
        <div key={s.key} className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5">
          <div className="truncate text-[10px] font-medium uppercase tracking-wide text-gray-500" title={s.label}>
            {s.label}
          </div>
          <div className="text-[13px] font-semibold text-gray-800">{fmt(s.kind, s.value)}</div>
        </div>
      ))}
    </div>
  );
}

function SectionTable({ sec, compareKey, current }) {
  const cols = sec.columns || [];
  return (
    <div className="space-y-1.5">
      <h4 className="text-[12px] font-semibold text-gray-700">{sec.title}</h4>
      {!sec.rows?.length ? (
        <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 px-3 py-4 text-center text-[12px] text-gray-500">
          {sec.empty}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="w-full text-[12px]">
            <thead className="bg-gray-50 text-gray-600">
              <tr>
                {cols.map((c) => (
                  <th key={c.key} className={`whitespace-nowrap px-2 py-1.5 font-medium ${c.align === "right" ? "text-right" : "text-left"}`}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {sec.rows.map((r, i) => {
                const href = docRoute(r.docType, r.docId, r);
                return (
                  <tr key={`${r.docType || ""}-${r.docId || ""}-${i}`} className="hover:bg-blue-50/40">
                    {cols.map((c) => {
                      let v = fmt(c.kind, r[c.key]);
                      const highlight =
                        compareKey && c.key === compareKey && current !== undefined && current !== "" && r[c.key] !== null &&
                        Number(r[c.key]) === Number(current);
                      if (c.key === "docNo" && href) {
                        v = (
                          <Link href={href} target="_blank" className="inline-flex items-center gap-1 font-medium text-blue-700 hover:underline">
                            {r.docNo}
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        );
                      }
                      if (c.key === "diff" && r.diff) {
                        v = <span className={r.diff > 0 ? "text-red-600" : "text-emerald-600"}>{r.diff > 0 ? "+" : ""}{fmtAmt(r.diff)}</span>;
                      }
                      return (
                        <td
                          key={c.key}
                          className={`whitespace-nowrap px-2 py-1.5 ${c.align === "right" ? "text-right tabular-nums" : ""} ${highlight ? "font-semibold text-blue-700" : "text-gray-700"}`}
                        >
                          {v}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function HistorySuggestSheet({
  open,
  onOpenChange,
  data,
  loading,
  error,
  onRetry,
  current,
  currentLabel,
  scope,
  onScope,
  vendorOnly,
  onVendorOnly,
  canScope,
  canVendorOnly,
  onCloseAutoFocus,
}) {
  const subject = data?.subject;
  const links = data?.links || {};
  const filters = data?.filters || [];
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" onCloseAutoFocus={onCloseAutoFocus} className="w-full gap-0 overflow-y-auto p-0 data-[side=right]:sm:max-w-3xl">
        <SheetHeader className="border-b border-gray-200 pr-12">
          <SheetTitle className="flex items-center gap-2 text-[15px]">
            <History className="h-4 w-4 text-blue-600" />
            {data?.title || "History"}
          </SheetTitle>
          <SheetDescription className="text-[12px]">
            {subject ? (
              <>
                {subject.code ? <span className="font-medium text-gray-700">{subject.code}</span> : null}
                {subject.name ? <span> · {subject.name}</span> : null}
                {subject.unit ? <span> · {subject.unit}</span> : null}
                {subject.docNo ? <span> · {subject.docNo}</span> : null}
              </>
            ) : (
              "Approved records from the projects you can access."
            )}
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-4 p-4">
          {(filters.includes("scope") || filters.includes("vendorOnly")) && (
            <div className="flex flex-wrap items-center gap-2 text-[12px]">
              {filters.includes("scope") && canScope && (
                <div className="inline-flex overflow-hidden rounded-md border border-gray-300">
                  {[
                    ["all", "All my projects"],
                    ["project", "This project"],
                  ].map(([v, l]) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => onScope(v)}
                      className={`px-2.5 py-1 ${scope === v ? "bg-blue-600 text-white" : "bg-white text-gray-700 hover:bg-gray-50"}`}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              )}
              {filters.includes("vendorOnly") && canVendorOnly && (
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-gray-700">
                  <input type="checkbox" checked={vendorOnly} onChange={(e) => onVendorOnly(e.target.checked)} />
                  This party only
                </label>
              )}
              <button type="button" onClick={onRetry} className="ml-auto inline-flex items-center gap-1 text-gray-500 hover:text-gray-800" title="Refresh">
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </button>
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-gray-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading history…
            </div>
          ) : error ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-3 text-[12px] text-red-700">
              {error}{" "}
              <button type="button" onClick={onRetry} className="font-semibold underline">
                Try again
              </button>
            </div>
          ) : data ? (
            <>
              <CompareStrip data={data} current={current} currentLabel={currentLabel} />
              <Stats stats={data.stats} />
              {(data.sections || []).map((sec) => (
                <SectionTable key={sec.key} sec={sec} compareKey={data.compareKey} current={current} />
              ))}
              {(links.item360 || subject?.id || links.vendor360 || links.itemTrace) && (
                <div className="flex flex-wrap gap-3 border-t border-gray-100 pt-3 text-[12px]">
                  {subject?.id && data.context?.startsWith("item_") && (
                    <Link href={`/deep-search/item/${subject.id}`} target="_blank" className="inline-flex items-center gap-1 text-blue-700 hover:underline">
                      Full item 360 view <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                  {links.vendor360 && (
                    <Link href={`/deep-search/vendor/${links.vendor360}`} target="_blank" className="inline-flex items-center gap-1 text-blue-700 hover:underline">
                      Vendor 360 view <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                </div>
              )}
            </>
          ) : null}

          <p className="text-[11px] text-gray-400">
            Only final-approved records from projects you have access to. Press <Kbd combo="Ctrl+Q" /> in any item row to open this; Esc to close.
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
