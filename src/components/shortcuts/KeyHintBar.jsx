"use client";

// A slim strip at the bottom of the screen showing the keys for the field the
// cursor is in — like Tally's button bar or SAP's status line. It changes with
// the field: entry form, item table, drop-down, date, note box.
// Sits bottom-left (next to the side menu) so it never covers the form's
// Save / Submit buttons, which are right-aligned.
// Hidden with its ✕ (remembered); switched back on from the shortcut help (?).

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { formScopeOf, isDateInput } from "@/lib/formKeyboard";
import { gridCellOf } from "@/components/erp-grid/gridDom";
import Kbd from "./Kbd";

const PREF = "prax.keyHints";
export const KEY_HINTS_EVENT = "prax:key-hints";

export const keyHintsEnabled = () => {
  try {
    return localStorage.getItem(PREF) !== "off";
  } catch {
    return true;
  }
};

export function setKeyHintsEnabled(on) {
  try {
    localStorage.setItem(PREF, on ? "on" : "off");
  } catch {
    /* private mode */
  }
  window.dispatchEvent(new Event(KEY_HINTS_EVENT));
}

const HINTS = {
  grid: [
    [["Enter"], "next cell / new line"],
    [["↑", "↓"], "line"],
    [["Ctrl+D"], "fill down"],
    [["Alt+R"], "remove line"],
    [["Esc"], "undo cell"],
  ],
  select: [
    [["type"], "search"],
    [["↑", "↓"], "choose"],
    [["Enter"], "take & next"],
    [["F4"], "full list"],
    [["Esc"], "keep old"],
  ],
  date: [
    [["T"], "today"],
    [["F4"], "calendar"],
    [["＋", "−"], "day"],
    [["Enter"], "next field"],
  ],
  note: [
    [["type"], "write here"],
    [["Shift+Enter"], "new line"],
    [["Enter"], "save & next"],
    [["Alt+Z"], "big editor"],
  ],
  form: [
    [["Enter"], "next field"],
    [["Shift+Enter"], "back"],
    [["Esc"], "undo field"],
    [["Ctrl+Z"], "undo"],
    [["Ctrl+S"], "save draft"],
  ],
};

function contextOf(el) {
  if (!el?.isConnected || el.disabled || el.readOnly) return null;
  const inGrid = !!gridCellOf(el);
  if (el.getAttribute("role") === "combobox") return "select";
  if (isDateInput(el)) return "date";
  if (el.classList.contains("expandable-field")) return inGrid || formScopeOf(el) ? "note" : null;
  if (el.tagName === "TEXTAREA") return null;
  if (inGrid) return "grid";
  return formScopeOf(el) ? "form" : null;
}

export default function KeyHintBar({ field }) {
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    const sync = () => setEnabled(keyHintsEnabled());
    sync();
    window.addEventListener(KEY_HINTS_EVENT, sync);
    return () => window.removeEventListener(KEY_HINTS_EVENT, sync);
  }, []);

  const ctx = enabled ? contextOf(field) : null;
  if (!ctx) return null;
  // a drop-down inside an item table opens with Alt+↓ (↓ moves to the next line)
  const items = HINTS[ctx];

  return (
    <div
      data-sync-ignore
      role="status"
      aria-label="Keys for this field"
      className="pointer-events-none fixed bottom-1.5 left-[64px] z-40 flex max-w-[min(560px,calc(100vw-90px))] flex-wrap items-center gap-3 overflow-hidden rounded-md border border-[#b9cbdc] bg-white/95 px-2.5 py-1 text-[11.5px] text-gray-600 shadow-md print:hidden"
    >
      {items.map(([keys, label]) => (
        <span key={label} className="flex shrink-0 items-center gap-1 whitespace-nowrap">
          {keys.map((k) => (
            <Kbd key={k} combo={k} />
          ))}
          <span>{label}</span>
        </span>
      ))}
      <span className="flex shrink-0 items-center gap-1 whitespace-nowrap text-gray-400">
        <Kbd combo="?" /> all keys
      </span>
      <button
        type="button"
        tabIndex={-1}
        title="Hide key hints (turn on again from the shortcut help: ?)"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setKeyHintsEnabled(false)}
        className="pointer-events-auto shrink-0 cursor-pointer rounded p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
      >
        <X size={12} />
      </button>
    </div>
  );
}
