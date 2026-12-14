"use client";

// Keyboard data entry for every form of the ERP — mounted once in the protected
// layout, pages need nothing. The full list is in config/shortcuts.config.js
// (groups "fields", "grid", "select", "date") and on the /shortcuts page.
//
// Entry forms (a section with its own Save / Draft / Submit button):
//   Enter            next field (Tally style); on the last field → the Save Draft / Save button
//   Shift+Enter      previous field
//   Esc              put back the value the field had when you entered it
//   Ctrl+Z / Ctrl+Y  undo / redo finished field changes (lib/formHistory.js)
// Date fields:
//   T                today          + / -   next / previous day
//   Alt+↓            open the calendar
// Item tables: see components/erp-grid/gridKeyboard.js
//
// Listens in the bubble phase on document, after the components themselves:
// a component that handles a key calls preventDefault() and is left alone, and
// the global shortcuts (ShortcutProvider, window capture phase) run first.

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  FIELD_SELECTOR,
  adjacentField,
  fieldsIn,
  focusField,
  formScopeOf,
  handlesKeyItself,
  isApplyingValues,
  isCheckable,
  isDateInput,
  isField,
  isUsable,
  primaryButtonIn,
  readFieldText,
  setFieldValue,
} from "@/lib/formKeyboard";
import { topDialog } from "@/lib/shortcuts";
import {
  handleGridCopy,
  handleGridCut,
  handleGridFocusIn,
  handleGridKeyDown,
  handleGridMouseDown,
  handleGridMouseOver,
  handleGridMouseUp,
  handleGridPaste,
  handleGridFocusOut,
} from "@/components/erp-grid/gridKeyboard";
import { startTableResizeLayer } from "@/components/erp-grid/tableResizeLayer";
import LongTextLayer from "./LongTextLayer";
import GridTools from "./GridTools";
import ShortcutTipLayer from "./ShortcutTipLayer";
import { gridCellOf } from "@/components/erp-grid/gridDom";
import { canRedo, canUndo, clearHistory, fieldName, recordChanges, redo, undo } from "@/lib/formHistory";
import { toast } from "sonner";
import KeyHintBar from "./KeyHintBar";

const pad = (n) => String(n).padStart(2, "0");
const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function clampDate(el, v) {
  if (el.min && v < el.min) return el.min;
  if (el.max && v > el.max) return el.max;
  return v;
}

function handleDateKey(e) {
  const el = e.target;
  if (el.type !== "date" || !isUsable(el)) return false;
  if (e.ctrlKey || e.metaKey) return false;
  if ((e.altKey && e.key === "ArrowDown") || (e.key === "F4" && !e.altKey)) {
    e.preventDefault();
    try {
      el.showPicker();
    } catch {
      /* not supported */
    }
    return true;
  }
  if (e.altKey) return false;
  if (e.key === "t" || e.key === "T") {
    e.preventDefault();
    setFieldValue(el, clampDate(el, isoDate(new Date())));
    return true;
  }
  if (e.key === "+" || e.key === "-" || e.key === "=") {
    e.preventDefault();
    const base = el.value ? new Date(`${el.value}T00:00:00`) : new Date();
    base.setDate(base.getDate() + (e.key === "-" ? -1 : 1));
    setFieldValue(el, clampDate(el, isoDate(base)));
    return true;
  }
  return false;
}

// value of a field when the cursor entered it (Esc puts it back)
const initial = new WeakMap();
// fields the user has typed in since entering them (not paste / fill / undo by the app)
const typedIn = new WeakSet();
// fields the app wrote to (paste, fill, undo) while the cursor was in them
const appliedTo = new WeakSet();

function handleEnter(e) {
  const el = e.target;
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  if (!isField(el) || el.tagName === "TEXTAREA") return false;
  if (el.getAttribute("aria-expanded") === "true" && !e.kbPicked) return false;
  const scope = formScopeOf(el);
  if (!scope) return false;
  // the field (search box, picker, quick-add box…) uses Enter itself
  if (!e.kbPicked && el.getAttribute("role") !== "checkbox" && handlesKeyItself(el, "Enter", scope)) return false;
  e.preventDefault();
  const dir = e.shiftKey ? -1 : 1;
  const next = adjacentField(el, scope, dir);
  if (next) {
    focusField(next);
    if (dir > 0) followLateField(el, next, scope);
  } else if (dir > 0) {
    // last field: go to the form's Save Draft / Save button (Enter there saves, Tally's "Accept?")
    const btn = primaryButtonIn(scope);
    if (btn) {
      btn.focus();
      btn.scrollIntoView({ block: "nearest" });
    }
  }
  return true;
}

// A pick often loads the next field (vendor → its orders): it is still disabled
// when Enter moves on, so the cursor jumps past it. If such a skipped field
// becomes available within a moment and the user has not started typing in the
// field we moved to, go back to it — the cursor lands where Tally would put it.
function followLateField(from, landed, scope) {
  const skipped = Array.from(scope.querySelectorAll(FIELD_SELECTOR)).filter(
    (f) =>
      isField(f) &&
      !isUsable(f) &&
      !f.readOnly &&
      from.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING &&
      landed.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_PRECEDING,
  );
  if (!skipped.length) return;
  const start = Date.now();
  const tick = () => {
    if (document.activeElement !== landed || typedIn.has(landed) || landed.getAttribute("aria-expanded") === "true") return;
    const ready = skipped.find((f) => f.isConnected && isUsable(f));
    if (ready) return focusField(ready);
    if (Date.now() - start < 1500) setTimeout(tick, 100);
  };
  setTimeout(tick, 100);
}

function handleEscape(e) {
  const el = e.target;
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return false;
  if (!isField(el) || isCheckable(el) || el.getAttribute("role") === "checkbox") return false;
  if (!initial.has(el) || topDialog()) return false;
  if (handlesKeyItself(el, "Escape", formScopeOf(el) || document.body)) return false;
  const before = initial.get(el);
  if (readFieldText(el) === before) return false;
  e.preventDefault();
  setFieldValue(el, before);
  el.select?.();
  return true;
}

// Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z): undo / redo finished field changes on this screen.
// Inside a field that was just changed, the browser's own typing undo runs first.
function handleHistoryKey(e) {
  const ctrl = e.ctrlKey || e.metaKey;
  if (!ctrl || e.altKey) return false;
  const isUndo = e.code === "KeyZ" && !e.shiftKey;
  const isRedo = e.code === "KeyY" || (e.code === "KeyZ" && e.shiftKey);
  if (!isUndo && !isRedo) return false;
  if (topDialog()) return false;
  const el = e.target;
  const onPage = el === document.body || formScopeOf(el) || gridCellOf(el) || el.tagName === "TABLE";
  if (!onPage) return false;
  // the user typed in this text box since entering it: the browser's typing undo first
  if (typedIn.has(el) && el.getAttribute("role") !== "combobox" && readFieldText(el) !== initial.get(el)) return false;
  if (isUndo ? !canUndo() : !canRedo()) return false;
  e.preventDefault();
  const res = isUndo ? undo() : redo();
  if (!res) return true;
  const name = fieldName(res.field);
  toast.info(
    `${isUndo ? "Undone" : "Redone"}${res.count > 1 ? `: ${res.count} cells` : name ? `: ${name}` : ""}`,
    { id: "kb-history", duration: 1500 },
  );
  if (isUsable(res.field)) focusField(res.field);
  // the restored value is now the field's starting value (so leaving it is not a new change)
  const a = document.activeElement;
  if (isField(a)) initial.set(a, readFieldText(a));
  return true;
}

// The common focus mark (app/erp-theme.css → .erp-focus) on the field the
// cursor is in — same look for text, date, select, searchable select and note
// fields of every entry form. PM kit inputs draw their own (same) mark.
function wantsFocusMark(el) {
  if (!isField(el) || isCheckable(el) || el.closest("td")) return false;
  if (el.getAttribute("role") === "checkbox") return false;
  if (el.disabled || el.readOnly) return false;
  if (/focus:bg-\[#fffce0\]/.test(el.className || "")) return false; // PMInput / PMSelect
  return !!formScopeOf(el);
}

// F4 (SAP / Excel "value list"): open the list of the select the cursor is in.
// Radix select opens on Space; native <select> through showPicker().
function openSelectList(e) {
  const el = e.target;
  if (el?.tagName === "BUTTON" && el.getAttribute("role") === "combobox" && !el.disabled) {
    e.preventDefault();
    if (el.getAttribute("aria-expanded") !== "true") {
      el.dispatchEvent(new KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true, cancelable: true }));
    }
    return;
  }
  if (el?.tagName === "SELECT" && !el.disabled) {
    e.preventDefault();
    try {
      el.showPicker();
    } catch {
      /* older browsers: Alt+↓ */
    }
  }
}

// Tab inside an entry form goes round the form (last → first, Shift+Tab first →
// last) instead of leaving to the page header, the side menu or the browser bar.
const TABBABLE =
  'a[href], button, input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"]), [role="combobox"], .expandable-field';
function handleTabWrap(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  if (topDialog()) return false; // pop-ups keep the focus inside themselves
  const el = e.target;
  const scope = formScopeOf(el);
  if (!scope) return false;
  const list = Array.from(scope.querySelectorAll(TABBABLE)).filter(
    (n) => !n.disabled && n.tabIndex >= 0 && n.getClientRects().length && getComputedStyle(n).visibility !== "hidden",
  );
  if (list.length < 2) return false;
  const i = list.indexOf(el.closest(TABBABLE) || el);
  if (!e.shiftKey && i === list.length - 1) {
    e.preventDefault();
    focusField(list[0]);
    return true;
  }
  if (e.shiftKey && i === 0) {
    e.preventDefault();
    focusField(list[list.length - 1]);
    return true;
  }
  return false;
}

// F2 in a text field of a form (outside tables — they have their own F2):
// keep the value, cursor to the end, ready to add to it.
function handleF2(e) {
  const el = e.target;
  if (e.ctrlKey || e.metaKey || e.altKey || el.closest?.("td")) return false;
  if (!(el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && /^(text|search|email|tel|url|)$/.test(el.type || ""))))
    return false;
  if (el.readOnly || el.disabled) return false;
  e.preventDefault();
  const n = el.value.length;
  el.setSelectionRange(n, n);
  return true;
}

// Ctrl+↑ / Ctrl+↓ (⌘ on a Mac): first field of the previous / next section of the
// form (left-panel sections, logistics sections…). Ctrl+Home / Ctrl+End: first /
// last field of the form. Item tables keep their own meaning for these keys.
const SECTION = '.erp-panel, .erp-fields, section, [data-form-section]';
function handleSectionJump(e) {
  const ctrl = e.ctrlKey || e.metaKey;
  if (!ctrl || e.altKey || e.shiftKey) return false;
  if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(e.key)) return false;
  const el = e.target;
  if (!isField(el) || el.closest("td") || el.tagName === "TEXTAREA") return false;
  if (el.getAttribute("aria-expanded") === "true") return false;
  const scope = formScopeOf(el);
  if (!scope) return false;
  const fields = fieldsIn(scope).filter((f) => !f.closest("td"));
  if (!fields.length) return false;
  let next = null;
  if (e.key === "Home") next = fields[0];
  else if (e.key === "End") next = fields[fields.length - 1];
  else {
    const mine = el.closest(SECTION);
    const sections = [];
    for (const f of fields) {
      const s = f.closest(SECTION) || scope;
      if (!sections.includes(s)) sections.push(s);
    }
    const i = sections.indexOf(mine || scope);
    const target = sections[i + (e.key === "ArrowDown" ? 1 : -1)];
    next = target && fields.find((f) => (f.closest(SECTION) || scope) === target);
  }
  if (!next || next === el) return false;
  e.preventDefault();
  focusField(next);
  next.closest(SECTION)?.scrollIntoView({ block: "nearest" });
  return true;
}

// ↓ in the search box of a pop-up goes into its list (first row)
function handleSearchIntoList(e) {
  const el = e.target;
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return false;
  if (el.tagName !== "INPUT" || el.getAttribute("role") === "combobox" || el.closest("td")) return false;
  const dialog = el.closest('[role="dialog"]');
  const table = dialog?.querySelector("table.erp-skin, table");
  if (!table || handlesKeyItself(el, "ArrowDown", dialog)) return false;
  const first = Array.from(table.querySelectorAll(FIELD_SELECTOR)).find(
    (f) => f.closest("td") && isField(f) && isUsable(f),
  );
  if (!first) return false;
  e.preventDefault();
  focusField(first);
  return true;
}

// On a new-entry screen put the cursor in the first field once the form is there
function useFirstFieldFocus() {
  const pathname = usePathname();
  useEffect(() => {
    if (!/\/new$/.test(pathname || "")) return;
    let tries = 0;
    let timer;
    const tick = () => {
      const active = document.activeElement;
      if (active && active !== document.body && active.tagName !== "MAIN") return; // user already moved
      if (topDialog()) return;
      const first = fieldsIn(document.body).find((f) => !f.closest("td") && formScopeOf(f));
      if (first) return focusField(first);
      if (++tries < 20) timer = setTimeout(tick, 150);
    };
    timer = setTimeout(tick, 250);
    return () => clearTimeout(timer);
  }, [pathname]);
}

export default function FormKeyboard() {
  useFirstFieldFocus();
  const pathname = usePathname();
  useEffect(() => clearHistory(), [pathname]);
  const [focusEl, setFocusEl] = useState(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      // a checkbox swallows Enter (it toggles on Space only): Enter still moves on
      const checkboxEnter = e.key === "Enter" && e.target?.getAttribute?.("role") === "checkbox";
      if ((e.defaultPrevented && !checkboxEnter) || e.isComposing || e.key === "Process") return;
      if (handleHistoryKey(e)) return;
      if (e.key === "Tab" && handleTabWrap(e)) return;
      if (e.key === "F2" && handleF2(e)) return;
      if (e.key === "ArrowDown" && handleSearchIntoList(e)) return;
      if (isDateInput(e.target) && handleDateKey(e)) return;
      if (handleGridKeyDown(e)) return;
      if (e.key === "Enter" && handleEnter(e)) return;
      if (e.key === "Escape") handleEscape(e);
    };
    const onFocusIn = (e) => {
      const el = e.target;
      if (isField(el)) {
        initial.set(el, readFieldText(el));
        typedIn.delete(el);
        appliedTo.delete(el);
      }
      handleGridFocusIn(e);
      if (wantsFocusMark(el)) el.classList.add("erp-focus");
      setFocusEl(isField(el) ? el : null);
    };
    // a finished change of a field becomes one undo step. Read at once (not a frame
    // later) so steps keep their order; a drop-down pick has already re-rendered
    // its label by the time the cursor leaves.
    const onFocusOut = (e) => {
      const el = e.target;
      el.classList?.remove("erp-focus");
      handleGridFocusOut(e);
      if (!isField(el) || !initial.has(el)) return;
      const before = initial.get(el);
      initial.delete(el);
      // already one undo step when the app changed it, unless the user also typed
      const appOnly = appliedTo.has(el) && !typedIn.has(el);
      if (!isApplyingValues() && !appOnly && el.isConnected) {
        const after = readFieldText(el);
        if (after !== before) recordChanges([{ el, before, after }]);
      }
      setTimeout(() => {
        if (!isField(document.activeElement)) setFocusEl(null);
      }, 0);
    };
    const onApplied = (e) => {
      if (e.target === document.activeElement) appliedTo.add(e.target);
    };
    const onInput = (e) => {
      if (!isApplyingValues()) typedIn.add(e.target);
    };
    // note boxes save from their own editor
    const onFieldChange = (e) => {
      const { before, after } = e.detail || {};
      recordChanges([{ el: e.target, before, after }]);
      initial.set(e.target, after);
    };
    const onCopy = (e) => !e.defaultPrevented && handleGridCopy(e);
    const onCut = (e) => !e.defaultPrevented && handleGridCut(e);
    const onPaste = (e) => !e.defaultPrevented && handleGridPaste(e);

    // Radix / shadcn Select: Enter opens it, which traps a Tally user on the field.
    // With a value already chosen, Enter moves on instead (Space / ↓ still open it).
    const onKeyDownCapture = (e) => {
      if (e.key === "F4" && !e.altKey && !e.ctrlKey && !e.metaKey) return openSelectList(e);
      // before the field's own handler: a Radix select would open its list on ↑ / ↓
      if ((e.ctrlKey || e.metaKey) && !e.defaultPrevented && handleSectionJump(e)) {
        e.stopPropagation();
        return;
      }
      if (e.key !== "Enter" || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const el = e.target;
      if (el?.tagName !== "BUTTON" || el.getAttribute("role") !== "combobox") return;
      if (el.getAttribute("aria-expanded") === "true" || el.disabled) return;
      const hasValue = !el.querySelector("[data-placeholder]") && !el.hasAttribute("data-placeholder") && (el.textContent || "").trim();
      if (!hasValue) return;
      const scope = gridCellOf(el)?.table || formScopeOf(el);
      if (!scope) return;
      e.preventDefault();
      e.stopPropagation();
      const td = gridCellOf(el);
      const container = td ? formScopeOf(el) || td.table.closest("[role=dialog]") || document.body : scope;
      const next = adjacentField(el, container, e.shiftKey ? -1 : 1);
      if (next) focusField(next);
    };
    const stopResize = startTableResizeLayer();
    document.addEventListener("keydown", onKeyDownCapture, true);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    document.addEventListener("input", onInput, true);
    document.addEventListener("erp:applied", onApplied);
    document.addEventListener("erp:field-change", onFieldChange);
    document.addEventListener("copy", onCopy);
    document.addEventListener("cut", onCut);
    document.addEventListener("paste", onPaste);
    document.addEventListener("mousedown", handleGridMouseDown, true);
    document.addEventListener("mouseover", handleGridMouseOver);
    document.addEventListener("mouseup", handleGridMouseUp);
    return () => {
      stopResize();
      document.removeEventListener("keydown", onKeyDownCapture, true);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      document.removeEventListener("input", onInput, true);
      document.removeEventListener("erp:applied", onApplied);
      document.removeEventListener("erp:field-change", onFieldChange);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("cut", onCut);
      document.removeEventListener("paste", onPaste);
      document.removeEventListener("mousedown", handleGridMouseDown, true);
      document.removeEventListener("mouseover", handleGridMouseOver);
      document.removeEventListener("mouseup", handleGridMouseUp);
    };
  }, []);

  return (
    <>
      <KeyHintBar field={focusEl} />
      <LongTextLayer />
      <GridTools />
      <ShortcutTipLayer />
    </>
  );
}

// re-exported for components that want the same "next field" move (e.g. after a pick)
export { adjacentField, focusField, formScopeOf, isUsable };
