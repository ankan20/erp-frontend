// AMD-n tag of an order / bill line. Every amendment has its own colour, by its number, so AMD-2 looks
// the same in the popup, the Items list and the bills. What the amendment did to the line ("Added",
// "Changed", "Deleted") is said in the tooltip. Neighbours are far apart; after AMD-10 they repeat.
const COLOURS = [
  { badge: "bg-purple-100 text-purple-800 border-purple-300",    line: "#9333ea", tint: "#f3e8ff" },
  { badge: "bg-orange-100 text-orange-800 border-orange-300",    line: "#ea580c", tint: "#ffedd5" },
  { badge: "bg-teal-100 text-teal-800 border-teal-300",          line: "#0d9488", tint: "#ccfbf1" },
  { badge: "bg-pink-100 text-pink-800 border-pink-300",          line: "#db2777", tint: "#fce7f3" },
  { badge: "bg-sky-100 text-sky-800 border-sky-300",             line: "#0284c7", tint: "#e0f2fe" },
  { badge: "bg-lime-100 text-lime-800 border-lime-400",          line: "#65a30d", tint: "#ecfccb" },
  { badge: "bg-indigo-100 text-indigo-800 border-indigo-300",    line: "#4f46e5", tint: "#e0e7ff" },
  { badge: "bg-yellow-100 text-yellow-800 border-yellow-400",    line: "#ca8a04", tint: "#fef9c3" },
  { badge: "bg-emerald-100 text-emerald-800 border-emerald-300", line: "#059669", tint: "#d1fae5" },
  { badge: "bg-stone-200 text-stone-800 border-stone-400",       line: "#57534e", tint: "#e7e5e4" },
];

/** "AMD-3" → its colours: { badge: classes, line, tint } */
export const amdColour = (label) => {
  const n = Number(String(label || "").replace(/\D/g, "")) || 1;
  return COLOURS[(n - 1) % COLOURS.length];
};

export function AmdBadge({ label, action = "Added", className = "" }) {
  if (!label) return null;
  return (
    <span title={`${action} by amendment ${label}`}
      className={`inline-flex items-center whitespace-nowrap rounded px-1 py-[1px] text-[10px] font-semibold leading-none border align-middle ${amdColour(label).badge} ${className}`}>
      {label}
    </span>
  );
}
