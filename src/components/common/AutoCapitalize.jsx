"use client";

import { useEffect } from "react";

/**
 * First letter capital while typing — on every free-text box of the app (names, descriptions,
 * remarks, notes…). Mounted once in the protected layout; pages need nothing.
 *
 *   "abdul rohim"  → "Abdul rohim"      (only the first letter; the rest stays as typed)
 *
 * Works with controlled inputs, react-hook-form and plain inputs: the value is fixed in the
 * capture phase of the `input` event, before React reads it, and the cursor is kept in place.
 *
 * Left alone (never capitalized):
 *   - inputs that are not text (email, password, number, date, url, tel, search…), read-only / disabled
 *   - fields whose name / id / placeholder / label / autocomplete look like a login, e-mail, password,
 *     link, code, search or filter box, or a tax / bank / UPI id (see SKIP)
 *   - fields whose visible label says e-mail or mail id
 *   - anything inside an element with `data-no-capitalize`, or with autoCapitalize="off" / "none"
 */
const SKIP =
  /user\s*-?\s*(name|id)\b|login|e-?mail|\bmail\b|mail[-_\s]?id\b|pass(word|wd)?\b|\botp\b|token|secret|api\s*key|url|link|website|http|domain|slug|path|code|search|filter|find|upi|vpa|ifsc|\bpan\b|gstin?|\bhsn\b|\bsac\b|account\s*(no|number)|a\/c/i;

const EMAIL_LABEL = /e-?\s?mail|\bmail\s*id\b/i;

const TEXT_TYPES = new Set(["", "text"]);

/** The label people see for a box: its <label>, the column heading in a table, or the text just before it. */
function visibleLabel(el) {
  if (el.labels?.length) return el.labels[0].textContent;
  const cell = el.closest("td");
  if (cell) return cell.closest("table")?.tHead?.rows[0]?.cells[cell.cellIndex]?.textContent || "";
  let node = el;
  for (let up = 0; up < 4 && node && node !== document.body; up += 1, node = node.parentElement) {
    for (let prev = node.previousElementSibling; prev; prev = prev.previousElementSibling) {
      if (prev.matches("input, select, textarea") || prev.querySelector("input, select, textarea")) return "";
      const text = prev.textContent.trim();
      if (text) return text.length <= 60 ? text : "";
    }
  }
  return "";
}

export function shouldCapitalize(el) {
  if (!el || el.readOnly || el.disabled) return false;
  const isArea = el.tagName === "TEXTAREA";
  if (!isArea && (el.tagName !== "INPUT" || !TEXT_TYPES.has((el.getAttribute("type") || "").toLowerCase()))) return false;
  const ac = (el.getAttribute("autocapitalize") || "").toLowerCase();
  if (ac === "off" || ac === "none") return false;
  if (el.closest("[data-no-capitalize]")) return false;
  const im = (el.getAttribute("inputmode") || "").toLowerCase();
  if (im === "email" || im === "url" || im === "numeric" || im === "decimal" || im === "tel") return false;
  const hint = [
    el.name, el.id, el.placeholder, el.getAttribute("aria-label"), el.getAttribute("autocomplete"), el.title,
  ].filter(Boolean).join(" ");
  return !SKIP.test(hint) && !EMAIL_LABEL.test(visibleLabel(el));
}

// first letter (after leading spaces) to capital; everything else untouched
export function capitalizeFirst(v) {
  const s = String(v ?? "");
  const m = /^(\s*)(\p{Ll})/u.exec(s);
  return m ? m[1] + m[2].toUpperCase() + s.slice(m[0].length) : s;
}

export default function AutoCapitalize() {
  useEffect(() => {
    const onInput = (e) => {
      const el = e.target;
      if (e.isComposing || !shouldCapitalize(el)) return;
      const v = el.value;
      const next = capitalizeFirst(v);
      if (next === v) return;
      const { selectionStart, selectionEnd } = el;
      // the prototype setter skips React's value tracker, so React still sees a change and
      // passes the capitalized value to onChange / react-hook-form
      const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, "value").set.call(el, next);
      try { el.setSelectionRange(selectionStart, selectionEnd); } catch { /* not a text selection */ }
    };
    // window + capture: runs before React's own listener on the document
    window.addEventListener("input", onInput, true);
    return () => window.removeEventListener("input", onInput, true);
  }, []);
  return null;
}
