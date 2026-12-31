// ERP grid — table geometry.
//
// The item tables of the ERP are ordinary <table>s whose cells hold inputs,
// searchable selects and note fields. This file finds rows, visual columns
// (colSpan aware) and the field inside each cell, so the keyboard layer can
// move like Excel without any table being rewritten.

import { FIELD_SELECTOR, isCheckable, isField, isUsable } from "@/lib/formKeyboard";

/** { td, table } when `el` sits in a cell of an editable table, else null. */
export function gridCellOf(el) {
  const td = el?.closest?.("td");
  if (!td) return null;
  const table = td.closest("table");
  if (!table || table.closest('[data-grid="off"]')) return null;
  // the big editor of a note box opens inside its cell: that is a pop-up, not the grid
  const pop = el.closest('[role="dialog"], [role="alertdialog"]');
  if (pop && td.contains(pop)) return null;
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

/**
 * Every field of a cell, top to bottom. Most cells have one; "Item Name + Description" has two.
 * A field is addressed by its number here (i), because a note box is replaced by a text area
 * while it is edited: the element changes, its place does not.
 */
export function fieldsOf(td) {
  if (!td) return [];
  return Array.from(td.querySelectorAll(FIELD_SELECTOR)).filter((el) => {
    if (!isField(el) || el.closest("td") !== td || el.getAttribute("aria-hidden") === "true") return false;
    if (!el.getClientRects().length) return false; // not on the screen (its editor is open, or another layout)
    const pop = el.closest('[role="dialog"], [role="alertdialog"]');
    return !(pop && td.contains(pop));
  });
}

/** Which field of the cell `el` is in (0 for a click beside the fields: see nearestField). */
export function fieldIndexOf(td, el) {
  const i = fieldsOf(td).findIndex((f) => f === el || f.contains(el));
  return i < 0 ? 0 : i;
}

/** Field number i of a cell if the user can type in it, else null (never another field). */
export function usableFieldAt(td, i = 0) {
  const f = fieldsOf(td)[i];
  return f && isUsable(f) ? f : null;
}

const isTick = (f) => isCheckable(f) || f.getAttribute("role") === "checkbox";

/** The values of a cell for copy, clear and duplicate: all its fields; of a cell with tick boxes only the first. */
export function valueFieldsOf(td) {
  const fields = fieldsOf(td);
  return fields.some(isTick) ? fields.slice(0, 1) : fields;
}

/** Several fields one under the other (not side by side, no tick boxes). */
export function isStacked(fields) {
  if (fields.length < 2 || fields.some(isTick)) return false;
  const b = fields.map((f) => f.getBoundingClientRect());
  return b.every((r, k) => r.height > 0 && (k === 0 || r.top >= b[k - 1].bottom - 3));
}

/** Where the parts of a stacked cell meet: [{ top, bottom }] in screen pixels, no gap in between. */
export function stackParts(td, fields) {
  const cell = td.getBoundingClientRect();
  const b = fields.map((f) => f.getBoundingClientRect());
  // text above / below the fields (e.g. "budget left") is not part of a field
  const edge = (from, dir, fallback) => {
    for (let n = from; n && n !== td; n = n.parentElement) {
      for (let s = dir > 0 ? n.nextElementSibling : n.previousElementSibling; s; s = dir > 0 ? s.nextElementSibling : s.previousElementSibling) {
        const r = s.getBoundingClientRect();
        if (r.height > 2 && s.textContent.trim() && !s.closest("button") && (dir > 0 ? r.top >= from.getBoundingClientRect().bottom - 3 : r.bottom <= from.getBoundingClientRect().top + 3)) {
          return dir > 0 ? r.top : r.bottom;
        }
      }
    }
    return fallback;
  };
  return b.map((r, k) => ({
    top: k === 0 ? edge(fields[0], -1, cell.top) : (b[k - 1].bottom + r.top) / 2,
    bottom: k === b.length - 1 ? edge(fields[k], 1, cell.bottom) : (r.bottom + b[k + 1].top) / 2,
  }));
}

/**
 * Number of the field whose part of a stacked cell is at screen height y, or -1: cells with one field,
 * side by side fields or tick boxes have no such parts, nor has text shown above / below the fields.
 */
export function stackIndexAtY(td, y) {
  const fields = fieldsOf(td);
  if (!isStacked(fields)) return -1;
  return stackParts(td, fields).findIndex((p) => y >= p.top && y <= p.bottom);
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
