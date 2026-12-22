"use client";

// Browser-like tabs drawn as one connected strip: S-curved sides, a softly waved top edge,
// alternating colours and no gap between neighbours. The open tab is taller and in the active colour;
// put the content in <WavyPanel> so the colour runs on into the opened view.

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export const WAVE = {
  odd: "#e8f0df", even: "#d6e6f2", active: "#7fc3d4", line: "#6f8796", activeLine: "#3f7f94",
};

const H = 38;          // strip height
const LOW = 6;         // closed tabs start this much lower
const SIDE = 9;        // half width of the S-curve between two tabs
const useIsoLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Closed outline of one tab from x0 to x1. */
function outline(x0, x1, top, first) {
  const a = x0 + (first ? 1 : SIDE), b = x1 - SIDE;
  const n = Math.max(2, Math.round((b - a) / 26)), w = (b - a) / n;
  let d = first ? `M${x0 + 1},${H} L${a},${top}` : `M${x0 - SIDE},${H} C${x0 + 2},${H} ${x0 - 2},${top} ${a},${top}`;
  for (let i = 0; i < n; i++) d += ` q${w / 2},${i % 2 ? 3 : -3} ${w},0`;
  return `${d} C${x1 + 2},${top} ${x1 - 2},${H} ${x1 + SIDE},${H}`;
}

export default function WavyTabs({ tabs, value, onChange, label = "Views" }) {
  const strip = useRef(null);
  const [box, setBox] = useState([]);              // [[left, right]] of every tab, measured

  const measure = useCallback(() => {
    const el = strip.current;
    if (!el) return;
    const next = [...el.querySelectorAll("[role=tab]")].map((b) => [b.offsetLeft, b.offsetLeft + b.offsetWidth]);
    setBox((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
  }, []);
  useIsoLayout(() => {
    measure();
    const ro = new ResizeObserver(measure);
    [...strip.current.querySelectorAll("[role=tab]")].forEach((b) => ro.observe(b));
    return () => ro.disconnect();
  }, [measure, tabs.map((t) => `${t.value}${t.label}${t.count ?? ""}`).join("|")]);

  const active = tabs.findIndex((t) => t.value === value);
  const onKey = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (Math.max(active, 0) + step + tabs.length) % tabs.length;
    onChange(tabs[next].value);
    strip.current.querySelectorAll("[role=tab]")[next]?.focus();
  };
  const ready = box.length === tabs.length;
  const width = ready ? box[box.length - 1][1] + SIDE + 1 : 0;
  const order = tabs.map((_, i) => i).filter((i) => i !== active).concat(active >= 0 ? [active] : []);   // open tab on top

  return (
    <div className="overflow-x-auto overflow-y-hidden">
      <div ref={strip} role="tablist" aria-label={label} onKeyDown={onKey} className="relative flex w-max" style={{ height: H, paddingRight: SIDE + 1 }}>
        {ready && (
          <svg aria-hidden width={width} height={H} className="absolute left-0 top-0 pointer-events-none">
            {order.map((i) => {
              const on = i === active;
              return <path key={tabs[i].value} d={outline(box[i][0], box[i][1], on ? 4 : LOW + 4, i === 0)} strokeWidth={on ? 1.8 : 1.2}
                fill={on ? WAVE.active : i % 2 ? WAVE.even : WAVE.odd} stroke={on ? WAVE.activeLine : WAVE.line} />;
            })}
          </svg>
        )}
        {tabs.map((t, i) => {
          const on = i === active;
          return (
            <button key={t.value} type="button" role="tab" aria-selected={on} tabIndex={on || (active < 0 && i === 0) ? 0 : -1}
              onClick={() => onChange(t.value)}
              className={`relative px-5 text-[13px] whitespace-nowrap text-black outline-none focus-visible:underline ${on ? "font-semibold pt-1" : "pt-2.5 hover:underline underline-offset-4"}`}>
              {t.label}
              {!!t.count && <span className="ml-1.5 inline-block min-w-[18px] rounded-sm bg-white/80 border border-black/20 px-1 text-[11px] text-center font-semibold">{t.count}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The opened view: a band in the active colour joins it to its tab. */
export function WavyPanel({ children, className = "" }) {
  return (
    <div role="tabpanel" className={`border border-t-[5px] bg-white p-2 ${className}`} style={{ borderColor: WAVE.activeLine, borderTopColor: WAVE.active }}>
      {children}
    </div>
  );
}

/** Same wave for a vertical menu: the lower edge of a row runs into the next one. fill = the row's own colour. */
export const waveEdge = (fill, line = WAVE.line) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='26' height='6'><path d='M0,0 V3 Q6.5,6.5 13,3 T26,3 V0 Z' fill='${fill}'/><path d='M0,3 Q6.5,6.5 13,3 T26,3' fill='none' stroke='${line}'/></svg>`)}")`;
