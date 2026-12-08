"use client";

export default function HideZeroToggle({ checked, onChange }) {
  return (
    <label className="flex items-center gap-1.5 text-[11px] text-[#374151] shrink-0 self-start mt-1.5 cursor-pointer select-none">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="accent-[#1c3a5e]"
      />
      Hide zero rows
    </label>
  );
}
