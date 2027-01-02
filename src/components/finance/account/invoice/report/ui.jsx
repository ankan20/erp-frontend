"use client";

import Link from "next/link";

export const TH = "border border-white/20 px-2 py-1.5 font-semibold whitespace-nowrap";
export const TD = "border border-[#e2e2e2] px-2 py-1 align-top";
export const NUM = `${TD} text-right tabular-nums whitespace-nowrap`;
export const THEAD = "bg-[#144664] sticky top-0 z-10 text-white text-[12px]";

/** A document number that opens its page in a new tab, so the report stays as it is. */
export function DocLink({ href, children }) {
  if (!href || !children) return children || "—";
  return <Link href={href} target="_blank" onClick={(e) => e.stopPropagation()} className="font-medium text-blue-700 hover:underline">{children}</Link>;
}

/** A few choices on one line; the open one is filled. */
export function Choice({ label, value, options, onChange }) {
  return (
    <div role="group" aria-label={label} className="inline-flex overflow-hidden rounded-sm border border-[#8f8f8f] text-[12px]">
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}
          className={`cursor-pointer border-l border-[#8f8f8f] px-2.5 py-[3px] first:border-l-0 ${v === value ? "bg-[#144664] text-white" : "bg-white text-gray-700 hover:bg-[#e8f2ff]"}`}>{text}</button>
      ))}
    </div>
  );
}

/** Figures side by side, the last one is what the page is about. */
export function Figures({ items }) {
  return (
    <dl className="flex flex-wrap rounded-sm border border-gray-300 bg-white">
      {items.map(({ label, value, strong, title }) => (
        <div key={label} title={title} className={`min-w-[130px] flex-1 border-l border-gray-200 px-3 py-1.5 first:border-l-0 ${strong ? "bg-[#DCE8D2]" : ""}`}>
          <dt className="text-[11.5px] text-gray-600">{label}</dt>
          <dd className={`tabular-nums text-[15px] text-gray-900 ${strong ? "font-bold" : "font-semibold"}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
