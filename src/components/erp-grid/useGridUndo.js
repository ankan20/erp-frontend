"use client";

import { useCallback, useRef } from "react";

/**
 * Undo/Redo engine for ERP Grid.
 * Snapshots the entire items array before each mutating operation.
 *
 * @param {Object} opts
 * @param {Function} opts.getItems - () => current items array (from react-hook-form watch)
 * @param {Function} opts.setItems - (items) => void (setValue("items", ...))
 */
export function useGridUndo({ getItems, setItems }) {
  const undoStack = useRef([]);
  const redoStack = useRef([]);
  const MAX_STACK = 50;

  const pushUndo = useCallback(() => {
    const snapshot = JSON.parse(JSON.stringify(getItems() || []));
    undoStack.current.push(snapshot);
    if (undoStack.current.length > MAX_STACK) {
      undoStack.current.shift();
    }
    redoStack.current = [];
  }, [getItems]);

  const undo = useCallback(() => {
    if (undoStack.current.length === 0) return;
    const current = JSON.parse(JSON.stringify(getItems() || []));
    redoStack.current.push(current);
    const prev = undoStack.current.pop();
    setItems(prev);
  }, [getItems, setItems]);

  const redo = useCallback(() => {
    if (redoStack.current.length === 0) return;
    const current = JSON.parse(JSON.stringify(getItems() || []));
    undoStack.current.push(current);
    const next = redoStack.current.pop();
    setItems(next);
  }, [getItems, setItems]);

  const handleUndoRedo = useCallback(
    (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((e.key === "z" && e.shiftKey) || e.key === "y") {
        e.preventDefault();
        redo();
      }
    },
    [undo, redo]
  );

  const canUndo = () => undoStack.current.length > 0;
  const canRedo = () => redoStack.current.length > 0;

  return { pushUndo, undo, redo, handleUndoRedo, canUndo, canRedo };
}
