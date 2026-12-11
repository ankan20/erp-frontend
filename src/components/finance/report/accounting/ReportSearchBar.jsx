"use client";

/**
 * Find a CC in a report (P&L / Balance Sheet) — like Ctrl+F in an accounting
 * package. Type a CC code or name: matching accounts are highlighted, their
 * groups open, the first one scrolls into view and flashes. ▲ ▼ / Enter /
 * Shift+Enter step through the matches; Esc clears.
 *
 * The tables mark matches with data-search-hit (see reportSearch.js); this bar
 * only finds those rows inside `containerRef`, so it works for every view.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, HelpCircle, Search, X } from "lucide-react";

function Kbd({ children }) {
  return (
    <kbd className="inline-block min-w-[20px] px-1 py-[1px] text-center text-[10px] font-semibold text-[#334155] bg-[#f1f5f9] border border-[#cbd5e1] rounded-[3px] shadow-[0_1px_0_#cbd5e1]">
      {children}
    </kbd>
  );
}

export default function ReportSearchBar({
  containerRef, term, onTermChange, refreshKey,
  placeholder = "Find CC code or name…",
  what = "CC",                 // what is searched, for the guide ("CC", "party")
  example = "DRMC, diesel",    // example terms for the guide
}) {
  const [hits, setHits] = useState(0);
  const [index, setIndex] = useState(0);
  const inputRef = useRef(null);

  const list = useCallback(
    () => Array.from(containerRef.current?.querySelectorAll("[data-search-hit]") || []),
    [containerRef],
  );

  const focusHit = useCallback((i) => {
    const rows = list();
    rows.forEach((r) => r.classList.remove("report-hit-current"));
    if (!rows.length) return;
    const n = ((i % rows.length) + rows.length) % rows.length;
    const row = rows[n];
    // restart the flash even when the same row is focused again
    void row.offsetWidth;
    row.classList.add("report-hit-current");
    row.scrollIntoView({ block: "center", behavior: "smooth" });
    setIndex(n);
  }, [list]);

  // after the tables re-render (new term, other view, hide-zero), count and
  // jump to the first hit
  useEffect(() => {
    const id = setTimeout(() => {
      const n = list().length;
      setHits(n);
      if (term && n) focusHit(0);
      else setIndex(0);
    }, 60);
    return () => clearTimeout(id);
  }, [term, refreshKey, list, focusHit]);

  const step = (d) => { if (hits) focusHit(index + d); };
  const [focused, setFocused] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const onKeyDown = (e) => {
    if (e.key === "Enter") { e.preventDefault(); step(e.shiftKey ? -1 : 1); }
    else if (e.key === "ArrowDown") { e.preventDefault(); step(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); step(-1); }
    else if (e.key === "Escape") { onTermChange(""); }
  };

  return (
    <div className="relative">
    <div className="flex items-center border border-[#cbd5e1] bg-white h-[30px] min-w-[300px]">
      <Search size={13} className="ml-2 text-[#64748b] shrink-0" />
      <input
        ref={inputRef}
        value={term}
        onChange={(e) => onTermChange(e.target.value)}
        onKeyDown={onKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        className="flex-1 min-w-0 px-2 text-[12px] outline-none bg-transparent"
      />
      {term ? (
        <>
          <span className={`px-1.5 text-[11px] tabular-nums whitespace-nowrap ${hits ? "text-[#475569]" : "text-[#b91c1c]"}`}>
            {hits ? `${index + 1} of ${hits}` : "No match"}
          </span>
          <button type="button" title="Previous (Shift+Enter)" onClick={() => step(-1)} disabled={!hits}
                  className="h-full px-1.5 border-l border-[#e2e8f0] text-[#475569] hover:bg-[#f1f5f9] disabled:opacity-40">
            <ChevronUp size={14} />
          </button>
          <button type="button" title="Next (Enter)" onClick={() => step(1)} disabled={!hits}
                  className="h-full px-1.5 border-l border-[#e2e8f0] text-[#475569] hover:bg-[#f1f5f9] disabled:opacity-40">
            <ChevronDown size={14} />
          </button>
          <button type="button" title="Clear (Esc)" onClick={() => { onTermChange(""); inputRef.current?.focus(); }}
                  className="h-full px-1.5 border-l border-[#e2e8f0] text-[#475569] hover:bg-[#f1f5f9]">
            <X size={13} />
          </button>
        </>
      ) : null}
      <button
        type="button"
        title="How to use Find"
        onClick={() => setHelpOpen((o) => !o)}
        onBlur={() => setHelpOpen(false)}
        className={`h-full px-1.5 border-l border-[#e2e8f0] hover:bg-[#f1f5f9] ${helpOpen ? "text-[#1e293b] bg-[#f1f5f9]" : "text-[#94a3b8]"}`}
      >
        <HelpCircle size={13} />
      </button>
    </div>

    {/* one-line hint while typing */}
    {focused && !helpOpen && (
      <div className="absolute left-0 top-[32px] z-20 text-[10.5px] text-[#64748b] bg-white border border-[#e2e8f0] px-2 py-1 whitespace-nowrap shadow-sm">
        <Kbd>Enter</Kbd> next · <Kbd>Shift</Kbd>+<Kbd>Enter</Kbd> previous · <Kbd>↑</Kbd><Kbd>↓</Kbd> move · <Kbd>Esc</Kbd> clear
      </div>
    )}

    {/* full guide */}
    {helpOpen && (
      <div
        onMouseDown={(e) => e.preventDefault()}
        className="absolute right-0 top-[34px] z-30 w-[320px] bg-white border border-[#cbd5e1] shadow-md text-[11.5px] text-[#334155]"
      >
        <div className="px-3 py-2 border-b border-[#e2e8f0] font-semibold text-[#0f172a]">Find a {what} in this report</div>
        <div className="px-3 py-2 space-y-1.5 leading-relaxed">
          <p>Type a <b>{what} code</b> or part of its <b>name</b> (e.g. {example}). Matching rows turn
            yellow, any closed groups open, and the current one scrolls into view and flashes.</p>
          <p><b>2 of 5</b> — you are on the 2nd of 5 matches.</p>
        </div>
        <table className="w-full border-t border-[#e2e8f0]">
          <tbody>
            {[
              [<><Kbd>Enter</Kbd> or <Kbd>↓</Kbd> or <ChevronDown size={12} className="inline" /></>, "Next match"],
              [<><Kbd>Shift</Kbd>+<Kbd>Enter</Kbd> or <Kbd>↑</Kbd> or <ChevronUp size={12} className="inline" /></>, "Previous match"],
              [<><Kbd>Esc</Kbd> or <X size={11} className="inline" /></>, "Clear the search"],
            ].map(([k, v], i) => (
              <tr key={i} className="border-b border-[#f1f5f9]">
                <td className="px-3 py-1.5 whitespace-nowrap">{k}</td>
                <td className="px-3 py-1.5 text-[#475569]">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="px-3 py-2 text-[10.5px] text-[#64748b] leading-relaxed">
          Searches the current view. Accounts hidden by <b>Hide zero rows</b> are not searched. Your own
          expand / collapse returns when the search is cleared.
        </div>
      </div>
    )}
    </div>
  );
}
