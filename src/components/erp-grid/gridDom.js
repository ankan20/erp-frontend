// ERP grid — table geometry.
//
// The item tables of the ERP are ordinary <table>s whose cells hold inputs,
// searchable selects and note fields. This file finds rows, visual columns
// (colSpan aware) and the field inside each cell, so the keyboard layer can
// move like Excel without any table being rewritten.

import { FIELD_SELECTOR, isField, isUsable } from "@/lib/formKeyboard";

/** { td, table } when `el` sits in a cell of an editable table, else null. */
export function gridCellOf(el) {
  const td = el?.closest?.("td");
  if (!td) return null;
  const table = td.closest("table");
  if (!table || table.closest('[data-grid="off"]')) return null;
  // header / footer cells are not part of the grid
  if (td.parentElement?.parentElement?.tagName === "TFOOT") return null;
  return { td, table };
}

/** Body rows of a table (not the header, not nested tables). */
export function bodyRows(table) {
  const out = [];
  for (const tb of table.tBodies) for (const tr of tb.rows) out.push(tr);
  return out;
}

/** Cells of a row with their visual column start. */
export function rowCells(tr) {
  let x = 0;
  return Array.from(tr.cells).map((td) => {
    const c = { td, x, span: td.colSpan || 1 };
    x += c.span;
    return c;
  });
}

export function cellAt(tr, x) {
  return rowCells(tr).find((c) => x >= c.x && x < c.x + c.span)?.td || null;
}

/** Position of a cell: r = index among body rows, x = visual column. */
export function positionOf(td) {
  const tr = td.parentElement;
  const table = td.closest("table");
  const r = bodyRows(table).indexOf(tr);
  const x = rowCells(tr).find((c) => c.td === td)?.x ?? 0;
  return { r, x };
}

/** First field of a cell (whatever its state). */
export function fieldOf(td) {
  if (!td) return null;
  for (const el of td.querySelectorAll(FIELD_SELECTOR)) {
    if (isField(el) && el.closest("td") === td) return el;
  }
  return null;
}

/** Field of a cell the user can type in right now, else null. */
export function usableFieldOf(td) {
  if (!td) return null;
  for (const el of td.querySelectorAll(FIELD_SELECTOR)) {
    if (el.closest("td") === td && isField(el) && isUsable(el)) return el;
  }
  return null;
}

/** All usable fields of the table in reading order (row by row). */
export function tableFields(table) {
  return Array.from(table.querySelectorAll(FIELD_SELECTOR)).filter(
    (el) => el.closest("table") === table && el.closest("td") && isField(el) && isUsable(el),
  );
}

/** Body rows that have at least one field (line items, not total / blank rows). */
export function dataRows(table) {
  return bodyRows(table).filter((tr) => Array.from(tr.cells).some((td) => fieldOf(td)));
}

/** Delete button of a row (trash icon or data-shortcut="delete-row"). */
export function rowDeleteButton(tr) {
  return (
    tr.querySelector('[data-shortcut="delete-row"]') ||
    Array.from(tr.querySelectorAll("button")).find((b) => b.querySelector('svg[class*="lucide-trash"]')) ||
    null
  );
}

/** The Add Row button that belongs to this table (closest one around it). */
export function addRowButtonFor(table) {
  const stop = table.closest('[role="dialog"], [role="alertdialog"]') || document.body;
  let node = table.parentElement;
  while (node && node !== stop.parentElement) {
    const btns = Array.from(node.querySelectorAll('[data-shortcut="add-row"]')).filter((b) => b.getClientRects().length);
    if (btns.length) {
      // when a section holds several tables, take the button right after this table
      const after = btns.find((b) => table.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
      return after || btns[0];
    }
    if (node === stop) break;
    node = node.parentElement;
  }
  return null;
}
