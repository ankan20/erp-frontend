// "use client";

// import { useEffect, useMemo, useRef, useState } from "react";

// const getFixedContainer = (el) => {
//   let node = el?.parentElement;
//   while (node && node !== document.body) {
//     const st = window.getComputedStyle(node);
//     if (
//       (st.transform && st.transform !== "none") ||
//       (st.translate && st.translate !== "none") ||
//       (st.scale && st.scale !== "none") ||
//       (st.rotate && st.rotate !== "none") ||
//       (st.perspective && st.perspective !== "none") ||
//       (st.filter && st.filter !== "none") ||
//       (st.backdropFilter && st.backdropFilter !== "none") ||
//       /paint|layout|strict|content/.test(st.contain || "")
//     ) {
//       return node;
//     }
//     node = node.parentElement;
//   }
//   return null;
// };

// export default function SearchableCell({
//   options = [],
//   value,
//   onChange,
//   onCommit,
//   onCancel,
//   disabled = false,
//   placeholder = "Type to search...",
//   searchKeys = [],
//   labelKey = "label",
//   valueKey = "value",
//   initialKey = "",
//   displayValue = "",
// }) {
//   const hasInitialKey = initialKey !== undefined && initialKey !== null && initialKey !== "";
//   const [search, setSearch] = useState(hasInitialKey ? initialKey : displayValue || "");
//   const [open, setOpen] = useState(hasInitialKey && initialKey.trim().length > 0);
//   const [dropdownStyle, setDropdownStyle] = useState({});
//   const [highlightIdx, setHighlightIdx] = useState(0);
//   const selectedRef = useRef(false);
//   const committedRef = useRef(false);

//   const inputRef = useRef(null);
//   const wrapperRef = useRef(null);
//   const listRef = useRef(null);

//   useEffect(() => {
//     inputRef.current?.focus();
//     if (!hasInitialKey) {
//       inputRef.current?.select();
//     }
//   }, []);

//   useEffect(() => {
//     if (!open || !wrapperRef.current) return;
//     const rect = wrapperRef.current.getBoundingClientRect();
//     const spaceBelow = window.innerHeight - rect.bottom - 4;
//     const spaceAbove = rect.top - 4;
//     const goUp = spaceBelow < 120 && spaceAbove > spaceBelow;
//     const dropdownWidth = Math.max(rect.width, 200);
//     const clampedLeft = Math.min(rect.left, window.innerWidth - dropdownWidth - 8);

//     const container = getFixedContainer(wrapperRef.current);
//     const cRect = container ? container.getBoundingClientRect() : null;
//     const offsetX = cRect ? cRect.left : 0;
//     const offsetY = cRect ? cRect.top : 0;
//     const bottomEdge = cRect ? cRect.bottom : window.innerHeight;

//     const base = {
//       position: "fixed",
//       left: Math.max(0, clampedLeft) - offsetX,
//       width: dropdownWidth,
//       zIndex: 999999,
//     };

//     if (goUp) {
//       setDropdownStyle({
//         ...base,
//         bottom: bottomEdge - rect.top + 2,
//         maxHeight: Math.min(spaceAbove, 240),
//       });
//     } else {
//       setDropdownStyle({
//         ...base,
//         top: rect.bottom + 2 - offsetY,
//         maxHeight: Math.min(spaceBelow, 240),
//       });
//     }
//   }, [open, search]);

//   const filtered = useMemo(() => {
//     if (!search.trim()) return options;
//     const q = search.toLowerCase();
//     return options.filter((item) =>
//       searchKeys.some((key) =>
//         String(item[key] || "").toLowerCase().includes(q)
//       )
//     );
//   }, [search, options, searchKeys]);

//   useEffect(() => {
//     setHighlightIdx(0);
//   }, [filtered.length]);

//   useEffect(() => {
//     if (listRef.current && highlightIdx >= 0) {
//       const el = listRef.current.children[highlightIdx];
//       el?.scrollIntoView?.({ block: "nearest" });
//     }
//   }, [highlightIdx]);

//   const handleSelect = (item) => {
//     selectedRef.current = true;
//     onChange(item[valueKey], item);
//     setSearch(
//       Array.isArray(labelKey)
//         ? labelKey.map((k) => item[k]).filter(Boolean).join(" : ")
//         : item[labelKey] || ""
//     );
//     setOpen(false);
//   };

//   const handleCommitOrRevert = () => {
//     if (committedRef.current) return;
//     committedRef.current = true;
//     if (!selectedRef.current) {
//       onCancel?.();
//     } else {
//       onCommit?.();
//     }
//   };

//   const handleKeyDown = (e) => {
//     switch (e.key) {
//       case "ArrowDown":
//         if (open && filtered.length > 0) {
//           e.preventDefault();
//           e.stopPropagation();
//           setHighlightIdx((i) => Math.min(i + 1, filtered.length - 1));
//         }
//         return;
//       case "ArrowUp":
//         if (open && filtered.length > 0) {
//           e.preventDefault();
//           e.stopPropagation();
//           setHighlightIdx((i) => Math.max(i - 1, 0));
//         }
//         return;
//       case "Enter":
//         e.preventDefault();
//         e.stopPropagation();
//         if (open && filtered[highlightIdx]) {
//           handleSelect(filtered[highlightIdx]);
//           committedRef.current = true;
//           onCommit?.();
//         } else {
//           handleCommitOrRevert();
//         }
//         return;
//       case "Escape":
//         e.preventDefault();
//         e.stopPropagation();
//         setOpen(false);
//         committedRef.current = true;
//         onCancel?.();
//         return;
//       case "Tab":
//         e.preventDefault();
//         if (open && filtered[highlightIdx]) {
//           handleSelect(filtered[highlightIdx]);
//           committedRef.current = true;
//           onCommit?.();
//         } else {
//           handleCommitOrRevert();
//         }
//         return;
//     }
//   };

//   if (disabled) {
//     return (
//       <span className="block truncate text-[13px] px-1">
//         {displayValue || ""}
//       </span>
//     );
//   }

//   return (
//     <div ref={wrapperRef} className="relative w-full">
//       <input
//         ref={inputRef}
//         type="text"
//         value={search}
//         onChange={(e) => {
//           const val = e.target.value;
//           setSearch(val);
//           if (val.trim().length > 0) {
//             setOpen(true);
//           } else {
//             setOpen(false);
//           }
//         }}
//         onKeyDown={handleKeyDown}
//         onBlur={() => {
//           setTimeout(() => {
//             setOpen(false);
//             if (!committedRef.current) {
//               handleCommitOrRevert();
//             }
//           }, 150);
//         }}
//         placeholder={placeholder}
//         className="w-full h-full bg-transparent outline-none text-[13px] px-1"
//       />

//       {open && filtered.length > 0 && (
//         <div
//           ref={listRef}
//           className="border border-[#8f8f8f] rounded-sm bg-white shadow-xl overflow-y-auto"
//           style={dropdownStyle}
//         >
//           {filtered.map((item, idx) => {
//             const label = Array.isArray(labelKey)
//               ? labelKey.map((k) => item[k]).filter(Boolean).join(" : ")
//               : item[labelKey];
//             const isHighlighted = idx === highlightIdx;
//             const isSelected = String(item[valueKey]) === String(value);

//             return (
//               <button
//                 type="button"
//                 key={idx}
//                 onMouseDown={(e) => e.preventDefault()}
//                 onClick={() => {
//                   handleSelect(item);
//                   committedRef.current = true;
//                   onCommit?.();
//                 }}
//                 onMouseEnter={() => setHighlightIdx(idx)}
//                 className={`
//                   w-full text-left px-3 py-1.5 text-[13px] border-b border-gray-100
//                   ${isHighlighted ? "bg-[#d6e6f2]" : isSelected ? "bg-[#edf8ed]" : "bg-white"}
//                 `}
//               >
//                 {label}
//               </button>
//             );
//           })}
//         </div>
//       )}

//       {open && filtered.length === 0 && search.trim() && (
//         <div
//           className="border border-[#8f8f8f] rounded-sm bg-white shadow-xl overflow-hidden"
//           style={dropdownStyle}
//         >
//           <div className="px-3 py-2 text-[13px] text-gray-500">No matches</div>
//         </div>
//       )}
//     </div>
//   );
// }




"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Maximize2, X } from "lucide-react";

const getFixedContainer = (el) => {
  let node = el?.parentElement;

  while (node && node !== document.body) {
    const st = window.getComputedStyle(node);

    if (
      (st.transform && st.transform !== "none") ||
      (st.translate && st.translate !== "none") ||
      (st.scale && st.scale !== "none") ||
      (st.rotate && st.rotate !== "none") ||
      (st.perspective && st.perspective !== "none") ||
      (st.filter && st.filter !== "none") ||
      (st.backdropFilter && st.backdropFilter !== "none") ||
      /paint|layout|strict|content/.test(st.contain || "")
    ) {
      return node;
    }

    node = node.parentElement;
  }

  return null;
};

export default function SearchableCell({
  options = [],
  value,
  onChange,
  onCommit,
  onCancel,
  disabled = false,
  placeholder = "Type to search...",
  searchKeys = [],
  labelKey = "label",
  valueKey = "value",
  initialKey = "",
  displayValue = "",
}) {
  const hasInitialKey =
    initialKey !== undefined &&
    initialKey !== null &&
    initialKey !== "";

  const [search, setSearch] = useState(
    hasInitialKey ? initialKey : displayValue || ""
  );

  const [open, setOpen] = useState(
    hasInitialKey && initialKey.trim().length > 0
  );

  const [dropdownStyle, setDropdownStyle] = useState({});
  const [highlightIdx, setHighlightIdx] = useState(0);
  const [showFullText, setShowFullText] = useState(false);

  const selectedRef = useRef(false);
  const committedRef = useRef(false);

  const inputRef = useRef(null);
  const wrapperRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;

    input.focus();

    // Keep the caret at the end instead of selecting all text.
    requestAnimationFrame(() => {
      const position = input.value.length;
      input.setSelectionRange(position, position);
    });
  }, []);

  useEffect(() => {
    if (!open || !wrapperRef.current) return;

    const rect = wrapperRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 4;
    const spaceAbove = rect.top - 4;
    const goUp = spaceBelow < 120 && spaceAbove > spaceBelow;

    const dropdownWidth = Math.max(rect.width, 200);
    const clampedLeft = Math.min(
      rect.left,
      window.innerWidth - dropdownWidth - 8
    );

    const container = getFixedContainer(wrapperRef.current);
    const cRect = container ? container.getBoundingClientRect() : null;

    const offsetX = cRect ? cRect.left : 0;
    const offsetY = cRect ? cRect.top : 0;
    const bottomEdge = cRect ? cRect.bottom : window.innerHeight;

    const base = {
      position: "fixed",
      left: Math.max(0, clampedLeft) - offsetX,
      width: dropdownWidth,
      zIndex: 999999,
    };

    if (goUp) {
      setDropdownStyle({
        ...base,
        bottom: bottomEdge - rect.top + 2,
        maxHeight: Math.min(spaceAbove, 240),
      });
    } else {
      setDropdownStyle({
        ...base,
        top: rect.bottom + 2 - offsetY,
        maxHeight: Math.min(spaceBelow, 240),
      });
    }
  }, [open, search]);

  const filtered = useMemo(() => {
    if (!search.trim()) return options;

    const q = search.toLowerCase();

    return options.filter((item) =>
      searchKeys.some((key) =>
        String(item[key] || "").toLowerCase().includes(q)
      )
    );
  }, [search, options, searchKeys]);

  useEffect(() => {
    setHighlightIdx(0);
  }, [filtered.length]);

  useEffect(() => {
    if (listRef.current && highlightIdx >= 0) {
      const el = listRef.current.children[highlightIdx];
      el?.scrollIntoView?.({ block: "nearest" });
    }
  }, [highlightIdx]);

  const handleSelect = (item) => {
    selectedRef.current = true;

    onChange(item[valueKey], item);

    setSearch(
      Array.isArray(labelKey)
        ? labelKey.map((k) => item[k]).filter(Boolean).join(" : ")
        : item[labelKey] || ""
    );

    setOpen(false);
  };

  const handleCommitOrRevert = () => {
    if (committedRef.current) return;

    committedRef.current = true;

    if (!selectedRef.current) {
      onCancel?.();
    } else {
      onCommit?.();
    }
  };

  const handleKeyDown = (e) => {
    switch (e.key) {
      case "ArrowDown":
        if (open && filtered.length > 0) {
          e.preventDefault();
          e.stopPropagation();
          setHighlightIdx((i) => Math.min(i + 1, filtered.length - 1));
        }
        return;

      case "ArrowUp":
        if (open && filtered.length > 0) {
          e.preventDefault();
          e.stopPropagation();
          setHighlightIdx((i) => Math.max(i - 1, 0));
        }
        return;

      case "Enter":
        e.preventDefault();
        e.stopPropagation();

        if (open && filtered[highlightIdx]) {
          handleSelect(filtered[highlightIdx]);
          committedRef.current = true;
          onCommit?.();
        } else {
          handleCommitOrRevert();
        }
        return;

      case "Escape":
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        committedRef.current = true;
        onCancel?.();
        return;

      case "Tab":
        e.preventDefault();

        if (open && filtered[highlightIdx]) {
          handleSelect(filtered[highlightIdx]);
          committedRef.current = true;
          onCommit?.();
        } else {
          handleCommitOrRevert();
        }
        return;
    }
  };

  // READONLY MODE
  if (disabled) {
  return (
    <div className="flex items-center w-full min-w-0 gap-1 px-1">
      {/* Truncated text */}
      <span
        className="flex-1 min-w-0 truncate text-[13px]"
        title={displayValue || ""}
      >
        {displayValue || ""}
      </span>

      {/* Always-visible expand icon */}
      {displayValue && (
        <button
          type="button"
          tabIndex={-1}
          title="View full text"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            setShowFullText(true);
          }}
          className="shrink-0 p-1 text-gray-600 hover:text-blue-700 hover:bg-gray-100 rounded"
        >
          <Maximize2 size={14} />
        </button>
      )}

      {/* Full-text modal */}
      {showFullText && (
        <div
          className="fixed inset-0 z-[1000000] flex items-center justify-center bg-black/30 p-4"
          onMouseDown={(e) => {
            e.stopPropagation();
            setShowFullText(false);
          }}
        >
          <div
            className="w-full max-w-lg max-h-[80vh] overflow-hidden rounded-md border border-gray-300 bg-white shadow-xl"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b px-4 py-2">
              <span className="text-sm font-medium">Full Text</span>

              <button
                type="button"
                onClick={() => setShowFullText(false)}
                className="rounded p-1 text-gray-500 hover:bg-gray-100"
              >
                <X size={16} />
              </button>
            </div>

            <div className="max-h-[65vh] overflow-y-auto whitespace-pre-wrap break-words px-4 py-3 text-[13px] text-gray-800">
              {displayValue}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

  // EDITABLE MODE
  return (
    <div ref={wrapperRef} className="relative w-full min-w-0">
      <input
        ref={inputRef}
        type="text"
        value={search}
        onChange={(e) => {
          const val = e.target.value;
          setSearch(val);

          if (val.trim().length > 0) {
            setOpen(true);
          } else {
            setOpen(false);
          }
        }}
        onKeyDown={handleKeyDown}
        onBlur={() => {
          setTimeout(() => {
            setOpen(false);

            if (!committedRef.current) {
              handleCommitOrRevert();
            }
          }, 150);
        }}
        placeholder={placeholder}
        className="w-full h-full bg-transparent outline-none text-[13px] px-1"
      />

      {open && filtered.length > 0 && (
        <div
          ref={listRef}
          className="border border-[#8f8f8f] rounded-sm bg-white shadow-xl overflow-y-auto"
          style={dropdownStyle}
        >
          {filtered.map((item, idx) => {
            const label = Array.isArray(labelKey)
              ? labelKey.map((k) => item[k]).filter(Boolean).join(" : ")
              : item[labelKey];

            const isHighlighted = idx === highlightIdx;
            const isSelected =
              String(item[valueKey]) === String(value);

            return (
              <button
                type="button"
                key={idx}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  handleSelect(item);
                  committedRef.current = true;
                  onCommit?.();
                }}
                onMouseEnter={() => setHighlightIdx(idx)}
                className={`
                  w-full text-left px-3 py-1.5 text-[13px] border-b border-gray-100
                  ${
                    isHighlighted
                      ? "bg-[#d6e6f2]"
                      : isSelected
                        ? "bg-[#edf8ed]"
                        : "bg-white"
                  }
                `}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {open && filtered.length === 0 && search.trim() && (
        <div
          className="border border-[#8f8f8f] rounded-sm bg-white shadow-xl overflow-hidden"
          style={dropdownStyle}
        >
          <div className="px-3 py-2 text-[13px] text-gray-500">
            No matches
          </div>
        </div>
      )}
    </div>
  );
}

