"use client";

/*
 * Reusable dashboard building blocks (plain SVG / Tailwind, no chart library).
 * First used by Gang Mobilization; built to be dropped into any report page.
 *
 *   <KpiCard label value unit sub tone meter />           headline number tile
 *   <ChartSection id title hint actions>…</ChartSection>   white card with heading
 *   <TabbedSection tabs value onChange />                   one card, several tabbed views (keeps pages short)
 *   <TrackBars rows selected onSelect />                    planned-vs-actual bars per row
 *   <SegmentBars rows legend selected onSelect renderCard columns /> stacked bars per row (e.g. done / pending / open), hover card
 *   <HoverCard content>trigger</HoverCard>                  floating panel on hover, pinned on click
 *   <ShareBar items selected onSelect />                    one stacked bar + clickable legend
 *   <DotTimeline lanes points />                            dots on a date axis, one lane per group
 *   <StatusPill label color />                              coloured status chip
 *   <FilterSelect label value options onChange allLabel />  compact filter dropdown
 *   <ChartLegend items />                                   swatch legend
 *   <EmptyState text />                                     muted "nothing here" block
 *
 * Colours are passed in as hex so each module keeps its own status palette.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

const fmtInt = (v) => (v == null || Number.isNaN(v) ? "—" : Number(v).toLocaleString("en-IN"));
export const fmtNumber = fmtInt;

const TONES = {
  blue:    { box: "bg-blue-50 border-blue-100",       num: "text-blue-700",    bar: "bg-blue-600" },
  emerald: { box: "bg-emerald-50 border-emerald-100", num: "text-emerald-700", bar: "bg-emerald-500" },
  amber:   { box: "bg-amber-50 border-amber-100",     num: "text-amber-700",   bar: "bg-amber-500" },
  red:     { box: "bg-red-50 border-red-100",         num: "text-red-600",     bar: "bg-red-500" },
  gray:    { box: "bg-white border-gray-200",         num: "text-gray-800",    bar: "bg-gray-500" },
};

// ─── KPI tile ────────────────────────────────────────────────────────────────
export function KpiCard({ id, label, value, unit, sub, tone = "gray", meter, loading = false, compact = false }) {
  const t = TONES[tone] || TONES.gray;
  return (
    <div id={id} className={`rounded-xl border flex flex-col min-w-0 ${compact ? "px-3 py-2 gap-0.5" : "px-4 py-3 gap-1"} ${t.box}`}
      title={compact && typeof sub === "string" ? `${label}: ${sub}` : undefined}>
      <p className={`${compact ? "text-[10px]" : "text-[11px]"} font-semibold uppercase tracking-wide text-gray-500 truncate`}>{label}</p>
      <p className={`${compact ? "text-lg leading-6" : "text-2xl leading-8"} font-bold tabular-nums ${t.num} ${loading ? "animate-pulse opacity-40" : ""}`}>
        {loading ? "—" : value}
        {unit && <span className="ml-1 text-xs font-medium text-gray-500">{unit}</span>}
      </p>
      {meter != null && (
        <div className="h-1.5 rounded-full bg-gray-200 overflow-hidden" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(meter)}>
          <div className={`h-full rounded-full ${t.bar}`} style={{ width: `${Math.max(0, Math.min(100, meter))}%` }} />
        </div>
      )}
      {sub && <p className={`${compact ? "text-[10px]" : "text-[11px]"} text-gray-500 truncate`} title={typeof sub === "string" ? sub : undefined}>{sub}</p>}
    </div>
  );
}

// ─── section card ───────────────────────────────────────────────────────────
/**
 * A card with tabs instead of one section per thing, so a page stays short.
 * tabs: [{ key, label, count, hint, actions, content }]; `value` / `onChange` control the open tab.
 * Only the open tab's content is rendered.
 */
export function TabbedSection({ id, tabs = [], value, onChange, className = "" }) {
  const cur = tabs.find((t) => t.key === value) || tabs[0];
  if (!cur) return null;
  return (
    <section id={id} className={`bg-white rounded-xl border border-gray-200 min-w-0 ${className}`}>
      <div className="flex flex-wrap items-center gap-x-1 gap-y-2 px-3 pt-2 border-b border-gray-100" role="tablist">
        {tabs.map((t) => {
          const on = t.key === cur.key;
          return (
            <button key={t.key} type="button" role="tab" aria-selected={on} onClick={() => onChange?.(t.key)}
              className={`relative px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${on ? "text-blue-700" : "text-gray-500 hover:text-gray-800"}`}>
              {t.label}
              {t.count != null && <span className={`text-[10px] px-1.5 rounded-full tabular-nums ${on ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-500"}`}>{fmtInt(t.count)}</span>}
              {on && <span className="absolute left-2 right-2 -bottom-px h-0.5 rounded-full bg-blue-600" />}
            </button>
          );
        })}
        {cur.actions && <div className="ml-auto pb-1">{cur.actions}</div>}
      </div>
      <div className="p-3">
        {cur.hint && <p className="text-[11px] text-gray-500 mb-2">{cur.hint}</p>}
        {cur.content}
      </div>
    </section>
  );
}

export function ChartSection({ id, title, hint, actions, children, className = "" }) {
  return (
    <section id={id} className={`bg-white rounded-xl border border-gray-200 p-4 min-w-0 ${className}`} aria-label={title}>
      <header className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-gray-800">{title}</h2>
          {hint && <p className="text-[11px] text-gray-500 mt-0.5">{hint}</p>}
        </div>
        {actions}
      </header>
      {children}
    </section>
  );
}

export function EmptyState({ text = "Nothing to show" }) {
  return <p className="py-10 text-center text-xs text-gray-400">{text}</p>;
}

export function StatusPill({ label, color = "#9ca3af" }) {
  if (!label) return <span className="text-gray-300">—</span>;
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] px-2 py-0.5 rounded-full border font-medium whitespace-nowrap"
      style={{ color, borderColor: `${color}55`, background: `${color}14` }}>
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: color }} />
      {label}
    </span>
  );
}

export function ChartLegend({ items = [] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1" aria-label="Legend">
      {items.map((l) => (
        <li key={l.label} className="inline-flex items-center gap-1.5 text-[11px] text-gray-600">
          <span className="w-2.5 h-2.5 rounded-sm" style={{ background: l.color }} aria-hidden />
          {l.label}
        </li>
      ))}
    </ul>
  );
}

export function FilterSelect({ label, value, options = [], onChange, allLabel = "All" }) {
  return (
    <label className="flex flex-col gap-1 min-w-40 flex-1 sm:flex-none">
      <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-500">{label}</span>
      <select value={value || ""} onChange={(e) => onChange(e.target.value || "")} aria-label={label}
        className="border border-gray-300 rounded-lg px-3 py-1.5 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer">
        <option value="">{allLabel}</option>
        {options.map((o) => {
          const v = typeof o === "string" ? o : o.value;
          return <option key={v} value={v}>{typeof o === "string" ? o : o.label}</option>;
        })}
      </select>
    </label>
  );
}

// ─── planned vs actual bars ─────────────────────────────────────────────────
/**
 * rows: [{ key, label, value, total, note }] — grey track = total, filled bar = value.
 * The track lengths share one scale (the largest total), so rows compare.
 */
export function TrackBars({ rows = [], selected, onSelect, color = "#2563eb", valueLabel = "deployed", totalLabel = "planned" }) {
  const max = Math.max(1, ...rows.map((r) => r.total || 0));
  if (!rows.length) return <EmptyState />;
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => {
        const on = selected === r.key;
        const pct = r.total ? Math.round((r.value / r.total) * 100) : 0;
        return (
          <li key={r.key}>
            <button type="button" onClick={() => onSelect?.(on ? "" : r.key)} aria-pressed={on}
              className={`w-full text-left rounded-lg px-2 py-1.5 -mx-2 transition ${on ? "bg-blue-50 ring-1 ring-blue-200" : "hover:bg-gray-50"}`}
              title={`${r.label}: ${fmtInt(r.value)} ${valueLabel} of ${fmtInt(r.total)} ${totalLabel} (${pct}%)`}>
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-medium text-gray-700 truncate">{r.label}</span>
                <span className="tabular-nums text-gray-500 shrink-0">
                  <b className="text-gray-800">{fmtInt(r.value)}</b> / {fmtInt(r.total)} · {pct}%
                </span>
              </div>
              <div className="mt-1 h-2.5 rounded-full bg-gray-100 relative overflow-hidden">
                <div className="absolute inset-y-0 left-0 rounded-full bg-gray-200" style={{ width: `${(r.total / max) * 100}%` }} />
                <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: color }} />
              </div>
              {r.note && <p className="mt-1 text-[11px] text-gray-500">{r.note}</p>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// ─── floating card on hover / click ─────────────────────────────────────────
/**
 * Wraps a trigger; hovering shows `content` in a floating card next to it, clicking pins it
 * open until you click elsewhere or press Esc. Position is fixed to the viewport, so it is not
 * clipped by scrolling tables.
 */
export function HoverCard({ content, children, width = 340, className = "" }) {
  const ref = useRef(null);
  const cardRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const timer = useRef(null);

  // position the card on the DOM node itself (no state, so no extra renders)
  const place = () => {
    const r = ref.current?.getBoundingClientRect();
    const card = cardRef.current;
    if (!r || !card) return;
    const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
    const below = r.bottom + 6;
    const h = card.offsetHeight;
    const top = below + h > window.innerHeight - 8 ? Math.max(8, r.top - h - 6) : below;
    card.style.top = `${top}px`;
    card.style.left = `${left}px`;
  };
  useLayoutEffect(() => { if (open) place(); });
  useEffect(() => {
    if (!pinned) return;
    const close = (e) => !ref.current?.contains(e.target) && !cardRef.current?.contains(e.target) && (setPinned(false), setOpen(false));
    const esc = (e) => e.key === "Escape" && (setPinned(false), setOpen(false));
    document.addEventListener("mousedown", close);
    window.addEventListener("keydown", esc);
    window.addEventListener("scroll", place, true);
    return () => { document.removeEventListener("mousedown", close); window.removeEventListener("keydown", esc); window.removeEventListener("scroll", place, true); };
  });
  const show = () => { clearTimeout(timer.current); setOpen(true); };
  const hide = () => { if (!pinned) timer.current = setTimeout(() => setOpen(false), 120); };

  return (
    <span ref={ref} className={`inline-block ${className}`} onMouseEnter={show} onMouseLeave={hide}
      onClick={(e) => { e.stopPropagation(); setPinned((p) => !p); setOpen(true); }}>
      {children}
      {open && (
        <div ref={cardRef} onMouseEnter={show} onMouseLeave={hide} onClick={(e) => e.stopPropagation()} role="dialog"
          className="fixed z-[70] bg-white rounded-xl border border-gray-200 shadow-xl p-3 text-xs text-gray-700 cursor-default"
          style={{ top: 0, left: 0, width }}>
          {content}
        </div>
      )}
    </span>
  );
}

// ─── stacked bars per row ───────────────────────────────────────────────────
/**
 * rows: [{ key, label, total, segments: [{ key, value }], note }]
 * legend: [{ key, label, color }] — segment keys map to colours, in stacking order.
 * Each row's bar is scaled to the largest total; segments stack left to right and any
 * remainder of the row's total shows as an empty (grey) track. Hovering a row shows
 * renderCard(row) in a floating card; clicking selects it (onSelect).
 */
export function SegmentBars({ rows = [], legend = [], selected, onSelect, renderCard, unit = "", columns = 1 }) {
  const max = Math.max(1, ...rows.map((r) => Math.max(r.total || 0, (r.segments || []).reduce((t, x) => t + (x.value || 0), 0))));
  const color = Object.fromEntries(legend.map((l) => [l.key, l.color]));
  if (!rows.length) return <EmptyState />;
  return (
    <div className="flex flex-col gap-2">
      <ChartLegend items={legend} />
      <ul className={`grid grid-cols-1 gap-x-6 gap-y-1 ${columns === 2 ? "lg:grid-cols-2" : ""}`}>
        {rows.map((r) => {
          const on = selected === r.key;
          const bar = (
            <button type="button" onClick={() => onSelect?.(on ? "" : r.key)} aria-pressed={on}
              className={`w-full text-left rounded-lg px-2 py-1.5 transition ${on ? "bg-blue-50 ring-1 ring-blue-200" : "hover:bg-gray-50"}`}>
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-medium text-gray-700 truncate">{r.label}</span>
                <span className="tabular-nums text-gray-500 shrink-0">{r.right}</span>
              </div>
              <div className="mt-1 h-3 rounded-full bg-gray-100 relative overflow-hidden" style={{ width: `${((r.total || 0) / max) * 100}%`, minWidth: "8%" }}>
                <div className="absolute inset-0 flex">
                  {(r.segments || []).filter((x) => x.value > 0).map((x) => (
                    <div key={x.key} className="h-full first:rounded-l-full" style={{ width: `${(x.value / Math.max(r.total || 0, 1)) * 100}%`, background: color[x.key] }}
                      title={`${legend.find((l) => l.key === x.key)?.label}: ${fmtInt(x.value)}${unit ? ` ${unit}` : ""}`} />
                  ))}
                </div>
              </div>
              {r.note && <p className="mt-1 text-[11px] text-gray-500">{r.note}</p>}
            </button>
          );
          return <li key={r.key}>{renderCard ? <HoverCard content={renderCard(r)} className="w-full">{bar}</HoverCard> : bar}</li>;
        })}
      </ul>
    </div>
  );
}

// ─── stacked share bar with legend ──────────────────────────────────────────
/** items: [{ key, label, value, color, sub }] — bar widths are value shares; legend rows filter. */
// "1 gangs" → "1 gang": drop a plural "s" from the unit when the count is exactly 1
const unitFor = (v, unit) => (unit && v === 1 && unit.endsWith("s") ? unit.slice(0, -1) : unit);

export function ShareBar({ items = [], selected, onSelect, unit = "" }) {
  const total = items.reduce((s, i) => s + (i.value || 0), 0);
  if (!total) return <EmptyState />;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex h-7 rounded-lg overflow-hidden gap-0.5" role="img"
        aria-label={items.filter((i) => i.value).map((i) => `${i.label} ${i.value}`).join(", ")}>
        {items.filter((i) => i.value).map((i) => (
          <div key={i.key} title={`${i.label}: ${fmtInt(i.value)}${unit ? " " + unitFor(i.value, unit) : ""} (${Math.round((i.value / total) * 100)}%)`}
            className={`h-full transition-opacity ${selected && selected !== i.key ? "opacity-30" : ""}`}
            style={{ width: `${(i.value / total) * 100}%`, background: i.color }} />
        ))}
      </div>
      <ul className="flex flex-col gap-1">
        {items.map((i) => {
          const on = selected === i.key;
          return (
            <li key={i.key}>
              <button type="button" onClick={() => onSelect?.(on ? "" : i.key)} aria-pressed={on}
                className={`w-full flex items-center gap-2 text-xs rounded-md px-2 py-1.5 transition ${on ? "bg-blue-50 ring-1 ring-blue-200" : "hover:bg-gray-50"}`}>
                <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: i.color }} />
                <span className="text-gray-700 font-medium">{i.label}</span>
                <span className="ml-auto tabular-nums text-gray-500">
                  <b className="text-gray-800">{fmtInt(i.value)}</b>{unit ? ` ${unitFor(i.value, unit)}` : ""}
                  {i.sub && <span className="ml-2">{i.sub}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ─── dots on a date axis ────────────────────────────────────────────────────
function useWidth() {
  const ref = useRef(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    if (!ref.current) return;
    setW(ref.current.clientWidth);
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

const DAY = 864e5;
const toDay = (iso) => {
  if (!iso) return null;
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
const dayLabel = (t) => new Date(t).toLocaleDateString("en-IN", { day: "2-digit", month: "short", timeZone: "UTC" });

/**
 * lanes:  ["Site A", "Site B"]   (one row each, in this order)
 * points: [{ key, lane, date, endDate?, size, color, title, lines: [..] }]
 *   date = where the dot sits; endDate (later) draws a line on to a second dot (e.g. arrived late).
 * today:  ISO date for the "today" marker (defaults to now).
 */
export function DotTimeline({ lanes = [], points = [], today, sizeLabel = "" }) {
  const [ref, width] = useWidth();
  const [tip, setTip] = useState(null);
  const laneH = 46, top = 8, axisH = 24, padX = 14;
  const H = top + lanes.length * laneH + axisH;

  const scale = useMemo(() => {
    const ts = points.flatMap((p) => [toDay(p.date), toDay(p.endDate)]).filter((t) => t != null);
    const now = toDay(today) ?? Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate());
    if (!ts.length) return null;
    const lo = Math.min(...ts, now) - 2 * DAY, hi = Math.max(...ts, now) + 2 * DAY;
    const maxSize = Math.max(1, ...points.map((p) => p.size || 0));
    return { lo, hi, now, maxSize };
  }, [points, today]);

  useEffect(() => { setTip(null); }, [points]);

  if (!lanes.length || !scale) return <div ref={ref}><EmptyState /></div>;

  const iw = Math.max(1, width - padX * 2);
  const x = (t) => padX + ((t - scale.lo) / (scale.hi - scale.lo)) * iw;
  const r = (v) => 4 + 8 * Math.sqrt((v || 0) / scale.maxSize);
  const laneY = (lane) => top + lanes.indexOf(lane) * laneH + laneH / 2 + 6;

  const span = (scale.hi - scale.lo) / DAY;
  const want = Math.max(2, Math.floor(iw / 90));
  const step = [1, 2, 7, 14, 30, 61, 91].find((s) => span / s <= want) || 182;
  const ticks = [];
  for (let t = Math.ceil(scale.lo / (step * DAY)) * step * DAY; t <= scale.hi; t += step * DAY) ticks.push(t);

  const show = (e, p) => {
    const box = ref.current.getBoundingClientRect();
    setTip({ p, left: e.clientX - box.left, top: e.clientY - box.top });
  };

  return (
    <div ref={ref} className="relative w-full" onMouseLeave={() => setTip(null)}>
      {width > 0 && (
        <svg width={width} height={H} role="img" aria-label={`${points.length} items across ${lanes.length} groups on a date axis`}>
          {lanes.map((lane, i) => (
            <g key={lane}>
              {i > 0 && <line x1={0} x2={width} y1={top + i * laneH} y2={top + i * laneH} stroke="#f3f4f6" />}
              <text x={padX} y={top + i * laneH + 13} fontSize="11" fill="#6b7280" fontWeight="600">{lane}</text>
            </g>
          ))}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={top} y2={H - axisH} stroke="#f3f4f6" />
              <text x={x(t)} y={H - 8} fontSize="10" fill="#9ca3af" textAnchor="middle">{dayLabel(t)}</text>
            </g>
          ))}
          <line x1={x(scale.now)} x2={x(scale.now)} y1={top} y2={H - axisH} stroke="#2563eb" strokeDasharray="3 3" />
          <text x={x(scale.now) + 4} y={H - axisH - 4} fontSize="10" fill="#2563eb" fontWeight="600">Today</text>
          {points.map((p) => {
            const cy = laneY(p.lane), cx = x(toDay(p.date)), rr = r(p.size);
            const end = toDay(p.endDate);
            return (
              <g key={p.key} className="cursor-pointer" onMouseMove={(e) => show(e, p)} onClick={(e) => show(e, p)}>
                {end != null && end > toDay(p.date) && (
                  <>
                    <line x1={cx} x2={x(end)} y1={cy} y2={cy} stroke={p.color} strokeWidth="2" opacity="0.6" />
                    <circle cx={x(end)} cy={cy} r={3} fill={p.color} />
                  </>
                )}
                <circle cx={cx} cy={cy} r={rr} fill={p.color} fillOpacity="0.85" stroke="#fff" strokeWidth="1.5" />
              </g>
            );
          })}
        </svg>
      )}
      {tip && (
        <div className="pointer-events-none absolute z-10 bg-gray-900 text-white text-[11px] rounded-md px-2.5 py-1.5 shadow-lg max-w-[240px]"
          style={{ left: Math.min(Math.max(tip.left + 12, 0), Math.max(0, width - 240)), top: Math.max(0, tip.top - 10) }}>
          {tip.p.title && <p className="font-semibold">{tip.p.title}</p>}
          {(tip.p.lines || []).map((l, i) => <p key={i} className="text-gray-300">{l}</p>)}
          {sizeLabel && tip.p.size != null && <p className="text-gray-300">{fmtInt(tip.p.size)} {sizeLabel}</p>}
        </div>
      )}
    </div>
  );
}
