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

import {
  FIELD_SELECTOR,
  isField,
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
  fieldOf,
  gridCellOf,
  positionOf,
  rowCells,
  rowDeleteButton,
  tableFields,
  usableFieldOf,
} from "./gridDom";
import { recordChanges } from "@/lib/formHistory";

const SEL_CLASS = "erp-cell-sel";

// ── selection (a block of cells) ────────────────────────────────────────────

let sel = null; // { table, anchor: {r,x}, focus: {r,x} }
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
  if (!sel || !isBlock() || !sel.table.isConnected) return;
  painted = markBlock(sel.table, rectOf(sel), SEL_CLASS, "erp-sel-");
}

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
function setMultiCell(td) {
  if (multiTd === td) return;
  multiTd?.classList.remove("erp-cell-multi");
  multiTd = td;
  td?.classList.add("erp-cell-multi");
}

export function clearGridSelection() {
  sel = null;
  paint();
}

function selectSingle(table, pos) {
  sel = { table, anchor: pos, focus: pos };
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

// ── writing many cells (one undo step) ────────────────────────────────────

async function writeCells(table, writes) {
  // writes: [{ r, x, text }]
  const changes = [];
  let lastRow = -1;
  for (const w of writes) {
    if (w.r !== lastRow) {
      if (lastRow >= 0) await nextFrame(); // let the line recalculate before the next one
      lastRow = w.r;
    }
    const tr = bodyRows(table)[w.r];
    const field = usableFieldOf(tr && cellAt(tr, w.x));
    if (!field) continue;
    const before = readFieldText(field);
    if (before === w.text) continue;
    if (setFieldValue(field, w.text, { restore: w.text === "" })) changes.push({ el: field, before, after: w.text });
  }
  return changes;
}

const remember = (_table, changes) => recordChanges(changes);

// ── moving ──────────────────────────────────────────────────────────────────

// nearest line above / below that has a usable field in column x
function vertical(table, from, dir, toEdge) {
  const rows = bodyRows(table);
  let found = null;
  for (let r = from.r + dir; r >= 0 && r < rows.length; r += dir) {
    const f = usableFieldOf(cellAt(rows[r], from.x));
    if (f) {
      found = { r, f };
      if (!toEdge) break;
    }
  }
  return found;
}

const rowHasData = (tr) =>
  Array.from(tr.cells).some((td) => {
    const f = fieldOf(td);
    return f && readFieldText(f).trim() !== "";
  });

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

  if (!sel || sel.table !== table) selectSingle(table, pos);

  // block operations (copy is a separate event)
  if (handleBlockKeys(e, table)) return true;

  switch (e.key) {
    case "ArrowUp":
    case "ArrowDown": {
      if (e.altKey || native || handlesKeyItself(field, e.key, td)) return false;
      const dir = e.key === "ArrowDown" ? 1 : -1;
      const hit = vertical(table, sel.focus, dir, ctrl);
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
function handleBlockKeys(e, table) {
  const ctrl = e.ctrlKey || e.metaKey;

  if (ctrl && !e.altKey && !e.shiftKey && e.code === "KeyD") {
    e.preventDefault();
    fillDown(table);
    return true;
  }
  if ((e.key === "Delete" || e.key === "Backspace") && !ctrl && !e.altKey && isBlock()) {
    e.preventDefault();
    const writes = [];
    blockCells().forEach((row) =>
      row.forEach((td) => {
        if (usableFieldOf(td)) writes.push({ ...positionOf(td), text: "" });
      }),
    );
    writeCells(table, writes).then((ch) => remember(table, ch));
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
    selectSingle(s.table, s.focus);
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
      const text = readCellText(c.td);
      for (let r = r1 + 1; r <= r2; r++) if (rows[r]) writes.push({ r, x: c.x, text });
    }
  } else {
    // single cell: take the value of the line above (Excel Ctrl+D)
    const { r, x } = sel.focus;
    const above = vertical(table, { r, x }, -1, false);
    if (!above) return;
    writes.push({ r, x, text: readFieldText(above.f) });
  }
  remember(table, await writeCells(table, writes));
}

// ── mouse: Shift+click, drag, Sl No click ─────────────────────────────────

let dragFrom = null;

export function handleGridMouseDown(e) {
  if (e.button !== 0) return;
  const grid = gridCellOf(e.target);
  if (!grid) {
    dragFrom = null;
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

  dragFrom = { table, pos };
  selectSingle(table, pos);
}

export function handleGridMouseOver(e) {
  if (!dragFrom || !(e.buttons & 1)) return;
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
  const grid = gridCellOf(e.target);
  if (!grid) {
    setActiveCell(null);
    setMultiCell(null);
    if (sel && e.target !== sel.table) clearGridSelection();
    return;
  }
  // one focus mark only: a cell with one field is marked as a whole; in a cell
  // holding several fields (Item Name + Description…) only the field you are in
  // is marked (.erp-focus, removed again on focusout by FormKeyboard)
  const fieldsHere = Array.from(grid.td.querySelectorAll(FIELD_SELECTOR)).filter(
    (f) => f.closest("td") === grid.td && isField(f),
  );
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
  selectSingle(grid.table, positionOf(grid.td));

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

const inSelectedTable = () => sel && sel.table.isConnected && (sel.table === document.activeElement || sel.table.contains(document.activeElement));

function blockTSV() {
  return blockCells()
    .map((row) => row.map((td) => readCellText(td).replace(/[\t\r\n]+/g, " ")).join("\t"))
    .join("\n");
}

export function handleGridCopy(e) {
  if (!isBlock() || !inSelectedTable()) return;
  const text = blockTSV();
  e.preventDefault();
  e.clipboardData.setData("text/plain", text);
  lastCopied = text;
  markCopied();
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
  const writes = [];
  blockCells().forEach((row) =>
    row.forEach((td) => {
      if (usableFieldOf(td)) writes.push({ ...positionOf(td), text: "" });
    }),
  );
  writeCells(table, writes).then((ch) => remember(table, ch));
}

const parseTSV = (text) => {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop(); // Excel adds a final newline
  return lines.map((l) => l.split("\t"));
};

export function handleGridPaste(e) {
  const grid = gridCellOf(e.target);
  if (!grid) return;
  const text = e.clipboardData?.getData("text/plain") ?? "";
  const data = parseTSV(text);
  const multi = data.length > 1 || data[0].length > 1;

  // one value into a block of cells: fill every cell of the block
  if (!multi && isBlock() && sel.table === grid.table) {
    e.preventDefault();
    const writes = [];
    blockCells().forEach((row) =>
      row.forEach((td) => {
        if (usableFieldOf(td)) writes.push({ ...positionOf(td), text: data[0][0] });
      }),
    );
    writeCells(grid.table, writes).then((ch) => remember(grid.table, ch));
    return;
  }
  if (!multi) return; // single value: the field pastes it itself (its own rules apply)
  e.preventDefault();
  pasteBlock(grid.table, positionOf(grid.td), data, text === lastCopied);
}

async function pasteBlock(table, start, data, sameLayout) {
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
  for (let i = 0; i < data.length; i++) {
    // need another line? press Add Row and wait for it
    let r = startRow + i;
    const firstData = dataList()[0] ? rowsList().indexOf(dataList()[0]) : 0;
    const lastData = rowsList().indexOf(dataList()[dataList().length - 1]);
    if (r > lastData) {
      const add = addRowButtonFor(table);
      if (!add || add.disabled) break;
      const before = dataList().length;
      add.click();
      const ok = await waitFor(() => dataList().length > before);
      if (!ok) break;
      r = rowsList().indexOf(dataList()[dataList().length - 1]);
    }
    if (r < firstData) continue;
    const writes = data[i].slice(0, cols.length).map((text, j) => ({ r, x: cols[j], text: text.trim() }));
    changes.push(...(await writeCells(table, writes)));
    await nextFrame();
  }
  remember(table, changes);
  const s = { r: startRow, x: startX };
  sel = { table, anchor: s, focus: { r: startRow + data.length - 1, x: cols[Math.min(data[0].length, cols.length) - 1] ?? startX } };
  paint();
}

