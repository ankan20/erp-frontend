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
import RateTrend from "./RateTrend";

function fmt(kind, v) {
  if (v === null || v === undefined || v === "") return "—";
  if (kind === "money") return fmtAmt(v);
  if (kind === "qty") return fmtQty(v);
  if (kind === "percent") return fmtPercent(v);
  if (kind === "date") return fmtDate(v);
  if (kind === "count") return String(v);
  return String(v);
}

// "▲ +7.1% vs last" as plain coloured text (red = dearer, green = cheaper)
function Delta({ current, reference, label, higherIsBad = true }) {
  if (current === null || current === undefined || current === "" || !reference) return null;
  const pct = ((Number(current) - Number(reference)) / Number(reference)) * 100;
  if (!Number.isFinite(pct)) return null;
  const bad = higherIsBad ? pct > 0 : pct < 0;
  const tone = Math.abs(pct) < 0.05 ? "text-gray-700" : bad ? "text-red-700" : "text-green-700";
  return (
    <span className={`whitespace-nowrap ${tone}`}>
      <b>
        {pct > 0 ? "▲ +" : pct < 0 ? "▼ " : ""}
        {pct.toFixed(1)}%
      </b>{" "}
      {label}
    </span>
  );
}

const TH = "border border-[#b5b5b5] bg-[#D3D3D3] px-2 py-1 font-semibold text-gray-800";
const TD = "border border-[#d4d4d4] px-2 py-1";

function CompareStrip({ data, current, currentLabel }) {
  const key = data?.compareKey;
  if (!key || current === null || current === undefined || current === "" || Number.isNaN(Number(current))) return null;
  const stats = Object.fromEntries((data.stats || []).map((s) => [s.key, s.value]));
  const kind = key === "qty" ? "qty" : "money";
  const showDelta = key === "rate" || key === "amount";
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border border-[#b5b5b5] bg-[#edf8ed] px-2 py-1.5 text-[12px]">
      <span className="text-gray-700">
        {currentLabel || "Current"}: <b className="text-[13px] text-gray-900">{fmt(kind, current)}</b>
      </span>
      {showDelta && <Delta current={current} reference={stats.last} label="vs last" />}
      {showDelta && <Delta current={current} reference={stats.avg} label="vs average" />}
      {showDelta && stats.vendorLast ? <Delta current={current} reference={stats.vendorLast} label="vs this vendor" /> : null}
      {key === "qty" && stats.balance !== undefined && Number(current) > Number(stats.balance) ? (
        <b className="text-red-700">More than balance</b>
      ) : null}
    </div>
  );
}

// stats as one plain two-row table: labels on grey, values below
function Stats({ stats }) {
  if (!stats?.length) return null;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[12px]">
        <thead>
          <tr>
            {stats.map((s) => (
              <th key={s.key} className={`${TH} whitespace-nowrap text-left`}>
                {s.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {stats.map((s) => (
              <td key={s.key} className={`${TD} whitespace-nowrap font-semibold tabular-nums text-gray-900`}>
                {fmt(s.kind, s.value)}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

// a rate list (dated rows with a rate) gets a chart and a "Change" column
const isRateSection = (sec) => {
  const keys = (sec.columns || []).map((c) => c.key);
  return keys.includes("rate") && keys.includes("date") && keys.includes("docNo") && (sec.rows?.length || 0) > 0;
};

function SectionTable({ sec, compareKey, current }) {
  const rateList = isRateSection(sec);
  const cols = [];
  for (const c of sec.columns || []) {
    cols.push(c);
    if (rateList && c.key === "rate") cols.push({ key: "__chg", label: "Change", align: "right" });
  }
  return (
    <div>
      <div className="border border-b-0 border-[#b5b5b5] bg-[#DCE8D2] px-2 py-1 text-[12px] font-semibold text-gray-800">{sec.title}</div>
      {!sec.rows?.length ? (
        <div className="border border-[#b5b5b5] bg-white px-2 py-3 text-center text-[12px] text-gray-500">{sec.empty}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr>
                <th className={`${TH} w-8 text-center`}>Sl</th>
                {cols.map((c) => (
                  <th key={c.key} className={`${TH} whitespace-nowrap ${c.align === "right" ? "text-right" : "text-left"}`}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sec.rows.map((r, i) => {
                const href = docRoute(r.docType, r.docId, r);
                const older = sec.rows[i + 1];
                return (
                  <tr key={`${r.docType || ""}-${r.docId || ""}-${i}`} className="bg-white hover:bg-[#f3f8fc]">
                    <td className={`${TD} text-center text-gray-600`}>{i + 1}</td>
                    {cols.map((c) => {
                      let v = fmt(c.kind, r[c.key]);
                      const highlight =
                        compareKey && c.key === compareKey && current !== undefined && current !== "" && r[c.key] !== null &&
                        Number(r[c.key]) === Number(current);
                      if (c.key === "docNo" && href) {
                        v = (
                          <Link href={href} target="_blank" className="inline-flex items-center gap-1 text-blue-700 underline-offset-2 hover:underline">
                            {r.docNo}
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        );
                      }
                      if (c.key === "diff" && r.diff) {
                        v = <span className={r.diff > 0 ? "text-red-700" : "text-green-700"}>{r.diff > 0 ? "+" : ""}{fmtAmt(r.diff)}</span>;
                      }
                      if (c.key === "__chg") {
                        const a = Number(r.rate);
                        const b = older ? Number(older.rate) : NaN;
                        if (!older || !Number.isFinite(a) || !Number.isFinite(b) || !b) v = "—";
                        else {
                          const pct = ((a - b) / b) * 100;
                          v =
                            Math.abs(pct) < 0.05 ? (
                              <span className="text-gray-500">0.0%</span>
                            ) : (
                              <span className={pct > 0 ? "text-red-700" : "text-green-700"}>
                                {pct > 0 ? "▲ +" : "▼ "}
                                {pct.toFixed(1)}%
                              </span>
                            );
                        }
                      }
                      return (
                        <td
                          key={c.key}
                          className={`${TD} whitespace-nowrap ${c.align === "right" ? "text-right tabular-nums" : ""} ${highlight ? "bg-[#fff7d6] font-semibold text-gray-900" : "text-gray-800"}`}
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
      <SheetContent side="right" onCloseAutoFocus={onCloseAutoFocus} className="w-full gap-0 overflow-y-auto rounded-none bg-[#f5f5f5] p-0 font-sans data-[side=right]:sm:max-w-3xl">
        <SheetHeader className="gap-0.5 border-b border-[#b5b5b5] bg-[#efefef] px-3 py-2 pr-12">
          <SheetTitle className="flex items-center gap-2 font-sans text-[14px] font-semibold text-gray-900">
            <History className="h-4 w-4 text-gray-700" />
            {data?.title || "History"}
          </SheetTitle>
          <SheetDescription className="text-[12px] text-gray-700">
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

        <div className="space-y-3 p-3">
          {(filters.includes("scope") || filters.includes("vendorOnly")) && (
            <div className="flex flex-wrap items-center gap-2 text-[12px]">
              {filters.includes("scope") && canScope && (
                <div className="inline-flex border border-[#9e9e9e]">
                  {[
                    ["all", "All my projects"],
                    ["project", "This project"],
                  ].map(([v, l]) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => onScope(v)}
                      className={`border-r border-[#9e9e9e] px-2.5 py-0.5 last:border-r-0 ${scope === v ? "bg-[#D3D3D3] font-semibold text-gray-900" : "bg-white text-gray-700 hover:bg-gray-100"}`}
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
              <button type="button" onClick={onRetry} className="ml-auto inline-flex items-center gap-1 border border-[#9e9e9e] bg-white px-2 py-0.5 text-gray-700 hover:bg-gray-100" title="Refresh">
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </button>
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-gray-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading history…
            </div>
          ) : error ? (
            <div className="border border-red-300 bg-red-50 px-2 py-2 text-[12px] text-red-700">
              {error}{" "}
              <button type="button" onClick={onRetry} className="font-semibold underline">
                Try again
              </button>
            </div>
          ) : data ? (
            <>
              <CompareStrip data={data} current={current} currentLabel={currentLabel} />
              <Stats stats={data.stats} />
              {(() => {
                const sec = (data.sections || []).find(isRateSection);
                if (!sec) return null;
                const st = Object.fromEntries((data.stats || []).map((x) => [x.key, x.value]));
                const party = (sec.columns || []).find((c) => ["vendor", "client", "party"].includes(c.key))?.key;
                return (
                  <RateTrend
                    rows={sec.rows}
                    current={data.compareKey === "rate" ? current : null}
                    average={st.avg}
                    partyKey={party}
                    title={`Rate trend — ${sec.title.toLowerCase()}`}
                  />
                );
              })()}
              {(data.sections || []).map((sec) => (
                <SectionTable key={sec.key} sec={sec} compareKey={data.compareKey} current={current} />
              ))}
              {(links.item360 || subject?.id || links.vendor360 || links.itemTrace) && (
                <div className="flex flex-wrap gap-4 text-[12px]">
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

          <p className="border-t border-[#d4d4d4] pt-2 text-[11px] text-gray-500">
            Only final-approved records from projects you have access to. Press <Kbd combo="Ctrl+Q" /> in any item row to open this; Esc to close.
          </p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
