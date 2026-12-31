// AMD-n tag of an order / bill line. `changed`: the amendment changed its qty / rate instead of adding it.
export function AmdBadge({ label, changed = false, className = "" }) {
  if (!label) return null;
  return (
    <span title={changed ? `Qty / rate changed by amendment ${label}` : `Added by amendment ${label}`}
      className={`inline-flex items-center whitespace-nowrap rounded px-1 py-[1px] text-[10px] font-semibold leading-none border align-middle ${changed ? "bg-amber-50 text-amber-800 border-amber-200" : "bg-purple-100 text-purple-700 border-purple-200"} ${className}`}>
      {label}
    </span>
  );
}
