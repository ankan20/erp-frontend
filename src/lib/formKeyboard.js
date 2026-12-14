// Shared helpers for keyboard data entry (forms, item tables, searchable selects).
//
// Used by:
//   components/shortcuts/FormKeyboard.jsx   — Enter to next field, date keys, Esc to undo a field
//   components/erp-grid/*                   — Excel-style navigation inside item tables
//   components/common/SearchCombobox.jsx    — the searchable select
//
// Everything works on the DOM the pages already render, so no page has to be
// rewritten: values are written through the same inputs the user types in,
// which means each input's own rules (AmountInput 2 decimals, QtyInput 3
// decimals, caps, validation) still apply.
//
// Opt-outs a page can use:
//   data-enter="native"  on a field or container → Enter keeps its normal job
//   data-form-nav        on a container           → Enter-to-next-field even without a Save button
//   data-form-nav="off"                            → no Enter-to-next-field inside
//   data-grid="off"      on a table / container    → no Excel-style table keys inside
//   data-kb-skip         on a field                → Enter / arrows jump over it

// Anything the user fills in.
export const FIELD_SELECTOR =
  'input, select, textarea, [role="combobox"], button[role="checkbox"], .expandable-field, [data-kb-field]';

const NOT_FIELD_INPUT = new Set(["hidden", "button", "submit", "reset", "file", "image", "range", "color"]);
const TEXT_INPUT = new Set(["", "text", "number", "email", "tel", "url", "search", "password"]);
const DATE_INPUT = new Set(["date", "datetime-local", "time", "month", "week"]);

export function isField(el) {
  if (!el || el.nodeType !== 1) return false;
  const tag = el.tagName;
  if (tag === "INPUT") return !NOT_FIELD_INPUT.has((el.getAttribute("type") || "text").toLowerCase());
  if (tag === "SELECT" || tag === "TEXTAREA") return true;
  if (el.getAttribute("role") === "combobox") return true;
  if (el.tagName === "BUTTON" && el.getAttribute("role") === "checkbox") return true;
  if (el.classList.contains("expandable-field")) return true;
  return el.hasAttribute("data-kb-field");
}

export const isTextInput = (el) =>
  el?.tagName === "INPUT" && TEXT_INPUT.has((el.getAttribute("type") || "").toLowerCase());
export const isDateInput = (el) =>
  el?.tagName === "INPUT" && DATE_INPUT.has((el.getAttribute("type") || "").toLowerCase());
export const isCheckable = (el) =>
  el?.tagName === "INPUT" && ["checkbox", "radio"].includes((el.getAttribute("type") || "").toLowerCase());

/** Can the user put the cursor here and change the value? */
export function isUsable(el) {
  if (!el || !el.isConnected) return false;
  if (el.disabled || el.readOnly) return false;
  if (el.getAttribute("aria-disabled") === "true" || el.getAttribute("aria-readonly") === "true") return false;
  if (el.closest("[data-kb-skip], [inert]")) return false;
  if (el.tabIndex < 0 && el.tagName !== "INPUT" && el.tagName !== "SELECT" && el.tagName !== "TEXTAREA") return false;
  if (!el.getClientRects().length) return false;
  if (getComputedStyle(el).visibility === "hidden") return false;
  return true;
}

// ── components that handle a key themselves ────────────────────────────────

function reactPropsOf(node) {
  for (const k in node) if (k.startsWith("__reactProps$")) return node[k];
  return null;
}

// shared fields whose own handlers already cooperate with this layer
const COOPERATING = '[role="combobox"], .searchable-select, .expandable-field, [data-kb-field]';

/**
 * Does the field (or a wrapper between it and `stopAt`) have its own React key
 * handler for this key? Then the page-wide layer must not act on it too:
 * a search box that loads on Enter, a picker that opens on ↓, a modal that
 * saves on Enter, a field that cancels on Esc…
 */
export function handlesKeyItself(el, keyName, stopAt) {
  let node = el;
  for (let depth = 0; node && node !== stopAt && node !== document.body && depth < 8; depth++) {
    if (!node.matches?.(COOPERATING)) {
      const p = reactPropsOf(node);
      for (const fn of [p?.onKeyDown, p?.onKeyDownCapture, p?.onKeyPress, p?.onKeyUp]) {
        if (typeof fn === "function" && String(fn).includes(keyName)) return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

// ── where Enter-to-next-field applies ───────────────────────────────────────

// An entry form = the smallest section around the field that has the form's own
// Save / Draft / Submit / Edit button. List-page search boxes, filters, the
// T-code box and chat boxes are not inside one, so Enter keeps its usual job there.
const FORM_BUTTONS = ["save", "draft", "submit", "edit", "primary", "confirm"]
  .map((n) => `[data-shortcut="${n}"]`)
  .join(",");

export function formScopeOf(el) {
  if (!el?.closest) return null;
  if (el.closest('[data-enter="native"], [data-shortcut-focus], [data-form-nav="off"]')) return null;
  if (el.tagName === "INPUT" && (el.getAttribute("type") || "").toLowerCase() === "search") return null;
  const explicit = el.closest("[data-form-nav]");
  if (explicit) return explicit;
  // a <form> element has its own Enter = submit behaviour (login, quick-add boxes)
  if (el.closest("form")) return null;
  const dialog = el.closest('[role="dialog"], [role="alertdialog"]');
  let node = el.parentElement;
  // the smallest section holding the form's buttons AND its fields (for a field
  // that is the same as before; for a Save / Submit button it is the whole
  // form, not just the button row)
  while (node && node !== document.body) {
    if (node.querySelector(FORM_BUTTONS) && node.querySelector(SCOPE_FIELDS)) return node;
    if (node === dialog) break;
    node = node.parentElement;
  }
  return null;
}
const SCOPE_FIELDS = 'input:not([type="hidden"]):not([type="file"]), select, textarea, [role="combobox"], .expandable-field';

/** All fields of a section the user can move to, in screen (DOM) order. */
export function fieldsIn(scope, { include } = {}) {
  if (!scope) return [];
  return Array.from(scope.querySelectorAll(FIELD_SELECTOR)).filter(
    (el) => el === include || (isField(el) && isUsable(el) && !insideOtherLayer(el, scope)),
  );
}

// a field inside a pop-up that sits within the scope (rare) is not part of it
function insideOtherLayer(el, scope) {
  const d = el.closest('[role="dialog"], [role="alertdialog"], [role="listbox"]');
  return !!d && d !== scope && scope.contains(d) && !d.contains(scope);
}

/** The next / previous field after `from` (dir = 1 / -1). Radio groups count as one. */
export function adjacentField(from, scope, dir = 1) {
  const list = fieldsIn(scope, { include: from });
  let i = list.indexOf(from);
  if (i < 0) {
    // `from` itself is not a field (e.g. a table): first field after / before it
    const after = list.filter((f) =>
      dir > 0
        ? from.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING && !from.contains(f)
        : from.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_PRECEDING,
    );
    return dir > 0 ? after[0] || null : after[after.length - 1] || null;
  }
  const radioName = from.type === "radio" ? from.name : null;
  for (i += dir; i >= 0 && i < list.length; i += dir) {
    const f = list[i];
    if (radioName && f.type === "radio" && f.name === radioName) continue;
    return f;
  }
  return null;
}

/** The form's main button (Draft, else Save / Submit) — Enter on the last field goes there. */
export function primaryButtonIn(scope) {
  for (const name of ["draft", "save", "submit", "primary"]) {
    const btn = Array.from(scope.querySelectorAll(`[data-shortcut="${name}"]`)).find(
      (b) => !b.disabled && b.getClientRects().length,
    );
    if (btn) return btn;
  }
  return null;
}

/** Put the cursor in a field the way Tally / Excel do: whole value selected, ready to overwrite. */
export function focusField(el, { select = true } = {}) {
  if (!el) return;
  el.focus({ preventScroll: true });
  el.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  if (select && isTextInput(el)) {
    try {
      el.select();
    } catch {
      /* number inputs in some browsers */
    }
  }
}

// ── reading and writing values ──────────────────────────────────────────────

/** What the user sees in a field, as text (for copy, fill down, "is this row empty?"). */
export function readFieldText(el) {
  if (!el) return "";
  if (el.tagName === "SELECT") {
    const opt = el.options[el.selectedIndex];
    return opt && opt.value !== "" ? opt.text.trim() : "";
  }
  if (isCheckable(el)) return el.checked ? "TRUE" : "";
  if (el.getAttribute("role") === "checkbox") return el.getAttribute("data-state") === "checked" ? "TRUE" : "";
  if (el.tagName === "INPUT" || el.tagName === "TEXTAREA") return el.value ?? "";
  if (el.hasAttribute("data-value")) return el.getAttribute("data-value") || "";
  return (el.textContent || "").trim();
}

/** Text of a table cell: its field's value, else the cell's own text. */
export function readCellText(td) {
  const field = td.querySelector(FIELD_SELECTOR);
  if (field && isField(field)) return readFieldText(field);
  return (td.innerText || "").trim();
}

let applying = 0;
/** True while the app itself is writing values (paste, fill down, undo) — not the user typing. */
export const isApplyingValues = () => applying > 0;

function setNative(el, value) {
  const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype
    : el.tagName === "SELECT" ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  if (setter) setter.call(el, value);
  else el.value = value;
}

// "15/03/2026", "15-3-26", "2026-03-15" → "2026-03-15"
export function parseDateText(text) {
  const s = String(text || "").trim();
  if (!s) return "";
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})$/.exec(s);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  return null;
}

/**
 * Write text into a field exactly as if the user typed / picked it.
 * Returns true when the field took the value.
 */
export function setFieldValue(el, text, { restore = false } = {}) {
  const ok = writeField(el, text, restore);
  // tell the keyboard layer the app (not the user) changed this field — see FormKeyboard
  if (ok) el.dispatchEvent(new CustomEvent("erp:applied", { bubbles: true }));
  return ok;
}

function writeField(el, text, restore) {
  if (!el || !isUsable(el)) return false;
  const value = text == null ? "" : String(text);
  applying++;
  try {
    // searchable select / note field: the component resolves the text itself
    if (el.getAttribute("role") === "combobox" || el.classList.contains("expandable-field") || el.hasAttribute("data-kb-field")) {
      const ev = new CustomEvent("erp:set-text", { detail: { text: value, ok: false, restore }, bubbles: false });
      el.dispatchEvent(ev);
      return !!ev.detail.ok;
    }
    if (el.tagName === "BUTTON" && el.getAttribute("role") === "checkbox") {
      const want = /^(true|yes|y|1|✓|x)$/i.test(value.trim());
      if ((el.getAttribute("data-state") === "checked") !== want) el.click();
      return true;
    }
    if (isCheckable(el)) {
      const want = /^(true|yes|y|1|✓|x)$/i.test(value.trim());
      if (el.checked !== want) el.click();
      return true;
    }
    if (el.tagName === "SELECT") {
      const t = value.trim().toLowerCase();
      const opt = Array.from(el.options).find((o) => o.value.toLowerCase() === t || o.text.trim().toLowerCase() === t);
      if (!opt && t) return false;
      setNative(el, opt ? opt.value : "");
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    }
    let v = value;
    if (isDateInput(el) && el.type === "date") {
      const d = parseDateText(value);
      if (d === null) return false;
      v = d;
    } else if (el.tagName === "INPUT") {
      v = v.replace(/[\r\n]+/g, " ").trim();
    }
    setNative(el, v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  } finally {
    applying--;
  }
}

export const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

/** Wait (up to ms) until check() returns something truthy. */
export async function waitFor(check, ms = 1500) {
  const start = Date.now();
  for (;;) {
    const v = check();
    if (v) return v;
    if (Date.now() - start > ms) return null;
    await new Promise((r) => setTimeout(r, 30));
  }
}
