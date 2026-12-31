"use client";

import { useCallback, useRef } from "react";
import { contentWidth, cutOff, WIDEST_COLUMN } from "@/lib/columnAutoFit";
import { fxQuality } from "@/lib/fxQuality";

const MIN_COL_PX = 40;
const CLICK_PX = 3;         // moved less than this between press and release: a click, not a drag
const FIT_MS = 160;         // the column glides to its new width …
const FIT_GLIDE_ROWS = 150; // … unless the table is long: every step lays out all its rows again

/**
 * Excel-style column resize — drag one handle, only that column changes width.
 * Table total width grows/shrinks with the drag; adjacent columns are untouched.
 *
 * Click (or double-click) the same line without dragging: the column takes the width of its
 * widest content, header included, like Excel's AutoFit (lib/columnAutoFit.js).
 *
 * Handles:
 *  - Single-row headers        (standard case)
 *  - Multi-row grouped headers (rowSpan / colSpan — finds all leaf columns)
 *  - Portal/modal tables       (callback ref fires on actual mount)
 *  - Already-fixed tables      (colgroup created lazily on first drag)
 *  - Sticky columns            (never overrides position:sticky)
 *  - Dynamically added columns (MutationObserver re-attaches handles automatically)
 *  - Columns swapped after a resize (e.g. an edit-only "Action" column replaced by
 *    another column): widths are positional, so the table returns to its natural
 *    layout instead of giving the new column the old one's width
 *  - Tables with a CSS min-width (e.g. min-w-[1000px]): once the user resizes, the
 *    dragged widths are authoritative, so shrinking a column no longer spreads the
 *    freed space across every other column
 *
 * Optional per-column attributes on a <th> (no effect when absent):
 *  - data-col-resize-last="true"  give the LAST column a handle too (normally it has none)
 *  - data-col-min="108"           minimum width in px for that column (default 40)
 */
/**
 * Attach column resizing to one table (no React needed). Returns a cleanup
 * function. Safe to call twice: an earlier attachment on the same table is
 * removed first. Used by the hook below and by the page-wide layer
 * (components/erp-grid/TableResizeLayer) that gives every table resizable
 * columns. A table (or a parent) with data-col-resize="off" is left alone.
 * sticky: Map(th → is it position: sticky), when the caller has read it for several tables at once.
 */
export const isStickyCell = (th) => getComputedStyle(th).position === "sticky";

export function attachColumnResize(table, sticky = null) {
  if (!table) return () => {};
  if (table.__colResizeCleanup) table.__colResizeCleanup();
  const thead = table.querySelector("thead");
  if (!thead) return () => {};

    // ── Leaf-header discovery ─────────────────────────────────────────────────
    /**
     * Walk every <tr> in <thead>, tracking a grid of occupied cells caused by
     * rowSpan / colSpan, and return all <th> cells that span exactly one visual
     * column (colSpan === 1).  Result is sorted by visual column index.
     */
    function getLeafHeaders() {
      const rows     = Array.from(thead.querySelectorAll(":scope > tr"));
      const occupied = {};          // "rowIdx,colIdx" → true
      const result   = [];          // [{ th, colIdx }]

      rows.forEach((row, rowIdx) => {
        let col = 0;
        Array.from(row.querySelectorAll(":scope > th")).forEach((th) => {
          // Advance past cells already occupied by a previous rowSpan
          while (occupied[`${rowIdx},${col}`]) col++;

          const cs = th.colSpan  || 1;
          const rs = th.rowSpan  || 1;

          // Mark every cell this th occupies in future rows
          for (let r = rowIdx + 1; r < rowIdx + rs; r++) {
            for (let c = col; c < col + cs; c++) {
              occupied[`${r},${c}`] = true;
            }
          }

          // A true leaf column has colSpan === 1 (group headers are skipped)
          if (cs === 1) result.push({ th, colIdx: col });

          col += cs;
        });
      });

      result.sort((a, b) => a.colIdx - b.colIdx);
      return result;
    }

    // ── Colgroup state (lazy — created on first drag only) ────────────────────
    let colgroup        = null;
    let createdColgroup = false;

    // ── Sizing state (set on first drag, undone by resetSizing) ───────────────
    let sizedLeaves  = null;   // leaf <th> elements the widths were taken from
    let addedCols    = [];     // <col> elements this hook appended
    let colPrevWidth = new Map(); // pre-existing <col> → its original style.width
    const tablePrev  = {
      width:       table.style.width,
      tableLayout: table.style.tableLayout,
      minWidth:    table.style.minWidth,
    };

    function getColList() {
      return colgroup ? Array.from(colgroup.querySelectorAll("col")) : [];
    }

    /** Create (or update) the colgroup to match the current number of leaf columns. */
    function ensureColgroup() {
      if (!colgroup) {
        colgroup = table.querySelector(":scope > colgroup");
        if (!colgroup) {
          colgroup = document.createElement("colgroup");
          table.insertBefore(colgroup, table.firstChild);
          createdColgroup = true;
        }
      }
      const leafCount = getLeafHeaders().length;
      const cols      = getColList();
      while (cols.length < leafCount) {
        const col = document.createElement("col");
        colgroup.appendChild(col);
        cols.push(col);
        addedCols.push(col);
      }
    }

    /** Snapshot every column's rendered width, then lock table-layout. */
    function initColWidths() {
      // Read every width before changing the first one: each change moves the other columns.
      const leaves     = getLeafHeaders();
      const widths     = leaves.map(({ th }) => th.getBoundingClientRect().width);
      const tableWidth = table.getBoundingClientRect().width;
      ensureColgroup();
      const cols   = getColList();
      leaves.forEach((_, i) => {
        if (!cols[i].style.width) {
          if (!addedCols.includes(cols[i])) colPrevWidth.set(cols[i], cols[i].style.width);
          cols[i].style.width = widths[i] + "px";
        }
      });
      table.style.width       = tableWidth + "px";
      table.style.tableLayout = "fixed";
      // From now on the column widths decide the table width. A CSS min-width
      // would otherwise win when a column shrinks, and fixed layout would hand
      // the difference to every other column.
      table.style.minWidth    = "0px";
      // Note boxes and shortened texts have a widest size so that they do not widen a column by
      // themselves; with the width chosen by the user they fill the column (app/erp-theme.css).
      table.style.setProperty("--erp-cell-text-max", "none");
      table.setAttribute("data-col-sized", "");
      sizedLeaves = leaves.map(({ th }) => th);
    }

    /** Undo everything initColWidths / ensureColgroup did: back to natural layout. */
    function resetSizing() {
      stopGlide(false);
      addedCols.forEach((col) => col.parentNode && col.parentNode.removeChild(col));
      colPrevWidth.forEach((w, col) => { col.style.width = w; });
      if (createdColgroup && colgroup && table.contains(colgroup)) table.removeChild(colgroup);
      addedCols       = [];
      colPrevWidth    = new Map();
      colgroup        = null;
      createdColgroup = false;
      sizedLeaves     = null;
      table.style.width       = tablePrev.width;
      table.style.tableLayout = tablePrev.tableLayout;
      table.style.minWidth    = tablePrev.minWidth;
      table.style.removeProperty("--erp-cell-text-max");
      table.removeAttribute("data-col-sized");
    }

    /** True when the header columns are no longer the ones the widths belong to. */
    function leavesChanged() {
      if (!sizedLeaves) return false;
      const now = getLeafHeaders().map(({ th }) => th);
      return now.length !== sizedLeaves.length || now.some((th, i) => th !== sizedLeaves[i]);
    }

    // ── Fit to content ────────────────────────────────────────────────────────
    let glide      = null;   // { frame, end } while a column moves to its fitted width
    let justFitted = false;

    /** End a running glide: at its final width, or (finish = false) where it is. */
    function stopGlide(finish = true) {
      if (!glide) return;
      cancelAnimationFrame(glide.frame);
      if (finish) glide.end();
      glide = null;
    }

    function fitColumn(th, colIdx, col) {
      const min  = Math.max(MIN_COL_PX, Number(th.dataset.colMin) || 0);
      let   to   = Math.max(min, Math.min(contentWidth(table, colIdx), WIDEST_COLUMN));
      const from = th.getBoundingClientRect().width;
      const rest = table.getBoundingClientRect().width - from;
      const set  = (w) => {
        col.style.width   = w + "px";
        table.style.width = (rest + w) + "px";
      };
      justFitted = true;

      // Look at the real cells too: a text that only gets a part of its cell needs more. Nothing of this is drawn.
      set(to);
      for (let tries = 0, cut = cutOff(table, colIdx); cut > 0 && tries < 8 && to < WIDEST_COLUMN; tries++) {
        const wider = Math.min(to + cut + 1, WIDEST_COLUMN);
        set(wider);
        const left = cutOff(table, colIdx);
        if (left >= cut) { set(to); break; } // more room does not help this one
        to  = wider;
        cut = left;
      }

      if (Math.abs(to - from) < 1 || table.rows.length > FIT_GLIDE_ROWS || fxQuality() === "lite") { set(to); return; }

      set(from);
      const began = performance.now();
      const step  = (now) => {
        const t = Math.min(1, Math.max(0, now - began) / FIT_MS);
        if (t === 1) { stopGlide(); return; }
        set(from + (to - from) * (1 - (1 - t) ** 3));
        glide.frame = requestAnimationFrame(step);
      };
      glide = { end: () => set(to), frame: requestAnimationFrame(step) };
    }

    // The second click of a double-click: the line has moved away by then, so it would sort the
    // column or open its filter.
    function dropSecondClick(e) {
      if (e.type === "mousedown" && e.detail < 2) justFitted = false;
      if (!justFitted || e.detail < 2 || dragging || e.target.closest("[data-col-resize]")) return;
      e.preventDefault();
      e.stopPropagation();
    }
    const CLICKS = ["mousedown", "mouseup", "click", "dblclick"];
    CLICKS.forEach((type) => thead.addEventListener(type, dropSecondClick, true));

    // ── Drag state ────────────────────────────────────────────────────────────
    let dragging        = false;
    let startX          = 0;
    let startColWidth   = 0;
    let startTableWidth = 0;
    let activeCol       = null;
    let activeMin       = MIN_COL_PX;
    let indicator       = null;
    let onClick         = null;   // what to do if the mouse is released without a drag

    function onMouseMove(e) {
      if (!dragging || !activeCol) return;
      if (e.buttons === 0) { endDrag(); return; }
      const delta       = e.clientX - startX;
      if (onClick && Math.abs(delta) < CLICK_PX) return;
      onClick = null;
      const newWidth    = Math.max(activeMin, startColWidth + delta);
      const actualDelta = newWidth - startColWidth;
      activeCol.style.width = newWidth + "px";
      table.style.width     = (startTableWidth + actualDelta) + "px";
      if (indicator) indicator.style.left = e.clientX + "px";
    }

    function onMouseUp() {
      const click = onClick;
      endDrag();
      click?.();
    }

    function endDrag() {
      dragging  = false;
      activeCol = null;
      onClick   = null;
      document.body.style.userSelect = "";
      if (indicator?.parentNode) indicator.parentNode.removeChild(indicator);
      indicator = null;
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup",   onMouseUp);
    }

    // ── Handle injection ──────────────────────────────────────────────────────
    const handleCleanups = [];

    function attachHandle(th, colIdx, isSticky) {
      const prevPos     = th.style.position;
      if (!isSticky) th.style.position = "relative";

      const handle = document.createElement("div");
      handle.setAttribute("data-col-resize", "true");
      handle.style.cssText = [
        "position:absolute", "right:-2px", "top:0", "bottom:0",
        "width:5px", "cursor:col-resize", "z-index:10",
        "user-select:none", "background:transparent", "transition:background 0.15s",
      ].join(";");

      function onEnter() { handle.style.background = "rgba(59,130,246,0.35)"; }
      function onLeave() { if (!dragging) handle.style.background = "transparent"; }

      function onHandleClick(e) { e.stopPropagation(); } // not a click on the heading (sorting)

      function onMouseDown(e) {
        if (e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation();
        stopGlide();

        if (table.style.tableLayout !== "fixed") initColWidths();
        ensureColgroup();

        const col = getColList()[colIdx];
        if (!col) return;

        dragging        = true;
        document.body.style.userSelect = "none";
        startX          = e.clientX;
        startColWidth   = th.getBoundingClientRect().width;
        startTableWidth = table.getBoundingClientRect().width;
        activeCol       = col;
        activeMin       = Math.max(MIN_COL_PX, Number(th.dataset.colMin) || 0);

        onClick         = () => fitColumn(th, colIdx, col);

        if (!col.style.width) col.style.width = startColWidth + "px";

        indicator = document.createElement("div");
        indicator.style.cssText = [
          "position:fixed", "top:0", "bottom:0", "width:2px",
          "background:#3b82f6", "opacity:0.75", "z-index:99999",
          "pointer-events:none", `left:${e.clientX}px`,
        ].join(";");
        document.body.appendChild(indicator);

        document.addEventListener("mousemove", onMouseMove);
        document.addEventListener("mouseup",   onMouseUp);
      }

      handle.addEventListener("mouseenter", onEnter);
      handle.addEventListener("mouseleave", onLeave);
      handle.addEventListener("mousedown",  onMouseDown);
      handle.addEventListener("click",      onHandleClick);
      th.appendChild(handle);

      return () => {
        handle.removeEventListener("mouseenter", onEnter);
        handle.removeEventListener("mouseleave", onLeave);
        handle.removeEventListener("mousedown",  onMouseDown);
        handle.removeEventListener("click",      onHandleClick);
        if (th.contains(handle)) th.removeChild(handle);
        if (!isSticky) th.style.position = prevPos;
      };
    }

    /** Tear down all handles and re-create them for the current set of leaf <th>s. */
    function setupHandles() {
      handleCleanups.forEach(fn => fn());
      handleCleanups.length = 0;

      // Widths are stored per column position; if columns were added, removed or
      // swapped since the user resized, start again from the natural layout.
      if (leavesChanged()) resetSizing();

      // Read every heading before changing the first one. Reading and changing in turn made the browser style the
      // whole page again for each column: over a second on long pages with several tables.
      const leaves = getLeafHeaders().map((leaf) => ({ ...leaf, isSticky: sticky?.get(leaf.th) ?? isStickyCell(leaf.th) }));
      sticky = null; // read ahead for the first time only
      leaves.forEach(({ th, colIdx, isSticky }, i) => {
        // every column, the last one too (the table grows / shrinks with it);
        // a table can still opt out for its last column: data-col-resize-last="false"
        if (i === leaves.length - 1 && th.dataset.colResizeLast === "false") return;
        handleCleanups.push(attachHandle(th, colIdx, isSticky));
      });
    }

    setupHandles();

    // Re-run whenever any header row changes (covers dynamic column add/remove)
    const mo = new MutationObserver(setupHandles);
    Array.from(thead.querySelectorAll(":scope > tr")).forEach((row) => {
      mo.observe(row, { childList: true });
    });

    const cleanup = () => {
      mo.disconnect();
      handleCleanups.forEach(fn => fn());
      CLICKS.forEach((type) => thead.removeEventListener(type, dropSecondClick, true));
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup",   onMouseUp);
      document.body.style.userSelect = "";
      if (indicator?.parentNode) indicator.parentNode.removeChild(indicator);
      resetSizing();
      if (table.__colResizeCleanup === cleanup) delete table.__colResizeCleanup;
    };
    table.__colResizeCleanup = cleanup;
    return cleanup;
}

export function useColumnResize() {
  const cleanupRef = useRef(null);

  const tableRef = useCallback((table) => {
    if (cleanupRef.current) { cleanupRef.current(); cleanupRef.current = null; }
    if (!table) return;
    cleanupRef.current = attachColumnResize(table);
  }, []);

  return { tableRef };
}
