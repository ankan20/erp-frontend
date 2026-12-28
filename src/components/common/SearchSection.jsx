"use client";

import { useState, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import NavigationButton from "./NavigationButton";
import Image from "next/image";

const LIVE_DELAY = 350;          // ms after the last keystroke
const HIGHLIGHT_NAME = "list-search";

// Container holding this page's list: the nearest ancestor with a table body
function findScope(root) {
  let el = root?.parentElement;
  for (let i = 0; el && i < 5; i++, el = el.parentElement) {
    if (el.querySelector("tbody")) return el;
  }
  return root?.parentElement || null;
}

// Marks every occurrence of `term` in the list's table cells using the CSS
// Custom Highlight API — nothing is added to the DOM, so React keeps full
// control of the rows. Browsers without the API simply show no highlight.
// The ::highlight() rule is injected at runtime: the CSS build pipeline
// drops ::highlight() from globals.css, so it never reached the browser.
function ensureHighlightStyle() {
  if (typeof document === "undefined" || document.getElementById("list-search-highlight-style")) return;
  const style = document.createElement("style");
  style.id = "list-search-highlight-style";
  style.textContent = `::highlight(${HIGHLIGHT_NAME}) { background-color: #fde68a; color: inherit; }`;
  document.head.appendChild(style);
}

function paintHighlights(scope, term) {
  if (typeof CSS === "undefined" || !CSS.highlights || typeof Highlight === "undefined") return;
  ensureHighlightStyle();
  CSS.highlights.delete(HIGHLIGHT_NAME);
  const needle = (term || "").trim().toLowerCase();
  if (!scope || !needle) return;
  const ranges = [];
  scope.querySelectorAll("tbody").forEach((tbody) => {
    const walker = document.createTreeWalker(tbody, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.nodeValue.toLowerCase();
      for (let i = text.indexOf(needle); i !== -1; i = text.indexOf(needle, i + needle.length)) {
        const r = new Range();
        r.setStart(node, i);
        r.setEnd(node, i + needle.length);
        ranges.push(r);
      }
    }
  });
  if (ranges.length) CSS.highlights.set(HIGHLIGHT_NAME, new Highlight(...ranges));
}

function readSession(key) {
  try { return JSON.parse(sessionStorage.getItem(key) || "null"); } catch { return null; }
}
function writeSession(key, val) {
  try { sessionStorage.setItem(key, JSON.stringify(val)); } catch {}
}

export default function SearchSection({
  onSearch,
  showDateRange = false,
  actions = [],
  storageKey,          // optional override; defaults to current pathname
}) {
  const pathname = usePathname();
  const key = `search-filters:${storageKey ?? pathname}`;

  const saved = readSession(key);
  const [search, setSearch] = useState(saved?.search ?? "");
  const [from,   setFrom]   = useState(saved?.from   ?? "");
  const [to,     setTo]     = useState(saved?.to     ?? "");

  const rootRef = useRef(null);
  const timerRef = useRef(null);
  const [applied, setApplied] = useState((saved?.search ?? "").trim());   // term the list is showing

  // Restore filter on mount so parent list reruns with saved values
  useEffect(() => {
    if (saved) onSearch({ search: (saved.search ?? "").trim(), from: saved.from ?? "", to: saved.to ?? "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ahead of the first search: a new style sheet makes the browser style the whole page again
  useEffect(() => { ensureHighlightStyle(); }, []);

  const persist = (s, f, t) => writeSession(key, { search: s, from: f, to: t });

  // Run the search now (Enter, icon, dates) or after typing pauses (live)
  const run = (s, f, t) => {
    clearTimeout(timerRef.current);
    persist(s, f, t);
    // leading / trailing spaces are never part of the search
    const term = (s ?? "").trim();
    setApplied(term);
    onSearch({ search: term, from: f, to: t });
  };
  const runLater = (s, f, t) => {
    clearTimeout(timerRef.current);
    persist(s, f, t);
    timerRef.current = setTimeout(() => run(s, f, t), LIVE_DELAY);
  };
  useEffect(() => () => clearTimeout(timerRef.current), []);

  // Highlight the applied term in the list, and again whenever its rows change
  useEffect(() => {
    let frame = 0;
    // the list may appear only after loading (or be swapped for a loader
    // while a search runs), so its container is looked up on every repaint
    const repaint = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => paintHighlights(findScope(rootRef.current), applied));
    };
    repaint();
    if (!applied.trim()) return () => cancelAnimationFrame(frame);
    const watch = rootRef.current?.closest(".h-full") || document.body;
    const observer = new MutationObserver(repaint);
    observer.observe(watch, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      if (typeof CSS !== "undefined" && CSS.highlights) CSS.highlights.delete(HIGHLIGHT_NAME);
    };
  }, [applied]);

  const hasAnyValue = search || from || to;

  // the first "+ New …" / "Create …" button answers to Alt+N
  const createIndex = actions.findIndex(
    (btn) => typeof btn.label === "string" && /^\s*\+|\b(new|create|add)\b/i.test(btn.label),
  );

  const handleClear = () => {
    clearTimeout(timerRef.current);
    setSearch(""); setFrom(""); setTo("");
    setApplied("");
    writeSession(key, null);
    onSearch({ search: "", from: "", to: "" });
  };

  return (
    <div ref={rootRef} className="mb-3 border-b pb-2">
      <div className="flex flex-wrap items-start gap-3">

        {/* LEFT BLOCK */}
        <div className="flex flex-col gap-2 min-w-65">

          {/* ROW 1 — search input */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="px-3.5 py-0.5 bg-[#7fc3d4] border border-[#5aafc2] text-[14px] leading-5 rounded-sm whitespace-nowrap">
              Contain Search
            </div>
            <div className="relative">
              <input
                value={search}
                onChange={(e) => { setSearch(e.target.value); runLater(e.target.value, from, to); }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") run(search, from, to);
                  else if (e.key === "Escape" && search) { setSearch(""); run("", from, to); }
                }}
                data-shortcut-focus="search"
                title="Searches as you type · Enter: now · Esc: clear · Shortcut: /"
                placeholder="Type to search…"
                className="h-6.5 w-65 sm:w-71 border border-[#8f8f8f] pl-2 pr-6 text-sm outline-none rounded-sm focus:border-[#5aafc2]"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => { setSearch(""); run("", from, to); }}
                  title="Clear search (Esc)"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {/* ROW 2 — date range */}
          {showDateRange && (
            <div className="flex items-center gap-4 flex-wrap">
              <div className="flex items-center gap-2">
                <div className="px-3 py-0.5 bg-[#7fc3d4] border border-[#5aafc2] text-sm rounded-sm whitespace-nowrap">
                  From
                </div>
                <input
                  type="date"
                  value={from}
                  onChange={(e) => { setFrom(e.target.value); run(search, e.target.value, to); }}
                  className="h-6.5 w-35 border border-[#8f8f8f] px-2 text-sm rounded-sm"
                />
              </div>
              <div className="flex items-center gap-2">
                <div className="px-3 py-0.5 bg-[#7fc3d4] border border-[#5aafc2] text-sm rounded-sm whitespace-nowrap">
                  To
                </div>
                <input
                  type="date"
                  value={to}
                  onChange={(e) => { setTo(e.target.value); run(search, from, e.target.value); }}
                  className="h-6.5 w-35 border border-[#8f8f8f] px-2 text-sm rounded-sm"
                />
              </div>
            </div>
          )}
        </div>

        {/* Search icon button */}
        <button
          onClick={() => run(search, from, to)}
          className={`cursor-pointer ml-2 shrink-0 ${showDateRange ? "mt-2" : ""}`}
        >
          <Image
            src="/assets/icons/search.png"
            alt="search"
            width={showDateRange ? 40 : 30}
            height={showDateRange ? 40 : 30}
          />
        </button>

        {/* Clear button — visible only when something is filled */}
        {hasAnyValue && (
          <button
            type="button"
            onClick={handleClear}
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm border text-[13px] font-medium shrink-0 transition-colors
              bg-[#f5e4e4] border-[#d9a0a0] text-[#b03030] hover:bg-[#fad4d4] hover:border-[#c07070]
              ${showDateRange ? "mt-2" : ""}`}
          >
            <X size={13} strokeWidth={2.5} />
            <span className="hidden xs:inline sm:inline">Clear</span>
          </button>
        )}

        <div className="flex-1 hidden sm:block" />

        {/* Action buttons (e.g. + Create BRR) */}
        <div className="flex flex-wrap items-center gap-2">
          {actions.map((btn, i) => (
            <NavigationButton
              key={i}
              onClick={btn.onClick}
              {...(i === createIndex ? { "data-shortcut": "create", title: "Shortcut: Alt+N" } : {})}
            >
              {btn.label}
            </NavigationButton>
          ))}
        </div>

      </div>
    </div>
  );
}
