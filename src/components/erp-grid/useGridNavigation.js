"use client";

import { useCallback, useRef } from "react";

export function useGridNavigation({
  rowCount,
  getColCount,
  isCellEditable,
  onCellFocus,
  onStartEdit,
  onCommitEdit,
  onCancelEdit,
  onAddRow,
  autoAddRow = true,
}) {
  const activeCell = useRef({ row: 0, col: 0 });
  const editing = useRef(false);
  const justCommitted = useRef(false);
  const tableRef = useRef(null);

  const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

  const findFirstEditableCol = useCallback(
    (row) => {
      const colCount = getColCount(row) || 1;
      for (let c = 0; c < colCount; c++) {
        if (isCellEditable?.(row, c)) return c;
      }
      return 0;
    },
    [getColCount, isCellEditable]
  );

  const focusCell = useCallback(
    (row, col) => {
      if (tableRef.current) {
        const cell = tableRef.current.querySelector(
          `[data-grid-row="${row}"][data-grid-col="${col}"]`
        );
        if (cell) {
          activeCell.current = { row, col };
          onCellFocus?.(row, col);
          const focusable = cell.querySelector(
            "input, textarea, select, button, [tabindex]"
          );
          if (focusable && !focusable.disabled) {
            focusable.focus();
          } else {
            cell.focus();
          }
          return;
        }
      }
      const r = clamp(row, 0, Math.max(0, rowCount - 1));
      const c = clamp(col, 0, Math.max(0, (getColCount(r) || 1) - 1));
      activeCell.current = { row: r, col: c };
      onCellFocus?.(r, c);
      if (tableRef.current) {
        const cell = tableRef.current.querySelector(
          `[data-grid-row="${r}"][data-grid-col="${c}"]`
        );
        if (cell) {
          const focusable = cell.querySelector(
            "input, textarea, select, button, [tabindex]"
          );
          if (focusable && !focusable.disabled) {
            focusable.focus();
          } else {
            cell.focus();
          }
        }
      }
    },
    [rowCount, getColCount, onCellFocus]
  );

  const moveTo = useCallback(
    (row, col) => {
      if (editing.current) return;
      focusCell(row, col);
    },
    [focusCell]
  );

  const handleTabNavigation = useCallback(
    (row, col, shiftKey) => {
      const colCount = getColCount(row) || 1;
      const nextCol = shiftKey ? col - 1 : col + 1;

      const deferFocus = (r, c) => requestAnimationFrame(() => focusCell(r, c));

      if (nextCol >= 0 && nextCol < colCount) {
        deferFocus(row, nextCol);
      } else if (!shiftKey && row < rowCount - 1) {
        deferFocus(row + 1, 0);
      } else if (!shiftKey && row === rowCount - 1 && autoAddRow && onAddRow) {
        onAddRow();
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const newRow = rowCount;
            const firstEditable = findFirstEditableCol(newRow);
            focusCell(newRow, firstEditable);
          });
        });
      } else if (shiftKey && row > 0) {
        deferFocus(row - 1, colCount - 1);
      }
    },
    [rowCount, getColCount, focusCell, autoAddRow, onAddRow, findFirstEditableCol]
  );

  const handleKeyDown = useCallback(
    (e) => {
      const { row, col } = activeCell.current;
      const colCount = getColCount(row) || 1;

      // Alt+I: Add row
      if (e.altKey && (e.key === "i" || e.key === "I")) {
        e.preventDefault();
        onAddRow?.();
        return;
      }

      // Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y: handled by undo hook
      if ((e.ctrlKey || e.metaKey) && e.key === "z") return;
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === "Z") return;
      if ((e.ctrlKey || e.metaKey) && e.key === "y") return;

      // Ctrl+C/X/V: handled by clipboard hook
      if ((e.ctrlKey || e.metaKey) && ["c", "x", "v"].includes(e.key.toLowerCase())) return;

      if (editing.current) {
        switch (e.key) {
          case "Tab": {
            e.preventDefault();
            editing.current = false;
            onCommitEdit?.(row, col);
            handleTabNavigation(row, col, e.shiftKey);
            return;
          }
          case "Enter": {
            if (e.ctrlKey || e.metaKey) return;
            e.preventDefault();
            editing.current = false;
            onCommitEdit?.(row, col);
            requestAnimationFrame(() => {
              if (row < rowCount - 1) {
                focusCell(row + 1, col);
              } else if (autoAddRow && onAddRow) {
                onAddRow();
                requestAnimationFrame(() => {
                  requestAnimationFrame(() => focusCell(rowCount, col));
                });
              } else {
                focusCell(row, col);
              }
            });
            return;
          }
          case "Escape":
            e.preventDefault();
            editing.current = false;
            onCancelEdit?.(row, col);
            requestAnimationFrame(() => focusCell(row, col));
            return;
          default:
            return;
        }
      }

      // Navigation mode
      switch (e.key) {
        case "ArrowUp":
          e.preventDefault();
          moveTo(row - 1, col);
          return;
        case "ArrowDown":
          e.preventDefault();
          moveTo(row + 1, col);
          return;
        case "ArrowLeft":
          e.preventDefault();
          if (col > 0) moveTo(row, col - 1);
          else if (row > 0) moveTo(row - 1, colCount - 1);
          return;
        case "ArrowRight":
          e.preventDefault();
          if (col < colCount - 1) moveTo(row, col + 1);
          else if (row < rowCount - 1) moveTo(row + 1, 0);
          return;
        case "Tab": {
          e.preventDefault();
          handleTabNavigation(row, col, e.shiftKey);
          return;
        }
        case "Enter":
          e.preventDefault();
          if (justCommitted.current) {
            requestAnimationFrame(() => {
              if (row < rowCount - 1) {
                focusCell(row + 1, col);
              } else if (autoAddRow && onAddRow) {
                onAddRow();
                requestAnimationFrame(() => {
                  requestAnimationFrame(() => focusCell(rowCount, col));
                });
              } else {
                focusCell(row, col);
              }
            });
            return;
          }
          if (isCellEditable?.(row, col)) {
            editing.current = true;
            onStartEdit?.(row, col);
          }
          return;
        case "F2":
          e.preventDefault();
          if (isCellEditable?.(row, col)) {
            editing.current = true;
            onStartEdit?.(row, col);
          }
          return;
        case "Home":
          e.preventDefault();
          if (e.ctrlKey || e.metaKey) {
            focusCell(0, 0);
          } else {
            focusCell(row, 0);
          }
          return;
        case "End":
          e.preventDefault();
          if (e.ctrlKey || e.metaKey) {
            focusCell(rowCount - 1, colCount - 1);
          } else {
            focusCell(row, colCount - 1);
          }
          return;
        case "Delete":
        case "Backspace":
          e.preventDefault();
          if (isCellEditable?.(row, col)) {
            editing.current = true;
            onStartEdit?.(row, col, "");
          }
          return;
        default:
          if (
            e.key.length === 1 &&
            !e.ctrlKey &&
            !e.metaKey &&
            !e.altKey &&
            isCellEditable?.(row, col)
          ) {
            e.preventDefault();
            editing.current = true;
            onStartEdit?.(row, col, e.key);
          }
      }
    },
    [
      rowCount,
      getColCount,
      isCellEditable,
      focusCell,
      moveTo,
      handleTabNavigation,
      onStartEdit,
      onCommitEdit,
      onCancelEdit,
      onAddRow,
      autoAddRow,
    ]
  );

  const setEditing = useCallback((val) => {
    editing.current = val;
  }, []);

  const setJustCommitted = useCallback((val) => {
    justCommitted.current = val;
  }, []);

  const getActiveCell = useCallback(() => activeCell.current, []);

  return {
    tableRef,
    activeCell: getActiveCell,
    focusCell,
    setEditing,
    setJustCommitted,
    handleKeyDown,
  };
}
