// Undo / redo of field changes on the current screen (Excel style).
//
// Every finished change of a field is remembered: a value typed and left, an
// entry picked in a drop-down, a note saved, and a whole paste / fill down /
// clear in an item table (one step). Ctrl+Z puts the values back through the
// same fields, so each field's own rules (decimals, caps, recalculation) apply.
//
// While the cursor is in a field that the user has just changed, Ctrl+Z is the
// browser's own typing undo; this history takes over once that field is back
// to the value it had when the cursor entered it.

import { isUsable, readFieldText, setFieldValue } from "@/lib/formKeyboard";

const LIMIT = 100;
let undoStack = []; // [{ changes: [{ el, before, after }] }]
let redoStack = [];

export function recordChanges(changes) {
  const list = (changes || []).filter((c) => c.el && c.before !== c.after);
  if (!list.length) return;
  undoStack.push({ changes: list });
  if (undoStack.length > LIMIT) undoStack.shift();
  redoStack = [];
}

export function clearHistory() {
  undoStack = [];
  redoStack = [];
}

export const canUndo = () => undoStack.some((g) => g.changes.some((c) => c.el.isConnected));
export const canRedo = () => redoStack.some((g) => g.changes.some((c) => c.el.isConnected));

function apply(group, dir) {
  const items = dir === "undo" ? group.changes.slice().reverse() : group.changes;
  let done = 0;
  for (const c of items) {
    if (!c.el.isConnected || !isUsable(c.el)) continue;
    // what the field shows now is what redo / undo brings back next time
    const now = readFieldText(c.el);
    if (dir === "undo") c.after = now;
    else c.before = now;
    if (setFieldValue(c.el, dir === "undo" ? c.before : c.after, { restore: true })) {
      done++;
    }
  }
  const first = group.changes.find((c) => c.el.isConnected)?.el || null;
  return { done, first };
}

function step(from, to, dir) {
  while (from.length) {
    const group = from.pop();
    const { done, first } = apply(group, dir);
    if (done) {
      to.push(group);
      return { field: first, count: done };
    }
    // the fields of this step are gone (line removed, screen changed): skip it
  }
  return null;
}

export const undo = () => step(undoStack, redoStack, "undo");
export const redo = () => step(redoStack, undoStack, "redo");

export function fieldName(el) {
  const label =
    el.getAttribute("aria-label") ||
    (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent) ||
    el.getAttribute("placeholder") ||
    el.getAttribute("name") ||
    "";
  return label.replace(/\s+/g, " ").trim().slice(0, 40);
}

export { readFieldText };

