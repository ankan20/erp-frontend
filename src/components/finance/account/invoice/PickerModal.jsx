"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, Lock, Search, X } from "lucide-react";
import { ACC } from "@/components/finance/account/common/accountTheme";

const CELL = "border border-[#e0e0e0] px-2 py-1.5";

/**
 * Pick one row of a list (order, invoice …). Click a row, then Select; a double click or Enter selects it.
 *   columns   [{ key, label, width, right, render(row) }]
 *   searchOf  (row) => text that the search box looks in
 *   offReason (row) => why the row can't be picked, or ""
 *   top       extra controls above the table (tabs)
 * Mount it only while it is open: it starts fresh every time.
 */
export default function PickerModal({
  title, columns, rows, loading, rowKey, selectedKey, searchOf, searchHint, offReason = () => "", emptyText, top, onSelect, onClose,
}) {
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState(selectedKey ?? null);
  const box = useRef(null);

  useEffect(() => {
    box.current?.focus();
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = rows.filter((r) => { const t = searchOf(r).toLowerCase(); return words.every((w) => t.includes(w)); });
  const chosen = rows.find((r) => rowKey(r) === picked);
  const ready = chosen && !offReason(chosen);
  const take = (row) => { if (row && !offReason(row)) { onSelect(row); onClose(); } };

  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center bg-black/50"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={title}
        className="bg-white rounded-md shadow-2xl w-[960px] max-w-[96vw] flex flex-col max-h-[85vh]">
        <div className={`flex items-center justify-between px-4 py-2.5 border-b ${ACC.basicHeader} rounded-t-md`}>
          <span className={`font-semibold text-[13px] ${ACC.sectionTitle}`}>{title}</span>
          <button type="button" onClick={onClose} title="Close" className="text-[#888] hover:text-[#333]"><X size={16} /></button>
        </div>

        <div className="px-4 py-2 border-b border-gray-100 flex flex-wrap items-center gap-2">
          {top}
          <div className="relative flex-1 min-w-[220px]">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input ref={box} value={search} onChange={(e) => setSearch(e.target.value)} placeholder={searchHint}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); take(shown.length === 1 ? shown[0] : chosen); } }}
              className="w-full pl-8 pr-3 py-1.5 text-[12px] border border-gray-200 rounded-sm outline-none focus:border-[#3b6ea5]" />
          </div>
        </div>

        <div className="flex-1 overflow-auto">
          <table className="w-full border-collapse text-[11.5px] min-w-[820px]">
            <thead className="sticky top-0 z-10">
              <tr className={ACC.tableHead}>
                <th className="border border-[#b0b0b0] px-2 py-1.5 w-[32px]" />
                {columns.map((c) => (
                  <th key={c.key} style={{ width: c.width }}
                    className={`border border-[#b0b0b0] px-2 py-1.5 font-semibold ${c.right ? "text-right" : "text-left"}`}>{c.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={columns.length + 1} className="py-8 text-center text-gray-400">
                  <Loader2 className="inline animate-spin w-4 h-4 mr-1" />Loading…
                </td></tr>
              ) : !shown.length ? (
                <tr><td colSpan={columns.length + 1} className="py-8 text-center text-gray-500">
                  {words.length ? "Nothing matches the search" : emptyText}
                </td></tr>
              ) : shown.map((r) => {
                const on = rowKey(r) === picked;
                const off = offReason(r);
                return (
                  <tr key={rowKey(r)} title={off || undefined} aria-disabled={!!off}
                    onClick={() => !off && setPicked(rowKey(r))} onDoubleClick={() => take(r)}
                    className={off ? "text-gray-400 cursor-not-allowed bg-gray-50" : `cursor-pointer ${on ? "bg-[#e8f0fa]" : "hover:bg-[#f5f8ff]"}`}>
                    <td className={`${CELL} text-center`}>
                      {off ? <Lock size={12} className="text-amber-700 mx-auto" aria-label="Locked" />
                        : on ? <CheckCircle2 size={13} className="text-[#3b6ea5] mx-auto" />
                        : <div className="w-3 h-3 rounded-full border border-gray-300 mx-auto" />}
                    </td>
                    {columns.map((c) => (
                      <td key={c.key} className={`${CELL} ${c.right ? "text-right tabular-nums whitespace-nowrap" : ""}`}>
                        {(c.render ? c.render(r) : r[c.key]) || "—"}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200">
          <span className="text-[11px] text-gray-500">{shown.length} of {rows.length}</span>
          <div className="flex gap-2">
            <button type="button" onClick={onClose}
              className="px-4 py-1.5 text-[12px] border border-gray-300 rounded hover:bg-gray-50 transition">Cancel</button>
            <button type="button" onClick={() => take(chosen)} disabled={!ready}
              className="px-5 py-1.5 text-[12px] bg-[#3b6ea5] text-white rounded hover:brightness-110 disabled:opacity-40 transition">Select</button>
          </div>
        </div>
      </div>
    </div>
  );
}
