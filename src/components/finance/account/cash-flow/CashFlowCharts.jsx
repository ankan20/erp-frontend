"use client";

/**
 * Cash Flow visuals (plain SVG + Tailwind, no chart library).
 *
 *   <FlowKpi icon label value sub accent meter />       headline tile with an icon chip
 *   <WeeklyFlowChart weeks selected onSelect />         diverging columns: inflow up, outflow down,
 *                                                       net as a line with dots — one ₹ axis
 *   <PartyBars rows color empty />                      top customers / vendors as bars
 *
 * Colours: inflow teal, outflow orange (CVD-safe pair, checked with the dataviz validator);
 * net is neutral slate. Text stays in gray inks — the coloured mark carries identity.
 */
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { formatAmount } from "@/helper/numberFormatter";

export const C_IN = "#0d9488";
export const C_OUT = "#e8590c";
export const C_NET = "#334155";

export const rs = (n) => `${Number(n) < 0 ? "−" : ""}₹${formatAmount(Math.abs(Number(n || 0)))}`;

/** ₹ in lakh / crore for axes and tight spots: ₹1.8L, ₹2.15Cr, ₹45K. */
export const rsShort = (n) => {
  const v = Math.abs(Number(n || 0));
  const sign = Number(n) < 0 ? "−" : "";
  const trim = (x) => String(Number(x.toFixed(2)));
  if (v >= 1e7) return `${sign}₹${trim(v / 1e7)}Cr`;
  if (v >= 1e5) return `${sign}₹${trim(v / 1e5)}L`;
  if (v >= 1e3) return `${sign}₹${trim(v / 1e3)}K`;
  return `${sign}₹${trim(v)}`;
};

const shortDate = (s) => (s ? new Date(`${s}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) : "");

// ─── KPI tile ──────────────────────────────────────────────────────────────
export function FlowKpi({ icon: Icon, label, value, sub, accent = "#64748b", meter, valueClass = "text-gray-900", compact = false }) {
  if (compact) {
    return (
      <div className="flex min-w-0 items-center gap-2.5 rounded-lg border border-gray-200 bg-white px-3 py-2" title={sub}>
        {Icon && (
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md" style={{ background: `${accent}14`, color: accent }}>
            <Icon className="h-3.5 w-3.5" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-gray-500">{label}</p>
          <div className="flex items-center gap-2">
            <p className={`text-sm font-bold tabular-nums ${valueClass}`}>{value}</p>
            {meter != null && (
              <div className="h-1 w-12 overflow-hidden rounded-full bg-gray-100">
                <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, meter))}%`, background: accent }} />
              </div>
            )}
          </div>
          {sub && <p className="truncate text-[10px] text-gray-400">{sub}</p>}
        </div>
      </div>
    );
  }
  return (
    <div className="relative overflow-hidden rounded-xl border border-gray-200 bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <span className="absolute inset-x-0 top-0 h-0.5" style={{ background: accent }} aria-hidden />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{label}</p>
          <p className={`mt-1 text-[22px] font-bold leading-7 tabular-nums ${valueClass}`}>{value}</p>
        </div>
        {Icon && (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg" style={{ background: `${accent}14`, color: accent }}>
            <Icon className="h-[18px] w-[18px]" />
          </span>
        )}
      </div>
      {meter != null && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(meter)}>
          <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, meter))}%`, background: accent }} />
        </div>
      )}
      {sub && <p className="mt-1.5 truncate text-[11px] text-gray-500">{sub}</p>}
    </div>
  );
}

// ─── weekly diverging chart ────────────────────────────────────────────────
const niceStep = (max) => {
  if (max <= 0) return 1;
  const raw = max / 3;
  const p = 10 ** Math.floor(Math.log10(raw));
  const f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
};

export function WeeklyFlowChart({ weeks = [], selected, onSelect, height = 260 }) {
  const wrap = useRef(null);
  const [width, setWidth] = useState(640);
  const [hover, setHover] = useState(null);

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, Math.floor(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [weeks.length === 0 || weeks.every((w) => !Number(w.inflow) && !Number(w.outflow))]);

  const geo = useMemo(() => {
    const maxIn = Math.max(0, ...weeks.map((w) => Number(w.inflow || 0)), ...weeks.map((w) => Number(w.net || 0)));
    const maxOut = Math.max(0, ...weeks.map((w) => Number(w.outflow || 0)), ...weeks.map((w) => -Number(w.net || 0)));
    const step = niceStep(Math.max(maxIn, maxOut, 1));
    const top = Math.max(step, Math.ceil(maxIn / step) * step);
    const bottom = maxOut > 0 ? Math.ceil(maxOut / step) * step : 0;
    const ticks = [];
    for (let v = -bottom; v <= top + 1e-6; v += step) ticks.push(Math.round(v));
    return { top, bottom, ticks };
  }, [weeks]);

  const pad = { l: 56, r: 12, t: 12, b: 40 };
  const plotW = width - pad.l - pad.r;
  const plotH = height - pad.t - pad.b;
  const y = (v) => pad.t + ((geo.top - v) / (geo.top + geo.bottom || 1)) * plotH;
  const band = plotW / Math.max(weeks.length, 1);
  const barW = Math.min(24, band * 0.28);
  const cx = (i) => pad.l + band * i + band / 2;
  const y0 = y(0);

  // column with a 4px rounded data-end, square at the baseline
  const col = (x, from, to) => {
    const h = Math.abs(to - from);
    if (h < 0.5) return "";
    const r = Math.min(4, h, barW / 2);
    if (to < from) { // grows up
      return `M${x},${from} V${to + r} Q${x},${to} ${x + r},${to} H${x + barW - r} Q${x + barW},${to} ${x + barW},${to + r} V${from} Z`;
    }
    return `M${x},${from} V${to - r} Q${x},${to} ${x + r},${to} H${x + barW - r} Q${x + barW},${to} ${x + barW},${to - r} V${from} Z`;
  };

  const empty = weeks.every((w) => !Number(w.inflow) && !Number(w.outflow));
  if (empty) {
    return (
      <div ref={wrap} className="flex h-[140px] w-full flex-col items-center justify-center rounded-lg border border-dashed border-gray-200 text-center">
        <p className="text-xs font-medium text-gray-500">No sale or purchase bills in these weeks</p>
        <p className="mt-0.5 text-[11px] text-gray-400">Try another month or include drafts in the status filter.</p>
      </div>
    );
  }
  const netPts = weeks.map((w, i) => [cx(i), y(Number(w.net || 0))]);
  const hw = hover != null ? weeks[hover] : null;

  return (
    <div ref={wrap} className="relative w-full select-none">
      <svg width={width} height={height} role="img" aria-label="Weekly sale inflow, purchase outflow and net">
        {/* grid + y axis */}
        {geo.ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#cbd5e1" : "#eef2f6"} strokeWidth="1" />
            <text x={pad.l - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-gray-400 text-[10px] tabular-nums">{t === 0 ? "₹0" : rsShort(t)}</text>
          </g>
        ))}

        {weeks.map((w, i) => {
          const sel = selected === w.weekNo;
          const hov = hover === i;
          return (
            <g key={w.weekNo}>
              {(sel || hov) && (
                <rect x={pad.l + band * i + 4} y={pad.t} width={band - 8} height={plotH} rx="6"
                  fill={sel ? "#eef2ff" : "#f8fafc"} />
              )}
              <path d={col(cx(i) - barW - 1, y0, y(Number(w.inflow || 0)))} fill={C_IN} />
              <path d={col(cx(i) + 1, y0, y(-Number(w.outflow || 0)))} fill={C_OUT} />
              <text x={cx(i)} y={height - pad.b + 16} textAnchor="middle"
                className={`text-[11px] font-semibold ${sel ? "fill-indigo-700" : "fill-gray-700"}`}>{w.label}</text>
              <text x={cx(i)} y={height - pad.b + 29} textAnchor="middle" className="fill-gray-400 text-[9.5px]">
                {shortDate(w.start)} – {shortDate(w.end)}
              </text>
            </g>
          );
        })}

        {/* net line */}
        {netPts.length > 1 && (
          <polyline points={netPts.map((p) => p.join(",")).join(" ")} fill="none" stroke={C_NET} strokeWidth="2"
            strokeLinejoin="round" strokeLinecap="round" />
        )}
        {netPts.map(([px, py], i) => (
          <circle key={i} cx={px} cy={py} r={hover === i ? 5.5 : 4.5} fill={C_NET} stroke="#fff" strokeWidth="2" />
        ))}

        {/* hit targets: whole band */}
        {weeks.map((w, i) => (
          <rect key={`hit-${w.weekNo}`} x={pad.l + band * i} y={pad.t} width={band} height={plotH + pad.b}
            fill="transparent" className="cursor-pointer"
            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
            onClick={() => onSelect?.(w.weekNo)} />
        ))}
      </svg>

      {hw && (
        <div className="pointer-events-none absolute z-10 w-[250px] rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs shadow-lg"
          style={{ left: cx(hover) + band / 2 + 250 <= width ? cx(hover) + band / 2 - 4 : Math.max(0, cx(hover) - band / 2 - 246), top: 8 }}>
          <p className="font-semibold text-gray-900">{hw.label} · {shortDate(hw.start)} – {shortDate(hw.end)}</p>
          <div className="mt-1.5 space-y-1">
            {[
              ["Sale bills due", hw.inflow, C_IN, hw.saleBills?.length],
              ["Purchase bills", hw.outflow, C_OUT, hw.purchaseBills?.length],
            ].map(([l, v, c, n]) => (
              <div key={l} className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-gray-600">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />{l}
                  <span className="text-gray-400">({n || 0})</span>
                </span>
                <span className="font-medium tabular-nums text-gray-900">{rs(v)}</span>
              </div>
            ))}
            <div className="flex items-center justify-between gap-2 border-t pt-1">
              <span className="inline-flex items-center gap-1.5 text-gray-600">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: C_NET }} />Net
              </span>
              <span className={`font-semibold tabular-nums ${Number(hw.net) < 0 ? "text-rose-700" : "text-gray-900"}`}>{rs(hw.net)}</span>
            </div>
          </div>
          <p className="mt-1.5 text-[10px] text-gray-400">Click to see the bills</p>
        </div>
      )}
    </div>
  );
}

// ─── top parties ───────────────────────────────────────────────────────────
export function PartyBars({ rows = [], color, empty = "Nothing this month", limit = 5 }) {
  if (!rows.length) return <p className="py-6 text-center text-xs text-gray-400">{empty}</p>;
  const top = rows.slice(0, limit);
  const rest = rows.slice(limit);
  const max = Math.max(...top.map((r) => r.amount), 1);
  const total = rows.reduce((a, r) => a + r.amount, 0);
  return (
    <ul className="space-y-2.5">
      {top.map((r) => (
        <li key={r.name}>
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="truncate text-gray-700" title={r.name}>{r.name}</span>
            <span className="shrink-0 tabular-nums text-gray-900">
              {rsShort(r.amount)}
              <span className="ml-1 text-[10px] text-gray-400">{Math.round((r.amount / (total || 1)) * 100)}%</span>
            </span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-gray-100">
            <div className="h-full rounded-full" style={{ width: `${(r.amount / max) * 100}%`, background: color }} />
          </div>
          <p className="mt-0.5 text-[10px] text-gray-400">{r.count} bill{r.count > 1 ? "s" : ""}</p>
        </li>
      ))}
      {rest.length > 0 && (
        <li className="text-[11px] text-gray-500">
          + {rest.length} more · {rsShort(rest.reduce((a, r) => a + r.amount, 0))}
        </li>
      )}
    </ul>
  );
}

/** Group bills by party name → [{ name, amount, count }] largest first. */
export const byParty = (bills, fallback) => {
  const m = new Map();
  bills.forEach((b) => {
    const k = b.partyName || fallback;
    const cur = m.get(k) || { name: k, amount: 0, count: 0 };
    cur.amount += Number(b.amount || 0);
    cur.count += 1;
    m.set(k, cur);
  });
  return [...m.values()].sort((a, b) => b.amount - a.amount);
};
