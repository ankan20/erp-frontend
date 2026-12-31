// ERP grid — Excel / Tally style keys for every editable item table.
//
// Mounted once (components/shortcuts/FormKeyboard.jsx); works on any <table>
// whose cells hold fields. Values are always written through the cell's own
// input, so AmountInput (2 decimals), QtyInput (3 decimals), caps and all
// calculations behave exactly as when the user types.
//
//   ↑ ↓                 same column, previous / next line
//   ← →                 previous / next cell when the cursor is at the start / end of the text
//   Enter / Shift+Enter next / previous cell; at the end of a filled last line a new
//                       line is added (Add Row), on an empty last line the cursor leaves the table
//   Ctrl+↑ / Ctrl+↓     first / last line          Ctrl+Home / Ctrl+End  first / last cell
//   Shift+↑↓ (←→)       select a block of cells    click Sl No cell: select the line
//   Ctrl+C / Ctrl+X     copy / cut the block (pastes into Excel as rows and columns)
//   Ctrl+V              paste rows and columns from Excel or this table (new lines added as needed)
//   Ctrl+D              fill down (copy the top value of the block, or the cell above)
//   Delete              clear the selected block
//   Ctrl+Z / Ctrl+Y     undo / redo (paste, fill and clear are one step) — lib/formHistory.js
//   Alt+R               remove the current line (same as its delete button)
//   F2                  edit the cell: cursor to the end of the text
//   Esc                 put back the value the cell had when you entered it
//   Ctrl+A (twice)      first: the cell's text; again: the whole table
//
// A cell can hold several fields one under the other (Item Name + Description). Keys on one cell
// (copy, paste, Ctrl+D, ↑ ↓, Ctrl+A) act on the field you are in: `sel.i` is its number in the cell
// (gridDom fieldsOf). Keys on a block, and "duplicate line", take all fields of each cell.
//   PageUp / PageDown   10 lines up / down in the same column
//   Alt+Shift+D         duplicate the line (copied into a new line at the end)
//   Shift+F10 / Menu    the table menu (also right-click; Shift+right-click = browser menu)
//
// The menu and the selection status bar (lines × columns, Sum / Avg / Min / Max)
// live in components/shortcuts/GridTools.jsx; this file tells it what happened
// through "erp:grid-selection" and "erp:grid-notice" events.

import {
  adjacentField,
  focusField,
  formScopeOf,
  handlesKeyItself,
  isDateInput,
  isTextInput,
  nextFrame,
  primaryButtonIn,
  readCellText,
  readFieldText,
  setFieldValue,
  waitFor,
} from "@/lib/formKeyboard";
import {
  addRowButtonFor,
  bodyRows,
  cellAt,
  dataRows,
  fieldIndexOf,
  fieldOf,
  fieldsOf,
  gridCellOf,
  isStacked,
  positionOf,
  rowCells,
  rowDeleteButton,
  stackIndexAtY,
  stackParts,
  tableFields,
  usableFieldAt,
  usableFieldOf,
  valueFieldsOf,
} from "./gridDom";
import { recordChanges, undo as historyUndo, redo as historyRedo, canUndo, canRedo } from "@/lib/formHistory";

const SEL_CLASS = "erp-cell-sel";

// ── selection (a block of cells) ────────────────────────────────────────────

let sel = null; // { table, anchor: {r,x}, focus: {r,x}, i: field of the cell you are in }
let keepSelection = false; // focus arriving from a right-click in the block / back from the table menu
let painted = [];

const rectOf = (s) => ({
  r1: Math.min(s.anchor.r, s.focus.r),
  r2: Math.max(s.anchor.r, s.focus.r),
  x1: Math.min(s.anchor.x, s.focus.x),
  x2: Math.max(s.anchor.x, s.focus.x),
});

const isBlock = () => !!sel && (sel.anchor.r !== sel.focus.r || sel.anchor.x !== sel.focus.x || sel.row);

const EDGES = ["t", "b", "l", "r"];

// mark the cells of a block: fill class + edge classes for one outline around it
function markBlock(table, rect, fill, edgePrefix) {
  const out = [];
  const { r1, r2, x1, x2 } = rect;
  const rows = bodyRows(table);
  for (let r = r1; r <= r2; r++) {
    if (!rows[r]) continue;
    for (const c of rowCells(rows[r])) {
      if (c.x + c.span - 1 < x1 || c.x > x2) continue;
      if (fill) c.td.classList.add(fill);
      if (r === r1) c.td.classList.add(`${edgePrefix}t`);
      if (r === r2) c.td.classList.add(`${edgePrefix}b`);
      if (c.x <= x1) c.td.classList.add(`${edgePrefix}l`);
      if (c.x + c.span - 1 >= x2) c.td.classList.add(`${edgePrefix}r`);
      out.push(c.td);
    }
  }
  return out;
}

function unmark(cells, fill, edgePrefix) {
  cells.forEach((td) => {
    if (fill) td.classList.remove(fill);
    EDGES.forEach((e) => td.classList.remove(`${edgePrefix}${e}`));
  });
}

function paint() {
  unmark(painted, SEL_CLASS, "erp-sel-");
  painted = [];
  if (sel && isBlock() && sel.table.isConnected) painted = markBlock(sel.table, rectOf(sel), SEL_CLASS, "erp-sel-");
  emitSelection();
}

// ── feedback for the tools layer (selection status bar, notices) ──────────
const NUM = /^-?\d+(\.\d+)?$/;
export function selectionStats() {
  if (!sel || !isBlock() || !sel.table.isConnected) return null;
  const rowsOfCells = blockCells();
  let filled = 0, n = 0, sum = 0, min = Infinity, max = -Infinity, decimals = 0, cells = 0;
  rowsOfCells.forEach((row) =>
    row.forEach((td) => {
      // Sl No (first column without a field) is a line number, not a value
      if (positionOf(td).x === 0 && !fieldOf(td)) return;
      cells++;
      const t = readCellText(td).replace(/,/g, "").replace(/^₹\s*/, "").trim();
      if (!t || t === "-" || t === "—") return;
      filled++;
      // codes such as "001" are labels, not quantities
      if (!NUM.test(t) || /^-?0\d/.test(t)) return;
      const v = Number(t);
      n++;
      sum += v;
      min = Math.min(min, v);
      max = Math.max(max, v);
      decimals = Math.max(decimals, (t.split(".")[1] || "").length);
    }),
  );
  return {
    lines: rowsOfCells.length,
    columns: Math.max(0, ...rowsOfCells.map((r) => r.length)),
    cells,
    filled,
    numbers: n,
    sum,
    avg: n ? sum / n : 0,
    min: n ? min : 0,
    max: n ? max : 0,
    decimals: Math.min(decimals, 3),
  };
}
function emitSelection() {
  document.dispatchEvent(new CustomEvent("erp:grid-selection", { detail: selectionStats() }));
}
function notice(text, tone = "info") {
  document.dispatchEvent(new CustomEvent("erp:grid-notice", { detail: { text, tone } }));
}
const plural = (n, one, many = one + "s") => `${n} ${n === 1 ? one : many}`;

// ── copied block: dashed outline until the next change / Esc (Excel) ───────
let copied = [];
export function clearCopyMark() {
  unmark(copied, null, "erp-cp-");
  copied = [];
}
function markCopied() {
  clearCopyMark();
  if (sel && isBlock()) copied = markBlock(sel.table, rectOf(sel), null, "erp-cp-");
}

// ── active cell: the common focus mark on the <td> (app/erp-theme.css) ──────
let activeTd = null;
function setActiveCell(td) {
  if (activeTd === td) return;
  activeTd?.classList.remove("erp-cell-active");
  activeTd = td;
  td?.classList.add("erp-cell-active");
}

// a cell holding several fields: light tint on the cell, the field you are in
// gets the focus mark + an edge bar (app/erp-theme.css)
let multiTd = null;
let stackWatch = null;
function setMultiCell(td) {
  if (multiTd !== td) {
    stackWatch?.disconnect();
    stackWatch = null;
    if (multiTd) {
      multiTd.classList.remove("erp-cell-multi", "erp-cell-stack", "erp-stack-error");
      multiTd.style.removeProperty("--erp-part-y");
      multiTd.style.removeProperty("--erp-part-h");
    }
    multiTd = td;
    td?.classList.add("erp-cell-multi");
  }
  if (!td) return;
  if (!stackWatch && typeof ResizeObserver !== "undefined") {
    // the text grows while typing, the line gets taller: the mark follows
    stackWatch = new ResizeObserver(() => markPart(td));
    stackWatch.observe(td);
  }
  fieldsOf(td).forEach((f) => stackWatch?.observe(f));
  markPart(td);
}

// fields one under the other: the cell itself paints the focus mark of the part you are in, from
// edge to edge and up to the other field, so no strip of the cell stays unmarked however tall the
// line is (app/erp-theme.css, .erp-cell-stack)
function markPart(td) {
  if (td !== multiTd || !td.isConnected) return;
  const fields = fieldsOf(td);
  const i = fields.findIndex((f) => f === document.activeElement);
  if (i < 0) return;
  const stacked = isStacked(fields);
  td.classList.toggle("erp-cell-stack", stacked);
  if (!stacked) return;
  const part = stackParts(td, fields)[i];
  const top = td.getBoundingClientRect().top + td.clientTop;
  const y = i === 0 ? Math.max(0, part.top - top) : part.top - top;
  const end = Math.min(td.clientHeight, part.bottom - top);
  td.style.setProperty("--erp-part-y", `${Math.round(y)}px`);
  td.style.setProperty("--erp-part-h", `${Math.max(0, Math.round(end) - Math.round(y))}px`);
  td.classList.toggle("erp-stack-error", fields[i].matches('.has-error, [aria-invalid="true"]'));
}

export function clearGridSelection() {
  sel = null;
  paint();
}

function selectSingle(table, pos, i = 0) {
  sel = { table, anchor: pos, focus: pos, i };
  paint();
}

function lastColumn(table) {
  const head = table.tHead?.rows[0];
  const cells = head ? rowCells(head) : rowCells(bodyRows(table)[0] || { cells: [] });
  const last = cells[cells.length - 1];
  return last ? last.x + last.span - 1 : 0;
}

// cells of the current block, row by row: [[td…]…]
function blockCells() {
  const { r1, r2, x1, x2 } = rectOf(sel);
  const rows = bodyRows(sel.table);
  const out = [];
  for (let r = r1; r <= r2; r++) {
    if (!rows[r]) continue;
    out.push(rowCells(rows[r]).filter((c) => c.x + c.span - 1 >= x1 && c.x <= x2).map((c) => c.td));
  }
  return out;
}

/** The one field the keys act on when no block is selected (it may be read-only), else null. */
function fieldInUse() {
  if (!sel || isBlock()) return null;
  const tr = bodyRows(sel.table)[sel.focus.r];
  const fields = fieldsOf(tr && cellAt(tr, sel.focus.x));
  return fields[sel.i || 0] || fields[0] || null;
}

const cellTexts = (td) => valueFieldsOf(td).map(readFieldText);

/** Text of a cell for the clipboard. Several fields = lines of one cell, the way Excel keeps them. */
function cellOut(td) {
  const texts = cellTexts(td);
  if (texts.length < 2) return readCellText(td).replace(/[\t\r\n]+/g, " ");
  const lines = texts.map((t) => t.replace(/[\t\r\n]+/g, " "));
  while (lines.length > 1 && !lines[lines.length - 1]) lines.pop();
  return lines.length > 1 ? `"${lines.join("\n").replace(/"/g, '""')}"` : lines[0];
}

/**
 * Writes that put `value` into the cell at r, x. An array has one text per field (copied in this
 * app); a text with line breaks (a cell copied through Excel) is spread over the fields; any other
 * text goes to field i.
 */
function writesFor(table, r, x, value, i) {
  const tr = bodyRows(table)[r];
  const n = valueFieldsOf(tr && cellAt(tr, x)).length;
  if (Array.isArray(value)) {
    if (n > 1 && value.length === n) return value.map((text, k) => ({ r, x, i: k, text }));
    value = value.filter((t) => t !== "").join(n > 1 ? "\n" : " ");
  }
  if (n > 1 && value.includes("\n")) {
    const lines = value.split("\n");
    return Array.from({ length: Math.min(n, lines.length) }, (_, k) => ({
      r, x, i: k, text: (k === n - 1 ? lines.slice(k).join("\n") : lines[k]).trim(),
    }));
  }
  return [{ r, x, i, text: value }];
}

/** The same text for every cell of the block (a block's cells give all their fields when emptied). */
function blockWrites(text) {
  const writes = [];
  blockCells().forEach((row) =>
    row.forEach((td) => {
      const at = positionOf(td);
      if (text === "" && isBlock()) {
        valueFieldsOf(td).forEach((_, i) => usableFieldAt(td, i) && writes.push({ ...at, i, text }));
      } else if (fieldsOf(td).length > 1) {
        const i = usableFieldAt(td, sel.i || 0) ? sel.i || 0 : fieldsOf(td).findIndex((_, k) => usableFieldAt(td, k));
        if (i >= 0) writes.push({ ...at, i, text });
      } else if (usableFieldOf(td)) writes.push({ ...at, text });
    }),
  );
  return writes;
}

// ── writing many cells (one undo step) ────────────────────────────────────

async function writeCells(table, writes) {
  // writes: [{ r, x, text, i }] — i = field of the cell; without it the first one that can be typed in
  const changes = [];
  let lastRow = -1;
  for (const w of writes) {
    if (w.r !== lastRow) {
      if (lastRow >= 0) await nextFrame(); // let the line recalculate before the next one
      lastRow = w.r;
    }
    // a picked item may fill its own description: let it, then write ours
    if (w.i > 0 && changes.length) await nextFrame();
    const tr = bodyRows(table)[w.r];
    const td = tr && cellAt(tr, w.x);
    const field = w.i == null ? usableFieldOf(td) : usableFieldAt(td, w.i);
    if (!field) continue;
    const before = readFieldText(field);
    if (before === w.text) continue;
    if (setFieldValue(field, w.text, { restore: w.text === "" })) changes.push({ el: field, before, after: w.text });
  }
  // the status bar shows the new totals
  if (changes.length) requestAnimationFrame(emitSelection);
  return changes;
}

const remember = (_table, changes) => recordChanges(changes);

// ── moving ──────────────────────────────────────────────────────────────────

// nearest line above / below that has a usable field in column x: the same field of
// a cell with several (description → description), else the cell's first
function vertical(table, from, dir, toEdge, i = 0) {
  const rows = bodyRows(table);
  let found = null;
  for (let r = from.r + dir; r >= 0 && r < rows.length; r += dir) {
    const td = cellAt(rows[r], from.x);
    const f = (i && usableFieldAt(td, i)) || usableFieldOf(td);
    if (f) {
      found = { r, f };
      if (!toEdge) break;
    }
  }
  return found;
}

const rowHasData = (tr) =>
  Array.from(tr.cells).some((td) => cellTexts(td).some((t) => t.trim() !== ""));

async function enterNext(e, table, field, td) {
  const fields = tableFields(table);
  const i = fields.indexOf(field);
  const dir = e.shiftKey ? -1 : 1;
  const next = fields[i + dir];
  if (next) return focusField(next);
  if (dir < 0) {
    const prev = adjacentField(table, formScopeOf(table) || document.body, -1);
    return prev && focusField(prev);
  }

  // past the last cell: new line, or leave the table
  const tr = td.parentElement;
  const add = addRowButtonFor(table);
  if (add && !add.disabled && rowHasData(tr)) {
    const before = dataRows(table).length;
    add.click();
    const newRow = await waitFor(() => {
      const rows = dataRows(table);
      return rows.length > before ? rows[rows.length - 1] : null;
    });
    const first = newRow && Array.from(newRow.cells).map(usableFieldOf).find(Boolean);
    if (first) focusField(first);
    return;
  }
  const scope = formScopeOf(table) || table.closest('[role="dialog"]') || document.body;
  const after = adjacentField(table, scope, 1);
  if (after) return focusField(after);
  primaryButtonIn(scope)?.focus();
}

const caretAtStart = (el) => !isTextInput(el) || (el.selectionStart === 0 && el.selectionEnd === 0) || el.selectionStart == null;
const caretAtEnd = (el) =>
  !isTextInput(el) || el.selectionStart == null || (el.selectionStart === el.value.length && el.selectionEnd === el.value.length);
const allSelected = (el) =>
  isTextInput(el) && el.selectionStart === 0 && el.selectionEnd === el.value.length;
const isNoteBox = (el) => el.hasAttribute("data-kb-field") || el.classList.contains("expandable-field");
/** Ctrl+A was pressed here before: all of the field's text is marked. */
const allMarked = (el) => {
  if (allSelected(el)) return true;
  if (el.tagName === "TEXTAREA") return el.selectionStart === 0 && el.selectionEnd === el.value.length;
  const s = window.getSelection();
  return !!s && !s.isCollapsed && s.containsNode(el, true) && s.toString().trim() === (el.innerText || "").trim();
};

// ── key handler ─────────────────────────────────────────────────────────────

/** Handle a keydown inside a table cell. Returns true when the key was used. */
export function handleGridKeyDown(e) {
  const target = e.target;
  const grid = gridCellOf(target);

  // a selected line (Sl No click) keeps the focus on the table itself
  if (!grid && sel && target === sel.table) return handleBlockKeys(e, sel.table);
  if (!grid) return false;

  const { td, table } = grid;
  const field = target;
  const ctrl = e.ctrlKey || e.metaKey;
  const pos = positionOf(td);
  const multiLine = field.tagName === "TEXTAREA";
  const native = multiLine || field.tagName === "SELECT" || isDateInput(field);

  if (!sel || sel.table !== table) selectSingle(table, pos, fieldIndexOf(td, field));
  // no block: the keys always mean the field they were pressed in
  else if (!isBlock() && sel.focus.r === pos.r && sel.focus.x === pos.x) sel.i = fieldIndexOf(td, field);

  // block operations (copy is a separate event)
  if (handleBlockKeys(e, table)) return true;

  // Ctrl+A: first press = the cell's text (native); again = the whole table
  if (ctrl && !e.altKey && !e.shiftKey && letter(e, "a")) {
    if (readFieldText(field) && !allMarked(field)) {
      if (multiLine || isTextInput(field)) return false; // the browser marks the text
      if (isNoteBox(field)) {
        e.preventDefault();
        window.getSelection()?.selectAllChildren(field);
        if (allMarked(field)) return true;
      }
    }
    // empty, already marked, or nothing to mark (list, date): the whole table
    e.preventDefault();
    if (isNoteBox(field)) window.getSelection()?.removeAllRanges();
    selectAllLines(table);
    return true;
  }
  // Alt+Shift+D: duplicate the line
  if (e.altKey && e.shiftKey && !ctrl && e.code === "KeyD") {
    e.preventDefault();
    duplicateLine(table, pos.r);
    return true;
  }
  // Shift+F10 / context-menu key: the table menu at this cell
  if ((e.key === "F10" && e.shiftKey && !ctrl && !e.altKey) || e.key === "ContextMenu") {
    e.preventDefault();
    openMenuAt(td);
    return true;
  }

  switch (e.key) {
    case "PageUp":
    case "PageDown": {
      if (e.altKey || ctrl || native) return false;
      const dir = e.key === "PageDown" ? 1 : -1;
      let at = { r: pos.r, x: pos.x };
      let hit = null;
      for (let i = 0; i < 10; i++) {
        const h = vertical(table, at, dir, false, sel.i);
        if (!h) break;
        hit = h;
        at = { r: h.r, x: pos.x };
      }
      e.preventDefault();
      if (hit) focusField(hit.f);
      return true;
    }
    case "ArrowUp":
    case "ArrowDown": {
      if (e.altKey || native || handlesKeyItself(field, e.key, td)) return false;
      const dir = e.key === "ArrowDown" ? 1 : -1;
      const hit = vertical(table, sel.focus, dir, ctrl, sel.i);
      e.preventDefault();
      if (!hit) return true;
      if (e.shiftKey) {
        sel.focus = { r: hit.r, x: sel.focus.x };
        paint();
        return true;
      }
      focusField(hit.f);
      return true;
    }
    case "ArrowLeft":
    case "ArrowRight": {
      if (e.altKey || ctrl || native || handlesKeyItself(field, e.key, td)) return false;
      const dir = e.key === "ArrowRight" ? 1 : -1;
      const atEdge = dir > 0 ? caretAtEnd(field) : caretAtStart(field);
      if (e.shiftKey) {
        if (!isBlock() && !atEdge && !allSelected(field)) return false; // normal text selection
        const cells = rowCells(td.parentElement);
        const cur = cells.findIndex((c) => c.x <= sel.focus.x && sel.focus.x < c.x + c.span);
        const nxt = cells[cur + dir];
        if (!nxt) return true;
        e.preventDefault();
        sel.focus = { r: sel.focus.r, x: nxt.x };
        paint();
        return true;
      }
      if (!atEdge && !allSelected(field)) return false;
      const fields = tableFields(table);
      const next = fields[fields.indexOf(field) + dir];
      if (!next || next.closest("tr") !== td.parentElement) return false;
      e.preventDefault();
      focusField(next);
      return true;
    }
    case "Enter": {
      if (ctrl || e.altKey || multiLine) return false;
      // an open list handles Enter itself; after it took an entry (kbPicked) move on
      if (field.getAttribute("aria-expanded") === "true" && !e.kbPicked) return false;
      const isCheckbox = field.getAttribute("role") === "checkbox";
      if (!e.kbPicked && !isCheckbox && handlesKeyItself(field, "Enter", td)) return false;
      e.preventDefault();
      enterNext(e, table, field, td);
      return true;
    }
    case "Home":
    case "End": {
      if (!ctrl) return false;
      const fields = tableFields(table);
      const f = e.key === "Home" ? fields[0] : fields[fields.length - 1];
      if (!f) return false;
      e.preventDefault();
      focusField(f);
      return true;
    }
    case "F2": {
      if (!isTextInput(field)) return false;
      e.preventDefault();
      const n = field.value.length;
      try {
        field.setSelectionRange(n, n);
      } catch {
        /* number input */
      }
      return true;
    }
    case "r":
    case "R": {
      if (!e.altKey || ctrl || e.code !== "KeyR") return false;
      const btn = rowDeleteButton(td.parentElement);
      e.preventDefault();
      if (!btn || btn.disabled) return true;
      btn.click();
      // stay on the same line number
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const rows = dataRows(table);
        const tr = rows[Math.min(pos.r, rows.length - 1)];
        const f = tr && (usableFieldOf(cellAt(tr, pos.x)) || Array.from(tr.cells).map(usableFieldOf).find(Boolean));
        if (f) focusField(f);
      }));
      return true;
    }
    default:
      return false;
  }
}

// Keys that work on a whole block of cells
// Ctrl/⌘ + letter by the letter typed or by the physical key: on non-US layouts
// (Dvorak, Colemak…) the two differ, and some remote desktops / browsers leave
// e.code empty. Either one counts.
const letter = (e, ch) => (e.key || "").toLowerCase() === ch || e.code === `Key${ch.toUpperCase()}`;

function handleBlockKeys(e, table) {
  const ctrl = e.ctrlKey || e.metaKey;

  // Ctrl/⌘ + C / X / V on a selected block, or with the table itself focused (a
  // line picked by Sl No, a cell with no field). The browser's own copy event is
  // not enough here: Safari sends none when no text is selected, and a click on a
  // cell without a field leaves the cursor outside the table. Same path as the
  // table menu, which is what made "right-click → Copy" work and the keys not.
  // Inside one field (no block) the field keeps its own copy of the text you marked.
  if (ctrl && !e.altKey && !e.shiftKey && (letter(e, "c") || letter(e, "x") || letter(e, "v"))) {
    const tableFocused = e.target === table;
    if (letter(e, "v")) {
      if (!tableFocused) return false; // a field gets the paste event itself (handleGridPaste)
      e.preventDefault();
      gridActions.paste();
      return true;
    }
    if (!isBlock() && !tableFocused) {
      // one cell: text marked inside the field → the field copies just that
      // (native); nothing marked → copy the whole cell, as Excel does
      const f = e.target;
      const marked = (isTextInput(f) || f.tagName === "TEXTAREA") && f.selectionStart !== f.selectionEnd;
      if (marked || !letter(e, "c") || !sel) return false;
    }
    e.preventDefault();
    if (letter(e, "c")) gridActions.copy();
    else gridActions.cut();
    return true;
  }

  if (ctrl && !e.altKey && !e.shiftKey && letter(e, "d")) {
    e.preventDefault();
    fillDown(table);
    return true;
  }
  if ((e.key === "Delete" || e.key === "Backspace") && !ctrl && !e.altKey && isBlock()) {
    e.preventDefault();
    writeCells(table, blockWrites("")).then((ch) => {
      remember(table, ch);
      notice(`Cleared ${plural(ch.length, "cell")}${ch.length ? " · Ctrl+Z to undo" : ""}`);
    });
    return true;
  }
  if (e.key === "Escape" && copied.length) {
    e.preventDefault();
    clearCopyMark();
    return true;
  }
  if (e.key === "Escape" && isBlock()) {
    // first Esc drops the block selection
    e.preventDefault();
    const s = sel;
    selectSingle(s.table, s.focus, fieldIndexOf(cellAt(bodyRows(s.table)[s.focus.r], s.focus.x), document.activeElement));
    return true;
  }
  return false;
}

async function fillDown(table) {
  const writes = [];
  if (isBlock()) {
    const { r1, r2, x1, x2 } = rectOf(sel);
    const rows = bodyRows(table);
    for (const c of rowCells(rows[r1])) {
      if (c.x + c.span - 1 < x1 || c.x > x2) continue;
      const texts = cellTexts(c.td);
      const value = texts.length > 1 ? texts : readCellText(c.td);
      for (let r = r1 + 1; r <= r2; r++) if (rows[r]) writes.push(...writesFor(table, r, c.x, value));
    }
  } else {
    // single cell: take the value of the line above (Excel Ctrl+D), from the same field
    const { r, x } = sel.focus;
    const i = sel.i || 0;
    const above = vertical(table, { r, x }, -1, false, i);
    if (!above) return;
    const from = i ? usableFieldAt(cellAt(bodyRows(table)[above.r], x), i) : above.f;
    if (!from) return;
    writes.push({ r, x, i: i || undefined, text: readFieldText(from) });
  }
  const ch = await writeCells(table, writes);
  remember(table, ch);
  notice(ch.length ? `Filled ${plural(ch.length, "cell")} down · Ctrl+Z to undo` : "Nothing to fill — the values are already the same");
}

// ── mouse: Shift+click, drag, Sl No click ─────────────────────────────────

let dragFrom = null; // { table, pos, x, y }: where a drag over cells started
const DRAG_START = 8; // px: a hand that slips a little while clicking does not mark cells

// a press on one of these opens / closes its list: it is never the start of a drag over cells
const isSelectField = (el) => !!el.closest?.('select, [role="combobox"]');

export function handleGridMouseDown(e) {
  dragFrom = null; // a native list swallows the mouse-up of the press that opened it
  // right-click inside the selected block: the click focuses that field, but the
  // block must stay selected for the table menu
  if (e.button === 2) {
    const g = gridCellOf(e.target) || (e.target.closest?.("td") ? { td: e.target.closest("td"), table: e.target.closest("table") } : null);
    if (g && sel && sel.table === g.table && isBlock()) {
      const p = positionOf(g.td);
      const { r1, r2, x1, x2 } = rectOf(sel);
      if (p.r >= r1 && p.r <= r2 && p.x >= x1 && p.x <= x2) keepSelection = true;
    }
    return;
  }
  if (e.button !== 0) return;
  const grid = gridCellOf(e.target);
  if (!grid) {
    // A click outside the selected block's table (empty page, a panel, a heading)
    // moves the focus nowhere, so no focusin clears the block: clear it here.
    if (sel && clickLeavesSelection(e)) {
      clearGridSelection();
      clearCopyMark();
    }
    return;
  }
  const { td, table } = grid;
  const pos = positionOf(td);
  if (pos.r < 0) return;

  // Shift+click: extend the block from the current cell
  if (e.shiftKey && sel && sel.table === table && table.contains(document.activeElement)) {
    e.preventDefault();
    sel.focus = pos;
    paint();
    return;
  }

  // click on a cell without a field in the first column (Sl No): select the line
  const hasField = !!fieldOf(td);
  if (!hasField && pos.x === 0 && dataRows(table).includes(td.parentElement)) {
    e.preventDefault();
    const extend = e.shiftKey && sel && sel.table === table && sel.row;
    sel = {
      table,
      row: true,
      anchor: extend ? sel.anchor : { r: pos.r, x: 0 },
      focus: { r: pos.r, x: lastColumn(table) },
    };
    if (!table.hasAttribute("tabindex")) table.setAttribute("tabindex", "-1");
    table.focus({ preventScroll: true });
    paint();
    return;
  }

  const inField = fieldsOf(td).some((f) => f.contains(e.target));
  // The list of a searchable select is drawn inside its cell. A click on it (or on the ▾, or in any
  // other pop-up of the cell) belongs to that field: moving the focus would close the list before
  // the entry is taken.
  if (!inField && inPopup(td, e.target)) {
    selectSingle(table, pos, fieldIndexOf(td, document.activeElement));
    return;
  }

  if (!isSelectField(e.target)) dragFrom = { table, pos, x: e.clientX, y: e.clientY };
  const part = inField ? fieldIndexOf(td, e.target) : stackIndexAtY(td, e.clientY);
  selectSingle(table, pos, Math.max(0, part));
  // a cell with no field to type in (plain text, read-only / disabled value):
  // without this the cursor stays outside the table and Ctrl+C, Esc… never reach it.
  // A click on a button / link / field inside the cell keeps its own focus.
  const focusable = e.target.closest?.("button, a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex], [contenteditable=true]");
  if (!focusable || focusable === table || !td.contains(focusable)) {
    const near = !inField && part >= 0 && !e.target.closest("label") && usableFieldAt(td, part);
    if (near) {
      // the empty strip beside a field in a tall line is part of that field
      e.preventDefault();
      focusField(near);
    } else if (!usableFieldOf(td)) {
      if (!table.hasAttribute("tabindex")) table.setAttribute("tabindex", "-1");
      requestAnimationFrame(() => table.focus({ preventScroll: true }));
    }
  }
}

/** Is `el` in something drawn over the cell (a list, a menu, the ▾ on a field), not in the cell itself? */
function inPopup(td, el) {
  for (let n = el; n && n !== td; n = n.parentElement) {
    if (/^(fixed|absolute)$/.test(getComputedStyle(n).position)) return true;
  }
  return false;
}

/** Should this left-click (not on a grid cell) drop the current block selection? */
function clickLeavesSelection(e) {
  const t = e.target;
  if (!t?.closest) return true;
  // the table's own menu and the selection status bar act on the block
  if (t.closest(".erp-grid-menu, .erp-grid-status")) return false;
  // header of the selected table: column resize / sort, not "leave the table"
  if (sel?.table?.tHead && sel.table.tHead.contains(t)) return false;
  // a scrollbar of a scrolling area (e.g. the table's own wrapper) is not a click away
  if (t.clientWidth && (e.offsetX > t.clientWidth || e.offsetY > t.clientHeight)) return false;
  return true;
}

export function handleGridMouseOver(e) {
  if (!dragFrom) return;
  if (!(e.buttons & 1)) {
    dragFrom = null; // released outside the window
    return;
  }
  if (!isBlock() && Math.hypot(e.clientX - dragFrom.x, e.clientY - dragFrom.y) < DRAG_START) return;
  const grid = gridCellOf(e.target);
  if (!grid || grid.table !== dragFrom.table) return;
  const pos = positionOf(grid.td);
  if (pos.r === dragFrom.pos.r && pos.x === dragFrom.pos.x && !isBlock()) return;
  sel = { table: dragFrom.table, anchor: dragFrom.pos, focus: pos };
  // dragging over cells selects cells, not the text of the first one
  const a = document.activeElement;
  if (isTextInput(a) && a.selectionStart !== a.selectionEnd) a.setSelectionRange(a.selectionEnd, a.selectionEnd);
  paint();
}

export function handleGridMouseUp() {
  dragFrom = null;
}

export function handleGridFocusIn(e) {
  // the table menu takes the focus while it is open: the block stays selected
  if (e.target.closest?.(".erp-grid-menu")) return;
  const grid = gridCellOf(e.target);
  if (grid && keepSelection) {
    keepSelection = false;
    return;
  }
  keepSelection = false;
  if (!grid) {
    setActiveCell(null);
    setMultiCell(null);
    if (sel && e.target !== sel.table) clearGridSelection();
    return;
  }
  // one focus mark only: a cell with one field is marked as a whole; in a cell
  // holding several fields (Item Name + Description…) only the field you are in
  // is marked (.erp-focus, removed again on focusout by FormKeyboard)
  const fieldsHere = fieldsOf(grid.td);
  if (fieldsHere.length > 1) {
    setActiveCell(null);
    setMultiCell(grid.td);
    if (!e.target.classList.contains("erp-inline-edit")) e.target.classList.add("erp-focus");
  } else {
    setMultiCell(null);
    setActiveCell(grid.td);
  }
  // arriving in a cell (arrow keys, Enter, Tab, click) starts a new selection;
  // Shift+arrows and Shift+click extend without moving the focus
  selectSingle(grid.table, positionOf(grid.td), fieldIndexOf(grid.td, e.target));

  // a click into a number cell selects its value, so typing replaces it (Excel):
  // no more "012" when the cell showed 0
  const el = e.target;
  const numeric =
    el.tagName === "INPUT" &&
    (el.type === "number" || /decimal|numeric/.test(el.getAttribute("inputmode") || ""));
  if (numeric && dragFrom) {
    const selectAll = () => {
      document.removeEventListener("mouseup", selectAll, true);
      requestAnimationFrame(() => {
        if (document.activeElement === el && el.selectionStart === el.selectionEnd) {
          try {
            el.select();
          } catch {
            /* number inputs in some browsers */
          }
        }
      });
    };
    document.addEventListener("mouseup", selectAll, true);
  }
}

// ── clipboard ───────────────────────────────────────────────────────────────

let lastCopied = null; // text this table put on the clipboard (columns map 1:1 when pasted back)
let lastCells = null; // the same as fields: [line][cell] = [text of each field]; null when one field was copied
const sameText = (a, b) => a != null && b != null && a.replace(/\r\n?/g, "\n") === b.replace(/\r\n?/g, "\n");

// the block belongs to the table the cursor is in — or the cursor is nowhere
// (a click on a cell without a field leaves it on the page body)
const inSelectedTable = () => {
  if (!sel || !sel.table.isConnected) return false;
  const a = document.activeElement;
  return !a || a === document.body || a === sel.table || sel.table.contains(a);
};

// text the next copy event must put on the clipboard (fallback path below)
let pendingCopy = null;

/** Put text on the clipboard: async clipboard first, then the copy event. */
async function writeClipboard(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* not allowed here (http, permissions): try the copy event */
  }
  pendingCopy = text;
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  const used = pendingCopy === null;
  pendingCopy = null;
  return ok && used;
}

function blockTSV() {
  const f = fieldInUse();
  if (f) return readFieldText(f); // one cell: the field you are in, as it is
  return blockCells().map((row) => row.map(cellOut).join("\t")).join("\n");
}
const copiedCells = () => (isBlock() ? blockCells().map((row) => row.map((td) => (fieldOf(td) ? cellTexts(td) : [readCellText(td)]))) : null);

export function handleGridCopy(e) {
  if (pendingCopy !== null) {
    // writeClipboard() fallback: put exactly that text on the clipboard
    e.preventDefault();
    e.clipboardData.setData("text/plain", pendingCopy);
    pendingCopy = null;
    return;
  }
  if (!isBlock() || !inSelectedTable()) return;
  const text = blockTSV();
  e.preventDefault();
  e.clipboardData.setData("text/plain", text);
  lastCopied = text;
  lastCells = copiedCells();
  markCopied();
  const st = selectionStats();
  if (st) notice(`Copied ${plural(st.lines, "line")} × ${plural(st.columns, "column")} · paste here or in Excel`);
}

/** The cursor left the table (focusout to nowhere / another area). */
export function handleGridFocusOut(e) {
  if (!gridCellOf(e.target)) return;
  // the next focus target is not known yet; check after it lands
  setTimeout(() => {
    if (!gridCellOf(document.activeElement)) {
      setActiveCell(null);
      setMultiCell(null);
    }
  }, 0);
}

export function handleGridCut(e) {
  if (!isBlock() || !inSelectedTable()) return;
  handleGridCopy(e);
  const table = sel.table;
  writeCells(table, blockWrites("")).then((ch) => {
    remember(table, ch);
    notice(`Cut ${plural(ch.length, "cell")} · Ctrl+V to paste · Ctrl+Z to undo`);
  });
}

const parseTSV = (text) => {
  const all = text.replace(/\r\n?/g, "\n");
  if (/(^|[\t\n])"/.test(all)) {
    // a cell with line breaks comes in quotes: "Cement<newline>OPC 53" is one cell. A quote that is
    // not closed at the end of its cell is ordinary text.
    const rows = [[]];
    const cell = /"((?:[^"]|"")*)"(?=[\t\n]|$)|([^\t\n]*)/y;
    for (let at = 0; ; ) {
      cell.lastIndex = at;
      const m = cell.exec(all);
      rows[rows.length - 1].push(m[1] !== undefined && m[1].includes("\n") ? m[1].replace(/""/g, '"') : m[0]);
      at += m[0].length;
      if (at >= all.length) break;
      if (all[at] === "\n") {
        if (at === all.length - 1) break; // Excel adds a final newline
        rows.push([]);
      }
      at++;
    }
    return rows;
  }
  const lines = all.split("\n");
  if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop(); // Excel adds a final newline
  return lines.map((l) => l.split("\t"));
};

/** More than one value: several cells, or one cell with a line for each of its fields. */
const isTable = (data) =>
  data.length > 1 || data[0].length > 1 || Array.isArray(data[0][0]) || data[0][0].includes("\n");

export function handleGridPaste(e) {
  const grid = gridCellOf(e.target);
  if (!grid) return;
  const text = e.clipboardData?.getData("text/plain") ?? "";
  // one field copied here is one value, also when it has line breaks of its own
  const own = sameText(text, lastCopied);
  const data = own && !lastCells ? [[lastCopied]] : own ? lastCells : parseTSV(text);
  const multi = !(own && !lastCells) && isTable(data);

  // one value into a block of cells: fill every cell of the block
  if (!multi && isBlock() && sel.table === grid.table) {
    e.preventDefault();
    writeCells(grid.table, blockWrites(data[0][0])).then((ch) => {
      remember(grid.table, ch);
      notice(`Pasted into ${plural(ch.length, "cell")} · Ctrl+Z to undo`);
    });
    return;
  }
  if (!multi) {
    // single value: the field pastes it itself (its own rules apply); a note box that is not
    // being edited cannot, so it is written here
    if (!isNoteBox(e.target)) return;
    e.preventDefault();
    const at = { ...positionOf(grid.td), i: fieldIndexOf(grid.td, e.target), text: data[0][0] };
    writeCells(grid.table, [at]).then((ch) => remember(grid.table, ch));
    return;
  }
  e.preventDefault();
  pasteBlock(grid.table, positionOf(grid.td), data, own, fieldIndexOf(grid.td, e.target));
}

async function pasteBlock(table, start, data, sameLayout, startField = 0) {
  clearCopyMark();
  const startRow = isBlock() && sel.table === table ? rectOf(sel).r1 : start.r;
  const startX = isBlock() && sel.table === table ? rectOf(sel).x1 : start.x;

  // Columns to fill: copied from this table → same columns; from Excel → the
  // editable columns from here to the right, so "Item, Qty, Rate" lands even
  // when read-only columns sit in between.
  const template = bodyRows(table)[startRow];
  let cols;
  if (sameLayout) {
    cols = rowCells(template).filter((c) => c.x >= startX).map((c) => c.x);
  } else {
    cols = rowCells(template).filter((c) => c.x >= startX && fieldOf(c.td) && !fieldOf(c.td).disabled).map((c) => c.x);
  }

  const rowsList = () => bodyRows(table);
  const dataList = () => dataRows(table);
  const changes = [];
  let added = 0, pasted = 0, stopped = false;
  for (let i = 0; i < data.length; i++) {
    // need another line? press Add Row and wait for it
    let r = startRow + i;
    const firstData = dataList()[0] ? rowsList().indexOf(dataList()[0]) : 0;
    const lastData = rowsList().indexOf(dataList()[dataList().length - 1]);
    if (r > lastData) {
      const add = addRowButtonFor(table);
      if (!add || add.disabled) { stopped = true; break; }
      const before = dataList().length;
      add.click();
      const ok = await waitFor(() => dataList().length > before);
      if (!ok) { stopped = true; break; }
      added++;
      r = rowsList().indexOf(dataList()[dataList().length - 1]);
    }
    if (r < firstData) continue;
    const writes = data[i].slice(0, cols.length).flatMap((value, j) =>
      writesFor(table, r, cols[j], Array.isArray(value) ? value : value.trim(), j === 0 && startField ? startField : undefined));
    changes.push(...(await writeCells(table, writes)));
    pasted++;
    await nextFrame();
  }
  remember(table, changes);
  const width = Math.max(...data.map((d) => d.length));
  const parts = [`Pasted ${plural(pasted, "line")} × ${plural(Math.min(width, cols.length), "column")}`];
  if (added) parts.push(`${plural(added, "new line")} added`);
  if (stopped) parts.push(`${plural(data.length - pasted, "line")} not pasted (this table cannot add more lines)`);
  if (width > cols.length) parts.push(`${plural(width - cols.length, "column")} left out (no more editable columns)`);
  parts.push("Ctrl+Z to undo");
  notice(parts.join(" · "), stopped ? "warn" : "info");
  const s = { r: startRow, x: startX };
  sel = { table, anchor: s, focus: { r: startRow + data.length - 1, x: cols[Math.min(data[0].length, cols.length) - 1] ?? startX } };
  paint();
}


// ── whole-line actions (keys above and the table menu) ─────────────────────

function selectAllLines(table) {
  const rows = bodyRows(table);
  const data = dataRows(table);
  if (!data.length) return;
  sel = {
    table,
    row: true,
    anchor: { r: rows.indexOf(data[0]), x: 0 },
    focus: { r: rows.indexOf(data[data.length - 1]), x: lastColumn(table) },
  };
  paint();
}

function selectLine(table, r) {
  sel = { table, row: true, anchor: { r, x: 0 }, focus: { r, x: lastColumn(table) } };
  paint();
}

async function duplicateLine(table, r) {
  const tr = bodyRows(table)[r];
  if (!tr || !dataRows(table).includes(tr)) return;
  const values = rowCells(tr)
    .flatMap((c) => valueFieldsOf(c.td).map((f, i) => (usableFieldAt(c.td, i) ? { x: c.x, i, text: readFieldText(f) } : null)))
    .filter(Boolean);
  const add = addRowButtonFor(table);
  if (!add || add.disabled) {
    notice("This table cannot add lines here", "warn");
    return;
  }
  const before = dataRows(table).length;
  add.click();
  if (!(await waitFor(() => dataRows(table).length > before))) return;
  const data = dataRows(table);
  const nr = bodyRows(table).indexOf(data[data.length - 1]);
  const ch = await writeCells(table, values.map((v) => ({ r: nr, ...v })));
  remember(table, ch);
  const from = dataRows(table).indexOf(tr) + 1;
  notice(`Line ${from} copied to new line ${data.length} · Ctrl+Z to undo the values`);
  const f = rowCells(bodyRows(table)[nr]).map((c) => usableFieldOf(c.td)).find(Boolean);
  if (f) focusField(f);
}

function removeLine(table, r) {
  const tr = bodyRows(table)[r];
  const btn = tr && rowDeleteButton(tr);
  if (!btn || btn.disabled) {
    notice("This line cannot be removed", "warn");
    return;
  }
  btn.click();
}

function openMenuAt(td) {
  const b = td.getBoundingClientRect();
  document.dispatchEvent(new CustomEvent("erp:grid-menu", { detail: { x: b.left + 12, y: b.bottom - 2 } }));
}

function headerTexts(table, x1, x2) {
  const head = table.tHead?.rows[0];
  if (!head) return null;
  return rowCells(head)
    .filter((c) => c.x + c.span - 1 >= x1 && c.x <= x2)
    .map((c) => (c.td.innerText || "").replace(/\s+/g, " ").trim());
}

/**
 * Actions for the table menu (components/shortcuts/GridTools.jsx). They work on
 * the current selection: a block, a line, or the cell you are in.
 */
export const gridActions = {
  /** Put the focus back where it was before the menu opened, keeping the block. */
  restoreFocus(el) {
    if (!el || !el.isConnected) return;
    keepSelection = !!gridCellOf(el);
    el.focus({ preventScroll: true });
  },
  /** Right-click: keep the block when you clicked inside it, else select that cell / line. */
  prepare(td, y) {
    keepSelection = false; // the right-click's own focus has landed by now
    const table = td.closest("table");
    const pos = positionOf(td);
    if (pos.r < 0) return false;
    if (sel && sel.table === table && isBlock()) {
      const { r1, r2, x1, x2 } = rectOf(sel);
      if (pos.r >= r1 && pos.r <= r2 && pos.x >= x1 && pos.x <= x2) return true;
    }
    const i = y == null ? 0 : Math.max(0, stackIndexAtY(td, y));
    const f = usableFieldAt(td, i) || usableFieldOf(td);
    if (f) {
      focusField(f);
      selectSingle(table, pos, fieldIndexOf(td, f));
      return true;
    }
    if (dataRows(table).includes(td.parentElement)) {
      if (!table.hasAttribute("tabindex")) table.setAttribute("tabindex", "-1");
      table.focus({ preventScroll: true });
      selectLine(table, pos.r);
      return true;
    }
    return false;
  },
  state() {
    if (!sel || !sel.table.isConnected) return null;
    const table = sel.table;
    const line = bodyRows(table)[sel.focus.r];
    const add = addRowButtonFor(table);
    const del = line && rowDeleteButton(line);
    return {
      block: isBlock(),
      onLine: !!line && dataRows(table).includes(line),
      canAdd: !!add && !add.disabled,
      canRemove: !!del && !del.disabled,
      editable: tableFields(table).some((f) => !f.disabled && !f.readOnly),
      canUndo: canUndo(),
      canRedo: canRedo(),
    };
  },
  async copy(withHeaders = false) {
    if (!sel) return;
    let text = blockTSV();
    if (withHeaders) {
      const { x1, x2 } = rectOf(sel);
      const h = headerTexts(sel.table, x1, x2);
      if (h) text = h.join("\t") + "\n" + text;
    }
    if (!(await writeClipboard(text))) {
      notice("The browser did not allow copying. Select the cells again and use the table menu (right-click → Copy).", "warn");
      return false;
    }
    lastCopied = withHeaders ? null : text;
    lastCells = withHeaders ? null : copiedCells();
    if (isBlock()) markCopied();
    const st = selectionStats();
    notice(
      `Copied ${st ? `${plural(st.lines, "line")} × ${plural(st.columns, "column")}` : "the cell"}${withHeaders ? " with headings" : ""} · paste here or in Excel`,
    );
    return true;
  },
  async cut() {
    if (!sel) return;
    if (!(await gridActions.copy())) return;
    const table = sel.table;
    const ch = await writeCells(table, blockWrites(""));
    remember(table, ch);
    notice(`Cut ${plural(ch.length, "cell")} · Ctrl+V to paste · Ctrl+Z to undo`);
  },
  async paste() {
    if (!sel) return;
    let text;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      notice("The browser did not allow reading the clipboard — use Ctrl+V", "warn");
      return;
    }
    const table = sel.table;
    const own = sameText(text, lastCopied);
    const data = own && !lastCells ? [[lastCopied]] : own ? lastCells : parseTSV(text);
    if ((own && !lastCells) || !isTable(data)) {
      const writes = isBlock() ? blockWrites(data[0][0]) : [{ ...sel.focus, i: sel.i || undefined, text: data[0][0] }];
      const ch = await writeCells(table, writes);
      remember(table, ch);
      notice(`Pasted into ${plural(ch.length, "cell")} · Ctrl+Z to undo`);
      return;
    }
    await pasteBlock(table, sel.focus, data, own, sel.i);
  },
  fillDown() {
    if (sel) fillDown(sel.table);
  },
  async clear() {
    if (!sel) return;
    const table = sel.table;
    const ch = await writeCells(table, blockWrites(""));
    remember(table, ch);
    notice(`Cleared ${plural(ch.length, "cell")}${ch.length ? " · Ctrl+Z to undo" : ""}`);
  },
  addLine() {
    const add = sel && addRowButtonFor(sel.table);
    if (add && !add.disabled) add.click();
  },
  duplicateLine() {
    if (sel) duplicateLine(sel.table, sel.focus.r);
  },
  removeLine() {
    if (sel) removeLine(sel.table, sel.focus.r);
  },
  selectLine() {
    if (sel) selectLine(sel.table, sel.focus.r);
  },
  selectAll() {
    if (sel) selectAllLines(sel.table);
  },
  undo() {
    historyUndo();
  },
  redo() {
    historyRedo();
  },
};
