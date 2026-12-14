// "use client";

// import { useEffect, useRef, useState } from "react";

// export default function TextCell({
//   value,
//   onChange,
//   onCommit,
//   onCancel,
//   disabled = false,
//   initialKey = "",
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
//     setLocalValue(e.target.value);
//     onChange?.(e.target.value);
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
//     }
//   };

//   if (disabled) return null;

//   return (
//     <input
//       ref={inputRef}
//       type="text"
//       value={localValue}
//       onChange={handleChange}
//       onKeyDown={handleKeyDown}
//       onBlur={() => {
//         if (!committedRef.current) {
//           onCommit?.(localValue);
//         }
//       }}
//       className="w-full h-full bg-transparent outline-none text-[13px] px-1"
//     />
//   );
// }





"use client";

import { useEffect, useRef, useState } from "react";

export default function TextCell({
  value,
  onChange,
  onCommit,
  onCancel,
  disabled = false,
  initialKey = "",
}) {
  const originalValueRef = useRef(value ?? "");
  const inputRef = useRef(null);
  const committedRef = useRef(false);

  const [localValue, setLocalValue] = useState(
    `${value ?? ""}${initialKey ?? ""}`
  );

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;

    input.focus();

    const position = input.value.length;
    input.setSelectionRange(position, position);
  }, []);

  const handleChange = (e) => {
    const nextValue = e.target.value;
    setLocalValue(nextValue);
    onChange?.(nextValue);
  };

  const handleCancel = () => {
    if (committedRef.current) return;

    committedRef.current = true;
    setLocalValue(originalValueRef.current);
    onChange?.(originalValueRef.current);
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
        break;

      case "Enter":
      case "Tab":
        e.preventDefault();
        e.stopPropagation();
        handleCommit();
        break;
    }
  };

  if (disabled) return null;

  return (
    <input
      ref={inputRef}
      type="text"
      value={localValue}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      onBlur={handleCommit}
      className="w-full h-full bg-transparent outline-none text-[13px] px-1"
    />
  );
}
