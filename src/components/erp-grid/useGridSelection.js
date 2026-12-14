"use client";

import { useCallback, useRef, useState } from "react";

/**
 * Excel-like selection engine for the ERP Grid.
 * Supports: single cell click, Shift+click range, mouse drag range, row/column select.
 */
export function useGridSelection({ rowCount, getColCount }) {
  const [selection, setSelection] = useState(null);
  const anchor = useRef(null);
  const dragging = useRef(false);

  // Normalize selection to always have min <= max
  const normalize = (sel) => {
    if (!sel) return null;
    return {
      startRow: Math.min(sel.startRow, sel.endRow),
      startCol: Math.min(sel.startCol, sel.endCol),
      endRow: Math.max(sel.startRow, sel.endRow),
      endCol: Math.max(sel.startCol, sel.endCol),
    };
  };

  const selectCell = useCallback((row, col) => {
    anchor.current = { row, col };
    setSelection({ startRow: row, startCol: col, endRow: row, endCol: col });
  }, []);

  const extendTo = useCallback(
    (row, col) => {
      if (!anchor.current) return;
      setSelection({
        startRow: anchor.current.row,
        startCol: anchor.current.col,
        endRow: row,
        endCol: col,
      });
    },
    []
  );

  const handleCellMouseDown = useCallback(
    (row, col, e) => {
      if (e.shiftKey && anchor.current) {
        extendTo(row, col);
      } else {
        selectCell(row, col);
        dragging.current = true;
      }
    },
    [selectCell, extendTo]
  );

  const handleCellMouseEnter = useCallback(
    (row, col) => {
      if (dragging.current) {
        extendTo(row, col);
      }
    },
    [extendTo]
  );

  const handleMouseUp = useCallback(() => {
    dragging.current = false;
  }, []);

  const selectRow = useCallback(
    (row) => {
      const colCount = getColCount(row) || 1;
      anchor.current = { row, col: 0 };
      setSelection({
        startRow: row,
        startCol: 0,
        endRow: row,
        endCol: colCount - 1,
      });
    },
    [getColCount]
  );

  const selectAll = useCallback(() => {
    if (rowCount <= 0) return;
    const colCount = getColCount(0) || 1;
    anchor.current = { row: 0, col: 0 };
    setSelection({
      startRow: 0,
      startCol: 0,
      endRow: rowCount - 1,
      endCol: colCount - 1,
    });
  }, [rowCount, getColCount]);

  const clearSelection = useCallback(() => {
    setSelection(null);
    anchor.current = null;
  }, []);

  const isCellSelected = useCallback(
    (row, col) => {
      const norm = normalize(selection);
      if (!norm) return false;
      return (
        row >= norm.startRow &&
        row <= norm.endRow &&
        col >= norm.startCol &&
        col <= norm.endCol
      );
    },
    [selection]
  );

  const getSelectedRange = useCallback(() => normalize(selection), [selection]);

  return {
    selection: normalize(selection),
    selectCell,
    extendTo,
    selectRow,
    selectAll,
    clearSelection,
    isCellSelected,
    getSelectedRange,
    handleCellMouseDown,
    handleCellMouseEnter,
    handleMouseUp,
  };
}
