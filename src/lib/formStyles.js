export const getInputClass = (
  hasError = false,
  disabled = false
) =>
  `h-[30px] text-sm rounded-sm border
   disabled:opacity-100
   disabled:text-black
   disabled:cursor-default
   placeholder:text-sm placeholder:font-normal
   ${
     hasError
       ? "has-error border-red-500 bg-red-50 focus-visible:ring-red-500"
       : disabled
       ? "border-[#7fa37f] bg-[#edf8ed] disabled:bg-[#edf8ed] disabled:text-gray-500"
       : "border-[#8f8f8f] bg-white"
   }`;


// Field label in the Project Management look ("Label  :" on the section's
// blue panel, thin line under the row) — used by every legacy form that
// imports labelClass, so they all match the PM forms (PMFormRow).
// The previous boxed label is kept as legacyLabelClass: switch back by
// renaming it here.
export const labelClass =
  "w-[250px] min-h-[30px] px-1 py-1 text-[13px] leading-tight text-[#1c3a5e] flex items-center justify-start gap-0.5 border-b border-[#c2cdd4] after:content-[':'] after:text-[#1c3a5e] after:ml-auto after:pl-1 after:shrink-0";

export const legacyLabelClass =
  "w-[250px] px-3 py-1 bg-[#d6e6f2] border border-[#6f7f8f] text-md rounded-sm";
  

export const activeLabelClass =
  "w-[250px] px-3 py-1 bg-[#6fd1e3] border border-[#2f8fa3] text-md rounded-sm";