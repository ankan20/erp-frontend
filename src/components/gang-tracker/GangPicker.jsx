"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { X } from "lucide-react";

/**
 * Type-ahead over the Gang List (labour gangs), matched on leader name, gang code or trade.
 * A leader name that has no gang yet offers "New gang under …" — the backend creates the
 * gang on save, so it shows up in the Gang List next time.
 *
 * value: null | { id, code, leaderName, … } (existing) | { leaderName, isNew: true }
 */
export default function GangPicker({ gangs = [], value, onChange, placeholder = "Type gang leader name or code…" }) {
  const label = (g) => g?.leaderName || "";
  const [text, setText] = useState(label(value));
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const wrapRef = useRef(null);

  const valueKey = `${value?.id ?? ""}|${value?.leaderName ?? ""}`;
  const [syncedKey, setSyncedKey] = useState(valueKey);
  if (syncedKey !== valueKey) {
    setSyncedKey(valueKey);
    setText(label(value));
  }

  useEffect(() => {
    const close = (e) => wrapRef.current && !wrapRef.current.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const q = text.trim().toLowerCase();
  const matches = useMemo(() => {
    const list = q
      ? gangs.filter((g) => [g.leaderName, g.code, g.trade, g.leaderPhone].some((v) => (v || "").toLowerCase().includes(q)))
      : gangs;
    return list.slice(0, 8);
  }, [gangs, q]);
  const clean = text.trim().replace(/\s+/g, " ");
  const exact = gangs.find((g) => g.leaderName.toLowerCase() === q);
  const options = [...matches, ...(q && !exact ? [{ leaderName: clean, isNew: true }] : [])];

  function pick(opt) {
    setText(label(opt));
    setOpen(false);
    onChange(opt ? (opt.isNew ? { leaderName: opt.leaderName, isNew: true } : opt) : null);
  }

  // leaving the field keeps what was typed: a known leader links to that gang, a new name becomes a new gang
  function commitTyped() {
    if (!q) return value && onChange(null);
    if (exact) return value?.id !== exact.id && onChange(exact);
    if (!value || value.leaderName !== clean) onChange({ leaderName: clean, isNew: true });
  }

  function onKey(e) {
    if (!open && (e.key === "ArrowDown" || e.key === "Enter")) { setOpen(true); return; }
    if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(h + 1, options.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); options[hi] && pick(options[hi]); }
    else if (e.key === "Escape") setOpen(false);
  }

  return (
    <div ref={wrapRef} className="relative">
      <div className="relative">
        {value?.id && (
          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-100">
            {value.code}
          </span>
        )}
        <input
          value={text}
          onChange={(e) => { setText(e.target.value); setOpen(true); setHi(0); }}
          onFocus={() => setOpen(true)}
          onBlur={commitTyped}
          onKeyDown={onKey}
          placeholder={placeholder}
          className={`border border-gray-300 rounded-lg h-9 text-xs w-full bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 ${value?.id ? "pl-16" : "pl-3"} ${value ? "pr-14" : "pr-3"}`}
        />
        {value?.isNew && <span className="absolute right-7 top-1/2 -translate-y-1/2 text-[9px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">NEW</span>}
        {value && (
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(null)}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-300 hover:text-gray-600 text-xs" title="Clear"><X className="w-3.5 h-3.5" /></button>
        )}
      </div>

      {open && options.length > 0 && (
        <div className="absolute z-[60] mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-y-auto py-1">
          {options.map((o, i) => (
            <button type="button" key={o.isNew ? "__new" : o.id}
              onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)} onMouseEnter={() => setHi(i)}
              className={`w-full text-left px-3 py-1.5 flex items-center gap-2 text-xs ${i === hi ? "bg-blue-50" : ""}`}>
              {o.isNew ? (
                <>
                  <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">+</span>
                  <span>New gang under <b>“{o.leaderName}”</b></span>
                </>
              ) : (
                <>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 shrink-0">{o.code}</span>
                  <span className="flex-1 min-w-0 truncate">
                    <span className="font-medium text-gray-800">{o.leaderName}</span>
                    <span className="text-gray-400"> {[o.trade, o.contractor, o.status === "Inactive" ? "Inactive" : ""].filter(Boolean).join(" · ")}</span>
                  </span>
                </>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// API payload for a picked gang: existing → {id}, new → {leaderName}
export const gangPayload = (g) => (!g ? null : g.id ? { id: g.id } : { leaderName: g.leaderName, memberId: g.memberId });
