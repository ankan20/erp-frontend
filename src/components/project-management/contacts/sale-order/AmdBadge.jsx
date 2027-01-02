// AMD-n tag of an order / bill line: the same colour everywhere. What the amendment did to the
// line ("Added", "Changed", "Deleted") is said in the tooltip.
export function AmdBadge({ label, action = "Added", className = "" }) {
  if (!label) return null;
  return (
    <span title={`${action} by amendment ${label}`}
      className={`inline-flex items-center whitespace-nowrap rounded px-1 py-[1px] text-[10px] font-semibold leading-none border align-middle bg-purple-100 text-purple-700 border-purple-200 ${className}`}>
      {label}
    </span>
  );
}
