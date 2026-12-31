// Every table in the app gets drag-to-resize columns (drag the right edge of a
// header) and click-to-fit ones (click that edge). Tables that already call useColumnResize keep their own setup —
// attachColumnResize() marks a table, so it is never attached twice.
// Opt out with data-col-resize="off" on the table or a parent.

import { attachColumnResize, isStickyCell } from "@/hooks/useColumnResize";

function scan() {
  const tables = [...document.querySelectorAll("table")].filter((table) => {
    if (table.__colResizeCleanup) return false;
    if (table.closest('[data-col-resize="off"], [data-col-resize="true"]')) return false; // handles live in th
    const head = table.tHead?.rows[table.tHead.rows.length - 1];
    return !!head && head.cells.length >= 2;
  });
  if (!tables.length) return;
  // all reading first, for every table, then all changes (see useColumnResize)
  const sticky = new Map();
  for (const table of tables) for (const th of table.tHead.querySelectorAll("th")) sticky.set(th, isStickyCell(th));
  for (const table of tables) attachColumnResize(table, sticky);
}

export function startTableResizeLayer() {
  scan();
  let pending = null;
  const mo = new MutationObserver(() => {
    if (pending) return;
    pending = setTimeout(() => {
      pending = null;
      scan();
    }, 150);
  });
  mo.observe(document.body, { childList: true, subtree: true });
  return () => {
    mo.disconnect();
    clearTimeout(pending);
  };
}
