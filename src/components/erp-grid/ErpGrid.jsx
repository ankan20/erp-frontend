// "use client";

// import { useCallback, useEffect, useMemo, useRef, useState } from "react";
// import { useColumnResize } from "@/hooks/useColumnResize";
// import GridCell from "./GridCell";
// import { useGridNavigation } from "./useGridNavigation";
// import { useGridSelection } from "./useGridSelection";
// import { useGridClipboard } from "./useGridClipboard";
// import { useGridUndo } from "./useGridUndo";

// /**
//  * PRAX ERP Grid Engine — configuration-driven, reusable grid with
//  * Excel/Tally/SAP-style keyboard navigation, cell editing, selection,
//  * clipboard, and undo/redo.
//  *
//  * @param {Object} props
//  * @param {Array} props.columns - Column definitions
//  * @param {Array} props.items - Row data array (from react-hook-form watch("items"))
//  * @param {Function} props.setValue - react-hook-form setValue
//  * @param {Function} props.getValues - react-hook-form getValues
//  * @param {boolean} props.isEditing - form is in edit mode
//  * @param {boolean} props.disabled - all editing disabled
//  * @param {Object} props.errors - form errors object
//  * @param {Function} props.onAddRow - callback to add a new row
//  * @param {Function} props.onDeleteRow - callback to delete row at index
//  * @param {string} props.title - section title (e.g. "BASIC")
//  * @param {string} props.titleBg - title bar background color
//  * @param {string} props.headerBg - header row background color
//  * @param {string} props.footerBg - footer row background color
//  * @param {Function} props.renderFooter - fn(items) => footer row JSX
//  * @param {Function} props.renderAfterTable - fn() => content after table (e.g. add row button)
//  * @param {string} props.maxHeight - CSS max-height for scrollable area
//  * @param {string} props.minTableWidth - CSS min-width for the table
//  * @param {Function} props.onCellChange - fn(rowIndex, field, value, item?) for derived calculations
//  * @param {boolean} props.autoAddRow - auto-add row on Tab past last cell (default true)
//  */
// export default function ErpGrid({
//   columns,
//   items = [],
//   setValue,
//   getValues,
//   isEditing = false,
//   disabled = false,
//   errors,
//   onAddRow,
//   onDeleteRow,
//   title,
//   titleBg = "bg-[#e8f0df]",
//   headerBg = "bg-[#d9d9d9]",
//   footerBg = "bg-[#d9d9d9]",
//   renderFooter,
//   renderAfterTable,
//   maxHeight = "calc(100vh - 300px)",
//   minTableWidth = "1000px",
//   onCellChange,
//   autoAddRow = true,
// }) {
//   const { tableRef: resizeRef } = useColumnResize();
//   const scrollRef = useRef(null);

//   // Editing state per cell
//   const [editingCell, setEditingCell] = useState(null);
//   const [initialKey, setInitialKey] = useState("");

//   // Navigable columns (exclude non-navigable like serial when disabled, etc.)
//   const navColumns = useMemo(
//     () =>
//       columns.filter(
//         (c) => c.type !== "action" || isEditing
//       ),
//     [columns, isEditing]
//   );

//   const getColCount = useCallback(() => navColumns.length, [navColumns]);

//   const isCellEditable = useCallback(
//     (row, col) => {
//       if (disabled || !isEditing) return false;
//       if (row < 0 || row >= items.length) return false;
//       const def = navColumns[col];
//       if (!def) return false;
//       if (def.editable === false) return false;
//       if (def.type === "serial" || def.type === "action") return false;
//       if (typeof def.editable === "function") return def.editable(items[row], row);
//       return true;
//     },
//     [disabled, isEditing, items, navColumns]
//   );

//   // Undo/Redo
//   const undo = useGridUndo({
//     getItems: () => getValues?.("items") || [],
//     setItems: (val) => setValue?.("items", val, { shouldDirty: true }),
//   });

//   // Selection
//   const selection = useGridSelection({
//     rowCount: items.length,
//     getColCount,
//   });

//   // Navigation
//   const nav = useGridNavigation({
//     rowCount: items.length,
//     getColCount,
//     isCellEditable,
//     onCellFocus: (row, col) => {
//       selection.selectCell(row, col);
//       if (editingCell && (editingCell.row !== row || editingCell.col !== col)) {
//         setEditingCell(null);
//       }
//     },
//     onStartEdit: (row, col, key) => {
//       setInitialKey(key ?? "");
//       setEditingCell({ row, col });
//     },
//     onCommitEdit: (row, col) => {
//       setEditingCell(null);
//     },
//     onCancelEdit: (row, col) => {
//       setEditingCell(null);
//     },
//     //changed
//     // onAddRow,
//     // autoAddRow,
//     onAddRow: disabled || !isEditing ? undefined : onAddRow,
//     autoAddRow: !disabled && isEditing && autoAddRow,
//   });

//   // Clipboard
//   const clipboard = useGridClipboard({
//     getSelectedRange: selection.getSelectedRange,
//     getCellValue: (row, col) => {
//       const def = navColumns[col];
//       if (!def || !def.field) return "";
//       return String(items[row]?.[def.field] ?? "");
//     },
//     setCellValue: (row, col, value) => {
//       const def = navColumns[col];
//       if (!def || !def.field) return;
//       if (row >= items.length) return;
//       setValue?.(`items.${row}.${def.field}`, value, { shouldDirty: true });
//       onCellChange?.(row, def.field, value);
//     },
//     isCellEditable,
//     getColDef: (col) => navColumns[col],
//     pushUndo: undo.pushUndo,
//   });

//   // Combined keydown handler
//   //change this 
//   // const handleKeyDown = useCallback(
//   //   (e) => {
//   //     undo.handleUndoRedo(e);
//   //     if (e.defaultPrevented) return;
//   //     nav.handleKeyDown(e);
//   //   },
//   //   [undo.handleUndoRedo, nav.handleKeyDown]
//   // );

// const handleKeyDown = useCallback(
//   (e) => {
//     const target = e.target;

//     // Let the active editor handle its own keyboard events.
//     const isInsideEditor = target instanceof HTMLElement &&
//       target.closest("input, textarea, select, [contenteditable='true']");

//     if (isInsideEditor) return;

//     // Shift + Enter: edit the currently active cell.
//     if (e.key === "Enter" && e.shiftKey) {
//       e.preventDefault();
//       e.stopPropagation();

//       const active = nav.activeCell();

//       if (
//         active &&
//         isCellEditable(active.row, active.col)
//       ) {
//         nav.setEditing(true);
//         setInitialKey("");
//         setEditingCell({
//           row: active.row,
//           col: active.col,
//         });
//       }

//       return;
//     }

//     undo.handleUndoRedo(e);
//     if (e.defaultPrevented) return;

//     nav.handleKeyDown(e);
//   },
//   [
//     undo.handleUndoRedo,
//     nav.handleKeyDown,
//     nav.activeCell,
//     nav.setEditing,
//     isCellEditable,
//   ]
// );


//   // Cell change handler
//   const handleCellChange = useCallback(
//     (row, col, value, item) => {
//       const def = navColumns[col];
//       if (!def || !def.field) return;
//       // undo.pushUndo();

//       if (def.type === "searchable" && def.onSelect) {
//         def.onSelect(row, value, item);
//       } else {
//         setValue?.(`items.${row}.${def.field}`, value, { shouldDirty: true });
//       }
//       onCellChange?.(row, def.field, value, item);
//     },
//     [navColumns, setValue, onCellChange, undo.pushUndo]
//   );

//   const justCommittedTimer = useRef(null);

//   const handleCellCommit = useCallback(
//     (row, col) => {
//       setEditingCell(null);
//       nav.setEditing(false);
//       nav.setJustCommitted(true);
//       clearTimeout(justCommittedTimer.current);
//       justCommittedTimer.current = setTimeout(() => nav.setJustCommitted(false), 100);
//       requestAnimationFrame(() => nav.focusCell(row, col));
//     },
//     [nav]
//   );

//   const handleCellCancel = useCallback(
//     (row, col) => {
//       setEditingCell(null);
//       nav.setEditing(false);
//       requestAnimationFrame(() => nav.focusCell(row, col));
//     },
//     [nav]
//   );

//   const handleStartEdit = useCallback(
//     (row, col) => {
//       if (isCellEditable(row, col)) {
//         nav.setEditing(true);
//         setInitialKey("");
//         setEditingCell({ row, col });
//       }
//     },
//     [isCellEditable, nav]
//   );

//   // Handle cell mouse down — sync selection AND navigation active cell
//   const handleCellMouseDown = useCallback(
//     (row, col, e) => {
//       selection.handleCellMouseDown(row, col, e);
//       nav.focusCell(row, col);
//     },
//     [selection.handleCellMouseDown, nav.focusCell]
//   );

//   // Mouse up globally to end drag selection
//   useEffect(() => {
//     const up = () => selection.handleMouseUp();
//     document.addEventListener("mouseup", up);
//     return () => document.removeEventListener("mouseup", up);
//   }, [selection.handleMouseUp]);

//   // Merge resizeRef + nav.tableRef
//   const combinedTableRef = useCallback(
//     (node) => {
//       resizeRef(node);
//       nav.tableRef.current = node;
//     },
//     [resizeRef, nav.tableRef]
//   );

//   return (
//     <div className="flex-1 min-w-0">
//       <div className="border border-[#b5b5b5]">
//         {title && (
//           <div
//             className={`${titleBg} px-2 py-1 border-b border-[#b5b5b5] font-bold text-[18px]`}
//           >
//             {title}
//           </div>
//         )}

//         <div
//           ref={scrollRef}
//           className="overflow-auto outline-none"
//           style={{ maxHeight }}
//           tabIndex={0}
//           onKeyDown={handleKeyDown}
//           onCopy={clipboard.handleCopy}
//           onCut={clipboard.handleCut}
//           onPaste={clipboard.handlePaste}
//         >
//           <table
//             ref={combinedTableRef}
//             className="w-full border-collapse text-sm"
//             style={{ minWidth: minTableWidth }}
//           >
//             <thead className="sticky top-0 z-20">
//               <tr className={headerBg}>
//                 {navColumns.map((col, ci) => (
//                   <th
//                     key={col.field || ci}
//                     className={`border border-[#b5b5b5] px-2 py-1 text-sm ${
//                       col.headerAlign || "text-left"
//                     } ${col.headerClassName || ""}`}
//                     style={{
//                       minWidth: col.minWidth || "auto",
//                       width: col.width || "auto",
//                     }}
//                     data-col-min={col.colMin}
//                     data-col-resize-last={col.resizeLast ? "true" : undefined}
//                   >
//                     {col.header}
//                   </th>
//                 ))}
//               </tr>
//             </thead>

//             <tbody>
//               {items.map((rowData, ri) => (
//                 <tr key={ri}>
//                   {navColumns.map((colDef, ci) => {
//                     const value = colDef.field ? rowData[colDef.field] : undefined;
//                     const isCellActive =
//                       nav.activeCell().row === ri && nav.activeCell().col === ci;
//                     const isCellEditMode =
//                       editingCell?.row === ri && editingCell?.col === ci;

//                     return (
//                       <GridCell
//                         key={colDef.field || ci}
//                         colDef={colDef}
//                         row={ri}
//                         col={ci}
//                         value={value}
//                         rowData={rowData}
//                         isEditing={isCellEditMode}
//                         isActive={isCellActive}
//                         isSelected={selection.isCellSelected(ri, ci)}
//                         disabled={disabled || !isEditing}
//                         onCellMouseDown={handleCellMouseDown}
//                         onCellMouseEnter={selection.handleCellMouseEnter}
//                         onStartEdit={handleStartEdit}
//                         onChange={(val, item) => handleCellChange(ri, ci, val, item)}
//                         onCommit={() => handleCellCommit(ri, ci)}
//                         onCancel={() => handleCellCancel(ri, ci)}
//                         initialKey={isCellEditMode ? initialKey : ""}
//                       />
//                     );
//                   })}
//                 </tr>
//               ))}

//               {renderFooter && (
//                 <tr className={`${footerBg} font-semibold`}>
//                   {renderFooter(items, navColumns)}
//                 </tr>
//               )}
//             </tbody>
//           </table>
//         </div>
//       </div>

//       {renderAfterTable?.()}
//     </div>
//   );
// }





"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useColumnResize } from "@/hooks/useColumnResize";
import GridCell from "./GridCell";
import { useGridNavigation } from "./useGridNavigation";
import { useGridSelection } from "./useGridSelection";
import { useGridClipboard } from "./useGridClipboard";
import { useGridUndo } from "./useGridUndo";

/**
 * PRAX ERP Grid Engine — configuration-driven, reusable grid with
 * Excel/Tally/SAP-style keyboard navigation, cell editing, selection,
 * clipboard, and undo/redo.
 *
 * @param {Object} props
 * @param {Array} props.columns - Column definitions
 * @param {Array} props.items - Row data array (from react-hook-form watch("items"))
 * @param {Function} props.setValue - react-hook-form setValue
 * @param {Function} props.getValues - react-hook-form getValues
 * @param {boolean} props.isEditing - form is in edit mode
 * @param {boolean} props.disabled - all editing disabled
 * @param {Object} props.errors - form errors object
 * @param {Function} props.onAddRow - callback to add a new row
 * @param {Function} props.onDeleteRow - callback to delete row at index
 * @param {string} props.title - section title (e.g. "BASIC")
 * @param {string} props.titleBg - title bar background color
 * @param {string} props.headerBg - header row background color
 * @param {string} props.footerBg - footer row background color
 * @param {Function} props.renderFooter - fn(items) => footer row JSX
 * @param {Function} props.renderAfterTable - fn() => content after table (e.g. add row button)
 * @param {string} props.maxHeight - CSS max-height for scrollable area
 * @param {string} props.minTableWidth - CSS min-width for the table
 * @param {Function} props.onCellChange - fn(rowIndex, field, value, item?) for derived calculations
 * @param {boolean} props.autoAddRow - auto-add row on Tab past last cell (default true)
 */
export default function ErpGrid({
  columns,
  items = [],
  setValue,
  getValues,
  isEditing = false,
  disabled = false,
  errors,
  onAddRow,
  onDeleteRow,
  title,
  titleBg = "bg-[#e8f0df]",
  headerBg = "bg-[#d9d9d9]",
  footerBg = "bg-[#d9d9d9]",
  renderFooter,
  renderAfterTable,
  maxHeight = "calc(100vh - 300px)",
  minTableWidth = "1000px",
  onCellChange,
  autoAddRow = true,
}) {
  const { tableRef: resizeRef } = useColumnResize();
  const scrollRef = useRef(null);
  //change 
  const navTableRef = useRef(null);
  //change
  const preserveSelectionOnFocusRef = useRef(false);
  //change 
  const scrollActiveCellIntoView = useCallback((row, col) => {
  const container = scrollRef.current;
  const table = navTableRef.current;
  

  if (!container || !table) return;

  const cell = table.querySelector(
    `tbody tr:nth-child(${row + 1}) td:nth-child(${col + 1})`
  );

  if (!cell) return;

  const containerRect = container.getBoundingClientRect();
  const cellRect = cell.getBoundingClientRect();

  // Cell is outside the right visible boundary
  if (cellRect.right > containerRect.right) {
    container.scrollTo({
      left: container.scrollLeft + (cellRect.right - containerRect.right),
      behavior: "smooth",
    });
  }
  // Cell is outside the left visible boundary
  else if (cellRect.left < containerRect.left) {
    container.scrollTo({
      left: container.scrollLeft - (containerRect.left - cellRect.left),
      behavior: "smooth",
    });
  }
}, []);

  // Editing state per cell
  const [editingCell, setEditingCell] = useState(null);
  const [initialKey, setInitialKey] = useState("");

  // Navigable columns (exclude non-navigable like serial when disabled, etc.)
  const navColumns = useMemo(
    () =>
      columns.filter(
        (c) => c.type !== "action" || isEditing
      ),
    [columns, isEditing]
  );

  const getColCount = useCallback(() => navColumns.length, [navColumns]);

  const isCellEditable = useCallback(
    (row, col) => {
      if (disabled || !isEditing) return false;
      if (row < 0 || row >= items.length) return false;
      const def = navColumns[col];
      if (!def) return false;
      if (def.editable === false) return false;
      if (def.type === "serial" || def.type === "action") return false;
      if (typeof def.editable === "function") return def.editable(items[row], row);
      return true;
    },
    [disabled, isEditing, items, navColumns]
  );

  // Undo/Redo
  const undo = useGridUndo({
    getItems: () => getValues?.("items") || [],
    setItems: (val) => setValue?.("items", val, { shouldDirty: true }),
  });

  // Selection
  const selection = useGridSelection({
    rowCount: items.length,
    getColCount,
  });

  // Navigation
  const nav = useGridNavigation({
    rowCount: items.length,
    getColCount,
    isCellEditable,
    //change
    // onCellFocus: (row, col) => {
    //   selection.selectCell(row, col);
    //   if (editingCell && (editingCell.row !== row || editingCell.col !== col)) {
    //     setEditingCell(null);
    //   }
    // },
    onCellFocus: (row, col) => {
  if (!preserveSelectionOnFocusRef.current) {
    selection.selectCell(row, col);
  }

  if (
    editingCell &&
    (editingCell.row !== row || editingCell.col !== col)
  ) {
    setEditingCell(null);
  }

  requestAnimationFrame(() => {
    scrollActiveCellIntoView(row, col);
  });
},
    onStartEdit: (row, col, key) => {
      setInitialKey(key ?? "");
      setEditingCell({ row, col });
    },
    onCommitEdit: (row, col) => {
      setEditingCell(null);
    },
    onCancelEdit: (row, col) => {
      setEditingCell(null);
    },
    //changed
    // onAddRow,
    // autoAddRow,
    onAddRow: disabled || !isEditing ? undefined : onAddRow,
    autoAddRow: !disabled && isEditing && autoAddRow,
  });

  // Clipboard
  const clipboard = useGridClipboard({
    getSelectedRange: selection.getSelectedRange,
    getCellValue: (row, col) => {
      const def = navColumns[col];
      if (!def || !def.field) return "";
      return String(items[row]?.[def.field] ?? "");
    },
    setCellValue: (row, col, value) => {
      const def = navColumns[col];
      if (!def || !def.field) return;
      if (row >= items.length) return;
      setValue?.(`items.${row}.${def.field}`, value, { shouldDirty: true });
      onCellChange?.(row, def.field, value);
    },
    isCellEditable,
    getColDef: (col) => navColumns[col],
    pushUndo: undo.pushUndo,
  });

  // Combined keydown handler
  //change this 
  // const handleKeyDown = useCallback(
  //   (e) => {
  //     undo.handleUndoRedo(e);
  //     if (e.defaultPrevented) return;
  //     nav.handleKeyDown(e);
  //   },
  //   [undo.handleUndoRedo, nav.handleKeyDown]
  // );

const handleKeyDown = useCallback(
  (e) => {
    const target = e.target;

    // Let the active editor handle its own keyboard events.
    const isInsideEditor = target instanceof HTMLElement &&
      target.closest("input, textarea, select, [contenteditable='true']");

    if (isInsideEditor) return;

    // Shift + Enter: edit the currently active cell.
    if (e.key === "Enter" && e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();

      const active = nav.activeCell();

      if (
        active &&
        isCellEditable(active.row, active.col)
      ) {
        nav.setEditing(true);
        setInitialKey("");
        setEditingCell({
          row: active.row,
          col: active.col,
        });
      }

      return;
    }

    undo.handleUndoRedo(e);
    if (e.defaultPrevented) return;

    nav.handleKeyDown(e);
  },
  [
    undo.handleUndoRedo,
    nav.handleKeyDown,
    nav.activeCell,
    nav.setEditing,
    isCellEditable,
  ]
);


  // Cell change handler
  const handleCellChange = useCallback(
    (row, col, value, item) => {
      const def = navColumns[col];
      if (!def || !def.field) return;
      // undo.pushUndo();

      if (def.type === "searchable" && def.onSelect) {
        def.onSelect(row, value, item);
      } else {
        setValue?.(`items.${row}.${def.field}`, value, { shouldDirty: true });
      }
      onCellChange?.(row, def.field, value, item);
    },
    [navColumns, setValue, onCellChange, undo.pushUndo]
  );

  const justCommittedTimer = useRef(null);

  const handleCellCommit = useCallback(
    (row, col) => {
      setEditingCell(null);
      nav.setEditing(false);
      nav.setJustCommitted(true);
      clearTimeout(justCommittedTimer.current);
      justCommittedTimer.current = setTimeout(() => nav.setJustCommitted(false), 100);
      requestAnimationFrame(() => nav.focusCell(row, col));
    },
    [nav]
  );

  const handleCellCancel = useCallback(
    (row, col) => {
      setEditingCell(null);
      nav.setEditing(false);
      requestAnimationFrame(() => nav.focusCell(row, col));
    },
    [nav]
  );

  const handleStartEdit = useCallback(
    (row, col) => {
      if (isCellEditable(row, col)) {
        nav.setEditing(true);
        setInitialKey("");
        setEditingCell({ row, col });
      }
    },
    [isCellEditable, nav]
  );

  //changed
  // Handle cell mouse down — sync selection AND navigation active cell
  // const handleCellMouseDown = useCallback(
  //   (row, col, e) => {
  //     selection.handleCellMouseDown(row, col, e);
  //     nav.focusCell(row, col);
  //   },
  //   [selection.handleCellMouseDown, nav.focusCell]
  // );
  const handleCellMouseDown = useCallback(
  (row, col, e) => {
    selection.handleCellMouseDown(row, col, e);

    preserveSelectionOnFocusRef.current = true;

    try {
      nav.focusCell(row, col);
    } finally {
      preserveSelectionOnFocusRef.current = false;
    }
  },
  [selection.handleCellMouseDown, nav.focusCell]
);

  // Mouse up globally to end drag selection
  useEffect(() => {
    const up = () => selection.handleMouseUp();
    document.addEventListener("mouseup", up);
    return () => document.removeEventListener("mouseup", up);
  }, [selection.handleMouseUp]);

  // Merge resizeRef + nav.tableRef
  // const combinedTableRef = useCallback(
  //   (node) => {
  //     resizeRef(node);
  //     nav.tableRef.current = node;
  //   },
  //   [resizeRef, nav.tableRef]
  // );
  //changed
  const combinedTableRef = useCallback(
  (node) => {
    resizeRef(node);
    navTableRef.current = node;
  },
  [resizeRef]
);
  return (
    <div className="flex-1 min-w-0">
      <div className="border border-[#b5b5b5]">
        {title && (
          <div
            className={`${titleBg} px-2 py-1 border-b border-[#b5b5b5] font-bold text-[18px]`}
          >
            {title}
          </div>
        )}

        <div
          ref={scrollRef}
          className="overflow-auto outline-none"
          style={{ maxHeight }}
          tabIndex={0}
          onKeyDown={handleKeyDown}
          onCopy={clipboard.handleCopy}
          onCut={clipboard.handleCut}
          onPaste={clipboard.handlePaste}
        >
          <table
            ref={combinedTableRef}
            className="w-full border-collapse text-sm"
            style={{ minWidth: minTableWidth }}
          >
            <thead className="sticky top-0 z-20">
              <tr className={headerBg}>
                {navColumns.map((col, ci) => (
                  <th
                    key={col.field || ci}
                    className={`border border-[#b5b5b5] px-2 py-1 text-sm ${
                      col.headerAlign || "text-left"
                    } ${col.headerClassName || ""}`}
                    style={{
                      minWidth: col.minWidth || "auto",
                      width: col.width || "auto",
                    }}
                    data-col-min={col.colMin}
                    data-col-resize-last={col.resizeLast ? "true" : undefined}
                  >
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {items.map((rowData, ri) => (
                <tr key={ri}>
                  {navColumns.map((colDef, ci) => {
                    const value = colDef.field ? rowData[colDef.field] : undefined;
                    const isCellActive =
                      nav.activeCell().row === ri && nav.activeCell().col === ci;
                    const isCellEditMode =
                      editingCell?.row === ri && editingCell?.col === ci;

                    return (
                      <GridCell
                        key={colDef.field || ci}
                        colDef={colDef}
                        row={ri}
                        col={ci}
                        value={value}
                        rowData={rowData}
                        isEditing={isCellEditMode}
                        isActive={isCellActive}
                        isSelected={selection.isCellSelected(ri, ci)}
                        disabled={disabled || !isEditing}
                        onCellMouseDown={handleCellMouseDown}
                        onCellMouseEnter={selection.handleCellMouseEnter}
                        onStartEdit={handleStartEdit}
                        onChange={(val, item) => handleCellChange(ri, ci, val, item)}
                        onCommit={() => handleCellCommit(ri, ci)}
                        onCancel={() => handleCellCancel(ri, ci)}
                        initialKey={isCellEditMode ? initialKey : ""}
                      />
                    );
                  })}
                </tr>
              ))}

              {renderFooter && (
                <tr className={`${footerBg} font-semibold`}>
                  {renderFooter(items, navColumns)}
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {renderAfterTable?.()}
    </div>
  );
}
