// "use client";

// import { memo, useCallback, useEffect, useRef, useState } from "react";
// import { Maximize2 } from "lucide-react";
// import SearchableCell from "./editors/SearchableCell";
// import NumberCell from "./editors/NumberCell";
// import TextCell from "./editors/TextCell";
// import ExpandableTextCell from "./editors/ExpandableTextCell";
// import { formatAmount, formatQtyDisplay } from "@/helper/numberFormatter";
// import {
//   Tooltip,
//   TooltipTrigger,
//   TooltipContent,
//   TooltipProvider,
// } from "@/components/ui/tooltip";
// import {
//   Dialog,
//   DialogContent,
//   DialogHeader,
//   DialogTitle,
//   DialogFooter,
// } from "@/components/ui/dialog";
// import { Button } from "@/components/ui/button";

// function ExpandableDisplayCell({ value, onOpenModal }) {
//   const textRef = useRef(null);
//   const [overflows, setOverflows] = useState(false);

//   useEffect(() => {
//     const el = textRef.current;
//     if (el) setOverflows(el.scrollWidth > el.clientWidth);
//   }, [value]);

//   const inner = (
//     <div
//       ref={textRef}
//       className="truncate flex-1 min-w-0"
//     >
//       {value || ""}
//     </div>
//   );

//   return (
//     <div className="flex items-center gap-0.5 px-2 py-[2px] min-w-0 w-full">
//       {overflows ? (
//         <TooltipProvider delayDuration={200}>
//           <Tooltip>
//             <TooltipTrigger asChild>{inner}</TooltipTrigger>
//             <TooltipContent side="top" variant="text" className="max-w-[300px] whitespace-pre-wrap break-words">
//               {value}
//             </TooltipContent>
//           </Tooltip>
//         </TooltipProvider>
//       ) : (
//         inner
//       )}
//       {value && (
//         <button
//           type="button"
//           onMouseDown={(e) => {
//             e.preventDefault();
//             e.stopPropagation();
//             onOpenModal?.();
//           }}
//           className="shrink-0 p-0.5 text-gray-400 hover:text-gray-600"
//           title="Expand"
//         >
//           <Maximize2 className="w-3 h-3" />
//         </button>
//       )}
//     </div>
//   );
// }

// function GridCellInner({
//   colDef,
//   row,
//   col,
//   value,
//   rowData,
//   isEditing,
//   isActive,
//   isSelected,
//   disabled,
//   onCellMouseDown,
//   onCellMouseEnter,
//   onStartEdit,
//   onChange,
//   onCommit,
//   onCancel,
//   initialKey,
// }) {
//   const [viewModalOpen, setViewModalOpen] = useState(false);
//   const [viewModalValue, setViewModalValue] = useState("");

//   const handleMouseDown = useCallback(
//     (e) => onCellMouseDown?.(row, col, e),
//     [row, col, onCellMouseDown]
//   );

//   const handleMouseEnter = useCallback(
//     () => onCellMouseEnter?.(row, col),
//     [row, col, onCellMouseEnter]
//   );

//   const cellClasses = [
//     "border border-[#b5b5b5] text-[13px]",
//     colDef.type === "serial" ? "px-2 py-[2px] text-center bg-[#f7f7f7]" : "px-0 py-0",
//     colDef.type === "action" ? "px-2 py-[2px] text-center" : "",
//     colDef.align === "right" ? "text-right" : colDef.align === "center" ? "text-center" : "text-left",
//     isActive ? "erp-grid-active-cell" : "",
//     isSelected && !isActive ? "bg-blue-50/40" : "",
//     colDef.editable === false && colDef.type !== "serial" && colDef.type !== "action"
//       ? "bg-[#edf8ed]"
//       : "",
//     colDef.className || "",
//   ]
//     .filter(Boolean)
//     .join(" ");

//   // Serial number column
//   if (colDef.type === "serial") {
//     return (
//       <td
//         data-grid-row={row}
//         data-grid-col={col}
//         className={cellClasses}
//         onMouseDown={handleMouseDown}
//         onMouseEnter={handleMouseEnter}
//       >
//         {row + 1}
//       </td>
//     );
//   }

//   // Action column
//   if (colDef.type === "action") {
//     return (
//       <td
//         data-grid-row={row}
//         data-grid-col={col}
//         className={cellClasses}
//         onMouseDown={handleMouseDown}
//         onMouseEnter={handleMouseEnter}
//       >
//         {colDef.render?.(rowData, row)}
//       </td>
//     );
//   }

//   // Expandable text — display mode with tooltip + modal
//   if (colDef.type === "expandable" && !isEditing) {
//     const canEditModal = !disabled;

//     const handleModalSave = () => {
//       onChange?.(viewModalValue);
//       setViewModalOpen(false);
//     };

//     return (
//       <td
//         data-grid-row={row}
//         data-grid-col={col}
//         tabIndex={isActive ? 0 : -1}
//         className={`${cellClasses} overflow-hidden cursor-default max-w-[200px]`}
//         onMouseDown={handleMouseDown}
//         onMouseEnter={handleMouseEnter}
//       >
//         <ExpandableDisplayCell
//           value={value || ""}
//           onOpenModal={() => {
//             setViewModalValue(value || "");
//             setViewModalOpen(true);
//           }}
//         />

//         <Dialog open={viewModalOpen} onOpenChange={(open) => { if (!open) setViewModalOpen(false); }}>
//           <DialogContent className="sm:max-w-lg" onPointerDownOutside={(e) => { if (canEditModal) e.preventDefault(); }}>
//             <DialogHeader>
//               <DialogTitle>{colDef.header || "Text"}</DialogTitle>
//             </DialogHeader>
//             {canEditModal ? (
//               <>
//                 <textarea
//                   value={viewModalValue}
//                   onChange={(e) => setViewModalValue(e.target.value)}
//                   onKeyDown={(e) => {
//                     e.stopPropagation();
//                     if (e.key === "Escape") {
//                       e.preventDefault();
//                       setViewModalOpen(false);
//                     } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
//                       e.preventDefault();
//                       handleModalSave();
//                     }
//                   }}
//                   placeholder={colDef.placeholder || "Enter text..."}
//                   rows={8}
//                   className="w-full border border-gray-300 rounded px-3 py-2 text-sm resize-none focus:outline-none focus:ring-1 focus:ring-blue-400"
//                   autoFocus
//                 />
//                 <div className="flex items-center justify-between">
//                   <span className="text-xs text-gray-400">
//                     {viewModalValue.length} characters &middot; Ctrl+Enter to save
//                   </span>
//                   <div className="flex gap-2">
//                     <Button variant="outline" size="sm" onClick={() => setViewModalOpen(false)}>
//                       Cancel
//                     </Button>
//                     <Button size="sm" onClick={handleModalSave}>
//                       Save
//                     </Button>
//                   </div>
//                 </div>
//               </>
//             ) : (
//               <div className="whitespace-pre-wrap text-sm text-gray-700 max-h-[400px] overflow-y-auto px-1">
//                 {value || <span className="text-gray-400 italic">Empty</span>}
//               </div>
//             )}
//           </DialogContent>
//         </Dialog>
//       </td>
//     );
//   }

//   // Expandable text — edit mode
//   if (colDef.type === "expandable" && isEditing && !disabled && colDef.editable !== false) {
//     return (
//       <td
//         data-grid-row={row}
//         data-grid-col={col}
//         className={`${cellClasses} p-0 align-top max-w-[200px]`}
//         tabIndex={-1}
//         onMouseDown={handleMouseDown}
//         onMouseEnter={handleMouseEnter}
//       >
//         <ExpandableTextCell
//           value={value || ""}
//           onChange={(v) => onChange?.(v)}
//           onCommit={onCommit}
//           onCancel={onCancel}
//           initialKey={initialKey}
//           title={colDef.header || "Text"}
//           placeholder={colDef.placeholder || "Enter text..."}
//         />
//       </td>
//     );
//   }

//   // Editing mode (non-expandable)
//   if (isEditing && !disabled && colDef.editable !== false) {
//     let editor;

//     switch (colDef.type) {
//       case "searchable":
//         editor = (
//           <SearchableCell
//             options={colDef.options || []}
//             value={value}
//             onChange={(val, item) => onChange?.(val, item)}
//             onCommit={onCommit}
//             onCancel={onCancel}
//             searchKeys={colDef.searchKeys || []}
//             labelKey={colDef.labelKey || "label"}
//             valueKey={colDef.valueKey || "value"}
//             placeholder={colDef.placeholder || "Search..."}
//             initialKey={initialKey}
//             displayValue={colDef.displayValue?.(rowData) || value || ""}
//           />
//         );
//         break;
//       case "amount":
//         editor = (
//           <NumberCell
//             value={value}
//             onChange={(v) => onChange?.(v)}
//             onCommit={onCommit}
//             onCancel={onCancel}
//             decimals={2}
//             align="right"
//             initialKey={initialKey}
//           />
//         );
//         break;
//       case "qty":
//         editor = (
//           <NumberCell
//             value={value}
//             onChange={(v) => onChange?.(v)}
//             onCommit={onCommit}
//             onCancel={onCancel}
//             decimals={3}
//             align="right"
//             initialKey={initialKey}
//           />
//         );
//         break;
//       case "gst":
//         editor = (
//           <NumberCell
//             value={value}
//             onChange={(v) => onChange?.(v)}
//             onCommit={onCommit}
//             onCancel={onCancel}
//             decimals={2}
//             align="right"
//             initialKey={initialKey}
//           />
//         );
//         break;
//       case "number":
//         editor = (
//           <NumberCell
//             value={value}
//             onChange={(v) => onChange?.(v)}
//             onCommit={onCommit}
//             onCancel={onCancel}
//             decimals={colDef.decimals ?? 2}
//             align={colDef.align || "right"}
//             initialKey={initialKey}
//           />
//         );
//         break;
//       default:
//         editor = (
//           <TextCell
//             value={value}
//             onChange={(v) => onChange?.(v)}
//             onCommit={onCommit}
//             onCancel={onCancel}
//             initialKey={initialKey}
//           />
//         );
//     }

//     return (
//       <td
//         data-grid-row={row}
//         data-grid-col={col}
//         className={`${cellClasses} p-0`}
//         tabIndex={-1}
//         onMouseDown={handleMouseDown}
//         onMouseEnter={handleMouseEnter}
//       >
//         {editor}
//       </td>
//     );
//   }

//   // Display mode
//   let displayContent;
//   if (colDef.render) {
//     displayContent = colDef.render(rowData, row);
//   } else if (colDef.type === "amount") {
//     displayContent = value ? formatAmount(value) : "";
//   } else if (colDef.type === "qty") {
//     displayContent = value ? formatQtyDisplay(value) : "";
//   } else if (colDef.type === "gst") {
//     displayContent = value ? formatAmount(value) : "";
//   } else if (colDef.type === "searchable") {
//     displayContent = colDef.displayValue?.(rowData) || value || "";
//   } else {
//     displayContent = value ?? "";
//   }

//   return (
//     <td
//       data-grid-row={row}
//       data-grid-col={col}
//       tabIndex={isActive ? 0 : -1}
//       className={`${cellClasses} px-2 py-[2px] cursor-default truncate`}
//       onMouseDown={handleMouseDown}
//       onMouseEnter={handleMouseEnter}
//     >
//       {displayContent}
//     </td>
//   );
// }

// const GridCell = memo(GridCellInner);
// export default GridCell;






"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Maximize2 } from "lucide-react";

import SearchableCell from "./editors/SearchableCell";
import NumberCell from "./editors/NumberCell";
import TextCell from "./editors/TextCell";
import ExpandableTextCell from "./editors/ExpandableTextCell";

import {
  formatAmount,
  formatQtyDisplay,
} from "@/helper/numberFormatter";

import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
} from "@/components/ui/tooltip";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { Button } from "@/components/ui/button";


/* --------------------------------------------------
   Reusable readonly text with tooltip and expand icon
-------------------------------------------------- */

function ExpandableDisplayCell({ value, onOpenModal }) {
  const textRef = useRef(null);
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const el = textRef.current;
    if (!el) return;

    const checkOverflow = () => {
      setOverflows(el.scrollWidth > el.clientWidth + 1);
    };

    checkOverflow();

    const observer = new ResizeObserver(checkOverflow);
    observer.observe(el);

    return () => observer.disconnect();
  }, [value]);

  return (
    <div className="flex items-center gap-1 px-2 py-[2px] min-w-0 w-full">

      {/* Text and custom tooltip */}
      <TooltipProvider delayDuration={200}>
        <Tooltip>
          <TooltipTrigger asChild>
            <div
              ref={textRef}
              className="truncate flex-1 min-w-0 cursor-default"
              onMouseDown={(e) => e.stopPropagation()}
            >
              {value || ""}
            </div>
          </TooltipTrigger>

          {overflows && (
            <TooltipContent
              side="top"
              sideOffset={5}
              className="z-[999999] max-w-[350px] whitespace-pre-wrap break-words"
            >
              {value}
            </TooltipContent>
          )}
        </Tooltip>
      </TooltipProvider>

      {/* Expand icon */}
      {value && (
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onOpenModal?.();
          }}
          onClick={(e) => e.stopPropagation()}
          className="shrink-0 p-0.5 text-gray-400 hover:text-gray-700"
          title="Expand"
        >
          <Maximize2 className="w-3 h-3" />
        </button>
      )}
    </div>
  );
}


/* --------------------------------------------------
   Grid Cell
-------------------------------------------------- */

function GridCellInner({
  colDef,
  row,
  col,
  value,
  rowData,
  isEditing,
  isActive,
  isSelected,
  disabled,
  onCellMouseDown,
  onCellMouseEnter,
  onStartEdit,
  onChange,
  onCommit,
  onCancel,
  initialKey,
}) {
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewModalValue, setViewModalValue] = useState("");

  const handleMouseDown = useCallback(
    (e) => onCellMouseDown?.(row, col, e),
    [row, col, onCellMouseDown]
  );

  const handleMouseEnter = useCallback(
    () => onCellMouseEnter?.(row, col),
    [row, col, onCellMouseEnter]
  );


  /* --------------------------------------------------
     Cell classes
  -------------------------------------------------- */

  const cellClasses = [
    "border border-[#b5b5b5] text-[13px]",

    colDef.type === "serial"
      ? "px-2 py-[2px] text-center bg-[#f7f7f7]"
      : "px-0 py-0",

    colDef.type === "action"
      ? "px-2 py-[2px] text-center"
      : "",

    colDef.align === "right"
      ? "text-right"
      : colDef.align === "center"
        ? "text-center"
        : "text-left",

    isActive ? "erp-grid-active-cell" : "",

    isSelected ? "!bg-blue-100" : "",

    colDef.editable === false &&
    colDef.type !== "serial" &&
    colDef.type !== "action"
      ? "bg-[#edf8ed]"
      : "",

    colDef.className || "",
  ]
    .filter(Boolean)
    .join(" ");


  /* --------------------------------------------------
     Serial number column
  -------------------------------------------------- */

  if (colDef.type === "serial") {
    return (
      <td
        data-grid-row={row}
        data-grid-col={col}
        className={cellClasses}
        onMouseDown={handleMouseDown}
        onMouseEnter={handleMouseEnter}
      >
        {row + 1}
      </td>
    );
  }


  /* --------------------------------------------------
     Action column
  -------------------------------------------------- */

  if (colDef.type === "action") {
    return (
      <td
        data-grid-row={row}
        data-grid-col={col}
        className={cellClasses}
        onMouseDown={handleMouseDown}
        onMouseEnter={handleMouseEnter}
      >
        {colDef.render?.(rowData, row)}
      </td>
    );
  }


  /* --------------------------------------------------
     Expandable text — display mode
  -------------------------------------------------- */

  if (colDef.type === "expandable" && !isEditing) {
    const canEditModal = !disabled;

    const handleModalSave = () => {
      onChange?.(viewModalValue);
      setViewModalOpen(false);
    };

    return (
      <td
        data-grid-row={row}
        data-grid-col={col}
        tabIndex={isActive ? 0 : -1}
        className={`${cellClasses} overflow-hidden cursor-default max-w-[200px]`}
        onMouseDown={handleMouseDown}
        onMouseEnter={handleMouseEnter}
      >
        <ExpandableDisplayCell
          value={value || ""}
          onOpenModal={() => {
            setViewModalValue(value || "");
            setViewModalOpen(true);
          }}
        />

        <Dialog
          open={viewModalOpen}
          onOpenChange={(open) => {
            if (!open) setViewModalOpen(false);
          }}
        >
          <DialogContent
            className="sm:max-w-lg"
            onPointerDownOutside={(e) => {
              if (canEditModal) e.preventDefault();
            }}
          >
            <DialogHeader>
              <DialogTitle>
                {colDef.header || "Text"}
              </DialogTitle>
            </DialogHeader>

            {canEditModal ? (
              <>
                <textarea
                  value={viewModalValue}
                  onChange={(e) => setViewModalValue(e.target.value)}
                  onKeyDown={(e) => {
                    e.stopPropagation();

                    if (e.key === "Escape") {
                      e.preventDefault();
                      setViewModalOpen(false);
                    } else if (
                      e.key === "Enter" &&
                      (e.ctrlKey || e.metaKey)
                    ) {
                      e.preventDefault();
                      handleModalSave();
                    }
                  }}
                  placeholder={colDef.placeholder || "Enter text..."}
                  rows={8}
                  className="w-full border border-gray-300 rounded px-3 py-2 text-sm resize-none focus:outline-none focus:ring-1 focus:ring-blue-400"
                  autoFocus
                />

                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-400">
                    {viewModalValue.length} characters &middot; Ctrl+Enter to save
                  </span>

                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setViewModalOpen(false)}
                    >
                      Cancel
                    </Button>

                    <Button
                      size="sm"
                      onClick={handleModalSave}
                    >
                      Save
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="whitespace-pre-wrap text-sm text-gray-700 max-h-[400px] overflow-y-auto px-1">
                {value || (
                  <span className="text-gray-400 italic">
                    Empty
                  </span>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </td>
    );
  }


  /* --------------------------------------------------
     Expandable text — edit mode
  -------------------------------------------------- */

  if (
    colDef.type === "expandable" &&
    isEditing &&
    !disabled &&
    colDef.editable !== false
  ) {
    return (
      <td
        data-grid-row={row}
        data-grid-col={col}
        className={`${cellClasses} p-0 align-top max-w-[200px]`}
        tabIndex={-1}
        onMouseDown={handleMouseDown}
        onMouseEnter={handleMouseEnter}
      >
        <ExpandableTextCell
          value={value || ""}
          onChange={(v) => onChange?.(v)}
          onCommit={onCommit}
          onCancel={onCancel}
          initialKey={initialKey}
          title={colDef.header || "Text"}
          placeholder={colDef.placeholder || "Enter text..."}
        />
      </td>
    );
  }


  /* --------------------------------------------------
     Editing mode — non-expandable cells
  -------------------------------------------------- */

  if (isEditing && !disabled && colDef.editable !== false) {
    let editor;

    switch (colDef.type) {

      case "searchable":
        editor = (
          <SearchableCell
            options={colDef.options || []}
            value={value}
            onChange={(val, item) => onChange?.(val, item)}
            onCommit={onCommit}
            onCancel={onCancel}
            searchKeys={colDef.searchKeys || []}
            labelKey={colDef.labelKey || "label"}
            valueKey={colDef.valueKey || "value"}
            placeholder={colDef.placeholder || "Search..."}
            initialKey={initialKey}
            displayValue={
              colDef.displayValue?.(rowData) || value || ""
            }
          />
        );
        break;

      case "amount":
        editor = (
          <NumberCell
            value={value}
            onChange={(v) => onChange?.(v)}
            onCommit={onCommit}
            onCancel={onCancel}
            decimals={2}
            align="right"
            initialKey={initialKey}
          />
        );
        break;

      case "qty":
        editor = (
          <NumberCell
            value={value}
            onChange={(v) => onChange?.(v)}
            onCommit={onCommit}
            onCancel={onCancel}
            decimals={3}
            align="right"
            initialKey={initialKey}
          />
        );
        break;

      case "gst":
        editor = (
          <NumberCell
            value={value}
            onChange={(v) => onChange?.(v)}
            onCommit={onCommit}
            onCancel={onCancel}
            decimals={2}
            align="right"
            initialKey={initialKey}
          />
        );
        break;

      case "number":
        editor = (
          <NumberCell
            value={value}
            onChange={(v) => onChange?.(v)}
            onCommit={onCommit}
            onCancel={onCancel}
            decimals={colDef.decimals ?? 2}
            align={colDef.align || "right"}
            initialKey={initialKey}
          />
        );
        break;

      default:
        editor = (
          <TextCell
            value={value}
            onChange={(v) => onChange?.(v)}
            onCommit={onCommit}
            onCancel={onCancel}
            initialKey={initialKey}
          />
        );
    }

    return (
      <td
        data-grid-row={row}
        data-grid-col={col}
        className={`${cellClasses} p-0`}
        tabIndex={-1}
        onMouseDown={handleMouseDown}
        onMouseEnter={handleMouseEnter}
      >
        {editor}
      </td>
    );
  }


  /* --------------------------------------------------
     Display mode
  -------------------------------------------------- */

  let displayContent;

  if (colDef.render) {
    displayContent = colDef.render(rowData, row);
  } else if (colDef.type === "amount") {
    displayContent = value ? formatAmount(value) : "";
  } else if (colDef.type === "qty") {
    displayContent = value ? formatQtyDisplay(value) : "";
  } else if (colDef.type === "gst") {
    displayContent = value ? formatAmount(value) : "";
  } else if (colDef.type === "searchable") {
    displayContent =
      colDef.displayValue?.(rowData) || value || "";
  } else {
    displayContent = value ?? "";
  }


  /* --------------------------------------------------
     Readonly searchable cell — tooltip + expand modal
  -------------------------------------------------- */

  const isReadonlySearchable =
    colDef.type === "searchable" && !colDef.render;

  return (
    <td
      data-grid-row={row}
      data-grid-col={col}
      tabIndex={isActive ? 0 : -1}
      className={`${cellClasses} px-2 py-[2px] cursor-default min-w-0`}
      onMouseDown={handleMouseDown}
      onMouseEnter={handleMouseEnter}
    >
      {isReadonlySearchable ? (
        <>
          <ExpandableDisplayCell
            value={String(displayContent ?? "")}
            onOpenModal={() => {
              setViewModalValue(String(displayContent ?? ""));
              setViewModalOpen(true);
            }}
          />

          <Dialog
            open={viewModalOpen}
            onOpenChange={setViewModalOpen}
          >
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>
                  {colDef.header || "Full Text"}
                </DialogTitle>
              </DialogHeader>

              <div className="max-h-[400px] overflow-y-auto whitespace-pre-wrap break-words px-1 text-sm text-gray-700">
                {viewModalValue || (
                  <span className="text-gray-400 italic">
                    Empty
                  </span>
                )}
              </div>
            </DialogContent>
          </Dialog>
        </>
      ) : (
        displayContent
      )}
    </td>
  );
}


const GridCell = memo(GridCellInner);

export default GridCell;
