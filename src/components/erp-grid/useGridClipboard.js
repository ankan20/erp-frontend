"use client";

import { useCallback } from "react";
import { sanitizeDecimalInput } from "@/helper/numberFormatter";

/**
 * Clipboard engine for the ERP Grid.
 * Copy/Cut/Paste with TSV format for Excel interop.
 *
 * @param {Object} opts
 * @param {Function} opts.getSelectedRange - () => { startRow, startCol, endRow, endCol } | null
 * @param {Function} opts.getCellValue - (row, col) => string
 * @param {Function} opts.setCellValue - (row, col, value) => void
 * @param {Function} opts.isCellEditable - (row, col) => boolean
 * @param {Function} opts.getColDef - (col) => column definition object
 * @param {Function} opts.pushUndo - () => void  — snapshot state before destructive ops
 */
export function useGridClipboard({
  getSelectedRange,
  getCellValue,
  setCellValue,
  isCellEditable,
  getColDef,
  pushUndo,
}) {
  const buildTSV = useCallback(
    (range) => {
      if (!range) return "";
      const rows = [];
      for (let r = range.startRow; r <= range.endRow; r++) {
        const cols = [];
        for (let c = range.startCol; c <= range.endCol; c++) {
          cols.push(getCellValue(r, c) ?? "");
        }
        rows.push(cols.join("\t"));
      }
      return rows.join("\n");
    },
    [getCellValue]
  );

  const parseTSV = (text) => {
    return text
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .split("\n")
      .map((line) => line.split("\t"));
  };

  const parseValueForCol = useCallback(
    (raw, col) => {
      const def = getColDef?.(col);
      if (!def) return raw;
      if (def.type === "number" || def.type === "amount" || def.type === "qty" || def.type === "gst") {
        return sanitizeDecimalInput(raw, def.decimals ?? 2);
      }
      return raw;
    },
    [getColDef]
  );

  const handleCopy = useCallback(
    (e) => {
      const range = getSelectedRange?.();
      if (!range) return;
      const tsv = buildTSV(range);
      if (!tsv) return;
      e.preventDefault();
      e.clipboardData.setData("text/plain", tsv);
    },
    [getSelectedRange, buildTSV]
  );

  const handleCut = useCallback(
    (e) => {
      const range = getSelectedRange?.();
      if (!range) return;
      const tsv = buildTSV(range);
      if (!tsv) return;
      e.preventDefault();
      e.clipboardData.setData("text/plain", tsv);
      pushUndo?.();
      for (let r = range.startRow; r <= range.endRow; r++) {
        for (let c = range.startCol; c <= range.endCol; c++) {
          if (isCellEditable?.(r, c)) {
            setCellValue(r, c, "");
          }
        }
      }
    },
    [getSelectedRange, buildTSV, setCellValue, isCellEditable, pushUndo]
  );

  const handlePaste = useCallback(
    (e) => {
      const range = getSelectedRange?.();
      if (!range) return;
      e.preventDefault();
      const text = e.clipboardData.getData("text/plain");
      if (!text) return;
      const parsed = parseTSV(text);
      pushUndo?.();

      for (let r = 0; r < parsed.length; r++) {
        for (let c = 0; c < parsed[r].length; c++) {
          const targetRow = range.startRow + r;
          const targetCol = range.startCol + c;
          if (isCellEditable?.(targetRow, targetCol)) {
            const cleaned = parseValueForCol(parsed[r][c], targetCol);
            setCellValue(targetRow, targetCol, cleaned);
          }
        }
      }
    },
    [getSelectedRange, setCellValue, isCellEditable, parseValueForCol, pushUndo]
  );

  return { handleCopy, handleCut, handlePaste };
}
