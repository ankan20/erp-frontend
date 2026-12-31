// How wide a table column has to be to show everything in it on one line (Excel's AutoFit).
// Used by hooks/useColumnResize when the line at a header's right edge is clicked.
//
// The column's cells are copied into a hidden one-column table next to the real one, so the page's own styles
// (font, padding, icons, badges) count, and the browser says how wide that table wants to be. The copy is gone again
// before anything is drawn.

// These have a size of their own; every other field is as wide as the text in it.
const OWN_SIZE = new Set(["checkbox", "radio", "range", "color", "file", "image", "button", "submit", "reset",
  "date", "month", "week", "time", "datetime-local"]);
const FIELDS = "input, select, textarea";
const COPIED = ["font-family", "font-size", "font-weight", "font-style", "font-variant-numeric", "letter-spacing",
  "text-transform", "position", "min-width", "max-width", "margin-left", "margin-right", "padding-left", "padding-right",
  "border-left-width", "border-right-width"];

/** The cells of one column, header and total rows included; cells over several columns are left out. */
function columnCells(table, colIdx) {
  const cells = [];
  for (const section of [table.tHead, ...table.tBodies, table.tFoot]) {
    if (!section) continue;
    let covered = []; // per column: how many more rows a cell from above (rowSpan) reaches into
    for (const row of section.rows) {
      const next = covered.map((n) => Math.max(0, n - 1));
      let col = 0;
      for (const cell of row.cells) {
        while (covered[col] > 0) col++;
        if (col === colIdx && cell.colSpan === 1) cells.push(cell);
        const below = cell.rowSpan === 0 ? Infinity : cell.rowSpan - 1; // rowspan="0": to the end of the section
        for (let i = 0; i < cell.colSpan; i++) next[col + i] = below;
        col += cell.colSpan;
      }
      covered = next;
    }
  }
  return cells;
}

/** A plain text in place of a field, as wide as what the field shows. */
function fieldAsText(field) {
  const style = getComputedStyle(field);
  if (style.display === "none") return null;
  const span = document.createElement("span");
  const isSelect = field.tagName === "SELECT";
  span.textContent = isSelect ? field.selectedOptions[0]?.text ?? "" : field.value || field.placeholder || "";
  for (const name of COPIED) span.style.setProperty(name, style.getPropertyValue(name));
  span.style.borderStyle = "solid";
  span.style.boxSizing = style.boxSizing;
  span.style.display = "inline-block";
  span.style.setProperty("white-space", "pre", "important");
  // the arrow of a drop-down, the up / down buttons of a number
  const buttons = (isSelect && style.appearance !== "none") || (field.type === "number" && style.appearance !== "textfield");
  if (buttons) span.style.borderRightWidth = `${(parseFloat(style.borderRightWidth) || 0) + 20}px`;
  return span;
}

function copyCell(cell) {
  const copy = cell.cloneNode(true);
  const fields = cell.querySelectorAll(FIELDS);
  copy.querySelectorAll(FIELDS).forEach((field, i) => {
    field.removeAttribute("name"); // a copied radio button would take the choice away from the real one
    if (field.type === "hidden" || OWN_SIZE.has(field.type)) return;
    const text = fieldAsText(fields[i]);
    if (text) field.replaceWith(text);
  });
  copy.rowSpan = 1;
  for (const [name, value] of [["width", "auto"], ["min-width", "0"], ["max-width", "none"]]) {
    copy.style.setProperty(name, value, "important");
  }
  return copy;
}

/** Width in px of the column's widest content, or 0 when it has no cells. */
export function contentWidth(table, colIdx) {
  const cells = columnCells(table, colIdx);
  if (!cells.length) return 0;

  const copy = table.cloneNode(false);
  copy.removeAttribute("id");
  copy.classList.add("erp-col-measure"); // no line breaks (app/erp-theme.css)
  for (const [name, value] of [["width", "max-content"], ["min-width", "0"], ["max-width", "none"], ["table-layout", "auto"]]) {
    copy.style.setProperty(name, value, "important");
  }
  copy.style.setProperty("--erp-cell-text-max", "none");

  const sections = new Map();
  for (const cell of cells) {
    const row = cell.parentElement;
    const section = row.parentElement;
    if (!sections.has(section)) sections.set(section, copy.appendChild(section.cloneNode(false)));
    const rowCopy = row.cloneNode(false);
    rowCopy.appendChild(copyCell(cell));
    sections.get(section).appendChild(rowCopy);
  }

  const box = document.createElement("div");
  box.setAttribute("aria-hidden", "true");
  box.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;visibility:hidden";
  box.appendChild(copy);
  table.parentNode.appendChild(box);
  const width = copy.rows[0].cells[0].getBoundingClientRect().width;
  box.remove();
  return Math.ceil(width) + 1; // part of a pixel too little would already show "…"
}

/** The most one column may take, as in Excel (255 characters): beyond this it is a text to open, not to read in a row. */
export const WIDEST_COLUMN = 1800;

/** By how many px the text in the column is still cut off at its present width (0: everything shows). */
export function cutOff(table, colIdx) {
  let most = 0;
  for (const cell of columnCells(table, colIdx)) {
    for (const el of [cell, ...cell.querySelectorAll("*")]) {
      const over = el.scrollWidth - el.clientWidth;
      if (over <= most || el.clientWidth < 8) continue; // under 8px: text for screen readers only
      if (getComputedStyle(el).overflowX !== "visible") most = over;
    }
  }
  return most;
}
