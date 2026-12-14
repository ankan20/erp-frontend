// "use client";

// import { useEffect, useRef, useState } from "react";
// import { sanitizeDecimalInput } from "@/helper/numberFormatter";

// export default function NumberCell({
//   value,
//   onChange,
//   onCommit,
//   onCancel,
//   disabled = false,
//   decimals = 2,
//   initialKey = "",
//   align = "right",
// }) {
//   const hasInitialKey = initialKey !== undefined && initialKey !== null && initialKey !== "";
//   const [localValue, setLocalValue] = useState(
//     hasInitialKey ? initialKey : value ?? ""
//   );
//   const inputRef = useRef(null);
//   const committedRef = useRef(false);

//   useEffect(() => {
//     inputRef.current?.focus();
//     if (!hasInitialKey) {
//       inputRef.current?.select();
//     }
//   }, []);

//   const handleChange = (e) => {
//     const sanitized = sanitizeDecimalInput(e.target.value, decimals);
//     setLocalValue(sanitized);
//     onChange?.(sanitized);
//   };

//   const handleKeyDown = (e) => {
//     switch (e.key) {
//       case "Escape":
//         e.preventDefault();
//         e.stopPropagation();
//         committedRef.current = true;
//         onCancel?.();
//         return;
//       case "Enter":
//       case "Tab":
//         e.preventDefault();
//         committedRef.current = true;
//         onCommit?.(localValue);
//         return;
//       case "ArrowUp":
//       case "ArrowDown":
//         e.preventDefault();
//         e.stopPropagation();
//         committedRef.current = true;
//         onCommit?.(localValue);
//         return;
//     }
//   };

//   if (disabled) return null;

//   return (
//     <input
//       ref={inputRef}
//       type="text"
//       inputMode="decimal"
//       value={localValue}
//       onChange={handleChange}
//       onKeyDown={handleKeyDown}
//       onBlur={() => {
//         if (!committedRef.current) {
//           onCommit?.(localValue);
//         }
//       }}
//       className={`w-full h-full bg-transparent outline-none text-[13px] px-1 text-${align}`}
//     />
//   );
// }

"use client";

import { useEffect, useRef, useState } from "react";
import { sanitizeDecimalInput } from "@/helper/numberFormatter";

export default function NumberCell({
  value,
  onChange,
  onCommit,
  onCancel,
  disabled = false,
  decimals = 2,
  initialKey = "",
  align = "right",
}) {
  const [localValue, setLocalValue] = useState(
  sanitizeDecimalInput(
    `${value ?? ""}${initialKey ?? ""}`,
    decimals
  )
);
  const inputRef = useRef(null);
  const committedRef = useRef(false);

  useEffect(() => {
  const input = inputRef.current;
  if (!input) return;

  input.focus();

  requestAnimationFrame(() => {
    const position = input.value.length;
    input.setSelectionRange(position, position);
  });
}, []);

  const handleChange = (e) => {
    const sanitized = sanitizeDecimalInput(e.target.value, decimals);
    setLocalValue(sanitized);
    onChange?.(sanitized);
  };

  const handleKeyDown = (e) => {
    switch (e.key) {
      case "Escape":
        e.preventDefault();
        e.stopPropagation();
        committedRef.current = true;
        onCancel?.();
        return;
      case "Enter":
      case "Tab":
        e.preventDefault();
        committedRef.current = true;
        onCommit?.(localValue);
        return;
      case "ArrowUp":
      case "ArrowDown":
        e.preventDefault();
        e.stopPropagation();
        committedRef.current = true;
        onCommit?.(localValue);
        return;
    }
  };

  if (disabled) return null;

  return (
    <input
      ref={inputRef}
      type="text"
      inputMode="decimal"
      value={localValue}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      onBlur={() => {
        if (!committedRef.current) {
          onCommit?.(localValue);
        }
      }}
      className={`w-full h-full bg-transparent outline-none text-[13px] px-1 text-${align}`}
    />
  );
}

