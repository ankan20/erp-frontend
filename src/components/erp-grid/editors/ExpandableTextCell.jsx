// "use client";

// import { useEffect, useRef, useState } from "react";
// import { Maximize2 } from "lucide-react";
// import {
//   Dialog,
//   DialogContent,
//   DialogHeader,
//   DialogTitle,
//   DialogFooter,
// } from "@/components/ui/dialog";
// import { Button } from "@/components/ui/button";

// export default function ExpandableTextCell({
//   value,
//   onChange,
//   onCommit,
//   onCancel,
//   disabled = false,
//   initialKey = "",
//   title = "Text",
//   placeholder = "Enter text...",
// }) {
//   const hasInitialKey = initialKey !== undefined && initialKey !== null && initialKey !== "";
//   const [localValue, setLocalValue] = useState(
//     hasInitialKey ? initialKey : value ?? ""
//   );
//   const [modalOpen, setModalOpen] = useState(false);
//   const [modalValue, setModalValue] = useState("");
//   const textareaRef = useRef(null);
//   const committedRef = useRef(false);

//    const autoResize = () => {
//     const el = textareaRef.current;
//     if (!el) return;
//     el.style.height = "auto";
//     el.style.height = Math.min(el.scrollHeight, 72) + "px";
//   };

//   useEffect(() => {
//     if (!modalOpen) {
//       textareaRef.current?.focus();
//       if (!hasInitialKey) {
//         textareaRef.current?.select();
//       }
//       autoResize();
//     }
//   }, []);

 

//   const handleChange = (e) => {
//     setLocalValue(e.target.value);
//     onChange?.(e.target.value);
//     autoResize();
//   };

//   const handleKeyDown = (e) => {
//     switch (e.key) {
//       case "Escape":
//         e.preventDefault();
//         e.stopPropagation();
//         committedRef.current = true;
//         onCancel?.();
//         return;
//       case "Tab":
//         e.preventDefault();
//         committedRef.current = true;
//         onCommit?.(localValue);
//         return;
//       case "Enter":
//         if (e.ctrlKey || e.metaKey) {
//           e.preventDefault();
//           e.stopPropagation();
//           committedRef.current = true;
//           onCommit?.(localValue);
//           return;
//         }
//         e.stopPropagation();
//         requestAnimationFrame(autoResize);
//         return;
//     }
//   };

//   const openModal = (e) => {
//     e?.stopPropagation();
//     setModalValue(localValue);
//     setModalOpen(true);
//   };

//   const handleModalSave = () => {
//     setLocalValue(modalValue);
//     onChange?.(modalValue);
//     setModalOpen(false);
//     requestAnimationFrame(() => {
//       textareaRef.current?.focus();
//       autoResize();
//     });
//   };

//   const handleModalClose = () => {
//     setModalOpen(false);
//     requestAnimationFrame(() => textareaRef.current?.focus());
//   };

//   if (disabled) return null;

//   return (
//     <>
//       <div className="relative w-full flex items-start">
//         <textarea
//           ref={textareaRef}
//           value={localValue}
//           onChange={handleChange}
//           onKeyDown={handleKeyDown}
//           onBlur={(e) => {
//             if (modalOpen) return;
//             if (e.relatedTarget?.closest("[data-expandable-modal]")) return;
//             if (!committedRef.current) {
//               onCommit?.(localValue);
//             }
//           }}
//           placeholder={placeholder}
//           rows={1}
//           className="w-full bg-transparent outline-none text-[13px] px-1 py-[2px] resize-none overflow-y-auto"
//           style={{ maxHeight: 72, minHeight: 24 }}
//         />
//         <button
//           type="button"
//           data-expandable-modal="true"
//           onMouseDown={(e) => e.preventDefault()}
//           onClick={openModal}
//           className="absolute top-0 right-0 p-0.5 text-gray-400 hover:text-gray-600"
//           title="Expand"
//         >
//           <Maximize2 className="w-3 h-3" />
//         </button>
//       </div>

//       <Dialog open={modalOpen} onOpenChange={(open) => !open && handleModalClose()}>
//         <DialogContent className="sm:max-w-lg" onPointerDownOutside={(e) => e.preventDefault()}>
//           <DialogHeader>
//             <DialogTitle>{title}</DialogTitle>
//           </DialogHeader>
//           <textarea
//             value={modalValue}
//             onChange={(e) => setModalValue(e.target.value)}
//             onKeyDown={(e) => {
//               e.stopPropagation();
//               if (e.key === "Escape") {
//                 e.preventDefault();
//                 handleModalClose();
//               } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
//                 e.preventDefault();
//                 handleModalSave();
//               }
//             }}
//             placeholder={placeholder}
//             rows={8}
//             className="w-full border border-gray-300 rounded px-3 py-2 text-sm resize-none focus:outline-none focus:ring-1 focus:ring-blue-400"
//             autoFocus
//           />
//           <div className="text-right text-xs text-gray-400">
//             {modalValue.length} characters
//           </div>
//           <DialogFooter>
//             <Button variant="outline" size="sm" onClick={handleModalClose}>
//               Cancel
//             </Button>
//             <Button size="sm" onClick={handleModalSave}>
//               Save
//             </Button>
//           </DialogFooter>
//         </DialogContent>
//       </Dialog>
//     </>
//   );
// }





"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export default function ExpandableTextCell({
  value,
  onChange,
  onCommit,
  onCancel,
  disabled = false,
  initialKey = "",
  title = "Text",
  placeholder = "Enter text...",
}) {
  const [localValue, setLocalValue] = useState(
    `${value ?? ""}${initialKey ?? ""}`
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [modalValue, setModalValue] = useState("");

  const textareaRef = useRef(null);
  const committedRef = useRef(false);

  const autoResize = () => {
    const el = textareaRef.current;
    if (!el) return;

    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 72) + "px";
  };

  // Focus textarea and position cursor at the end.
  useEffect(() => {
    if (modalOpen) return;

    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.focus();

    requestAnimationFrame(() => {
      autoResize();

      const position = textarea.value.length;
      textarea.setSelectionRange(position, position);
    });
  }, []);

  const focusAtEnd = () => {
    requestAnimationFrame(() => {
      const textarea = textareaRef.current;
      if (!textarea) return;

      textarea.focus();
      autoResize();

      const position = textarea.value.length;
      textarea.setSelectionRange(position, position);
    });
  };

  const handleChange = (e) => {
    const nextValue = e.target.value;

    setLocalValue(nextValue);
    onChange?.(nextValue);

    autoResize();
  };

  const handleCancel = () => {
    if (committedRef.current) return;

    committedRef.current = true;
    onCancel?.();
  };

  const handleCommit = () => {
    if (committedRef.current) return;

    committedRef.current = true;
    onCommit?.(localValue);
  };

  const handleKeyDown = (e) => {
    switch (e.key) {
      case "Escape":
        e.preventDefault();
        e.stopPropagation();
        handleCancel();
        return;

      case "Tab":
        e.preventDefault();
        e.stopPropagation();
        handleCommit();
        return;

      case "Enter":
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          e.stopPropagation();
          handleCommit();
          return;
        }

        // Allow normal multiline Enter.
        e.stopPropagation();
        requestAnimationFrame(autoResize);
        return;

      default:
        return;
    }
  };

  const openModal = (e) => {
    e?.stopPropagation();

    setModalValue(localValue);
    setModalOpen(true);
  };

  const handleModalSave = () => {
    setLocalValue(modalValue);
    onChange?.(modalValue);

    setModalOpen(false);
    focusAtEnd();
  };

  const handleModalClose = () => {
    setModalOpen(false);
    focusAtEnd();
  };

  if (disabled) return null;

  return (
    <>
      <div className="relative w-full flex items-start">
        <textarea
          ref={textareaRef}
          value={localValue}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onBlur={(e) => {
            if (modalOpen) return;

            if (e.relatedTarget?.closest("[data-expandable-modal]")) {
              return;
            }

            if (!committedRef.current) {
              handleCommit();
            }
          }}
          placeholder={placeholder}
          rows={1}
          className="w-full bg-transparent outline-none text-[13px] px-1 py-[2px] resize-none overflow-y-auto"
          style={{ maxHeight: 72, minHeight: 24 }}
        />

        <button
          type="button"
          data-expandable-modal="true"
          onMouseDown={(e) => e.preventDefault()}
          onClick={openModal}
          className="absolute top-0 right-0 p-0.5 text-gray-400 hover:text-gray-600"
          title="Expand"
        >
          <Maximize2 className="w-3 h-3" />
        </button>
      </div>

      <Dialog
        open={modalOpen}
        onOpenChange={(open) => {
          if (!open) handleModalClose();
        }}
      >
        <DialogContent
          className="sm:max-w-lg"
          onPointerDownOutside={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>

          <textarea
            value={modalValue}
            onChange={(e) => setModalValue(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();

              if (e.key === "Escape") {
                e.preventDefault();
                handleModalClose();
              } else if (
                e.key === "Enter" &&
                (e.ctrlKey || e.metaKey)
              ) {
                e.preventDefault();
                handleModalSave();
              }
            }}
            placeholder={placeholder}
            rows={8}
            className="w-full border border-gray-300 rounded px-3 py-2 text-sm resize-none focus:outline-none focus:ring-1 focus:ring-blue-400"
            autoFocus
          />

          <div className="text-right text-xs text-gray-400">
            {modalValue.length} characters
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={handleModalClose}
            >
              Cancel
            </Button>

            <Button size="sm" onClick={handleModalSave}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
