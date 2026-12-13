"use client";

// Small rate-over-time chart for the history sheet (plain SVG, no chart lib —
// same approach as components/common/dashboard). One series: the approved
// rate of each earlier document, oldest → newest. Dashed reference lines show
// the value on this entry and the average. Hover a point for the details.

import { useMemo, useState } from "react";
import { fmtAmt, fmtDate } from "@/components/master/traceability/wbUtils";

const W = 720;
const H = 200;
const PAD = { l: 64, r: 92, t: 14, b: 28 };
const LINE = "#1f5f9e";
const INK = "#374151";
const MUTED = "#6b7280";
const GRID = "#e5e7eb";

function niceTicks(min, max, count = 4) {
  if (min === max) {
    const pad = Math.abs(min) * 0.05 || 1;
    min -= pad;
    max += pad;
  }
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || raw;
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Number(v.toFixed(6)));
  return { lo, hi, ticks };
}

export default function RateTrend({ rows, current, average, partyKey = "vendor", title = "Rate trend" }) {
  const [hover, setHover] = useState(null);

  const pts = useMemo(() => {
    const list = (rows || [])
      .filter((r) => r.rate !== null && r.rate !== undefined && r.rate !== "" && r.date)
      .map((r) => ({ ...r, t: new Date(r.date).getTime(), v: Number(r.rate) }))
      .filter((r) => Number.isFinite(r.t) && Number.isFinite(r.v))
      .reverse(); // rows come newest first
    list.sort((a, b) => a.t - b.t);
    return list;
  }, [rows]);

  if (pts.length < 2) return null;

  const cur = current !== null && current !== undefined && current !== "" && Number.isFinite(Number(current)) ? Number(current) : null;
  const avg = average !== null && average !== undefined && Number.isFinite(Number(average)) ? Number(average) : null;

  const values = pts.map((p) => p.v).concat(cur !== null ? [cur] : []);
  const { lo, hi, ticks } = niceTicks(Math.min(...values), Math.max(...values));
  const t0 = pts[0].t;
  const t1 = pts[pts.length - 1].t;
  const byTime = t1 > t0;
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const x = (p, i) => PAD.l + (byTime ? ((p.t - t0) / (t1 - t0)) * iw : (i / (pts.length - 1)) * iw);
  const y = (v) => PAD.t + ih - ((v - lo) / (hi - lo || 1)) * ih;

  const coords = pts.map((p, i) => ({ ...p, cx: x(p, i), cy: y(p.v), prev: i ? pts[i - 1].v : null }));
  const path = coords.map((c, i) => `${i ? "L" : "M"}${c.cx.toFixed(1)},${c.cy.toFixed(1)}`).join(" ");
  const first = pts[0].v;
  const last = pts[pts.length - 1].v;
  const overall = first ? ((last - first) / first) * 100 : 0;

  // keep the two right-edge labels from overlapping
  let curY = cur !== null ? y(cur) : null;
  let avgY = avg !== null ? y(avg) : null;
  if (curY !== null && avgY !== null && Math.abs(curY - avgY) < 13) {
    if (curY <= avgY) avgY = curY + 13;
    else curY = avgY + 13;
  }

  const h = hover !== null ? coords[hover] : null;
  const hChange = h && h.prev ? ((h.v - h.prev) / h.prev) * 100 : null;

  return (
    <div className="border border-[#b5b5b5] bg-white">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-[#b5b5b5] bg-[#D3D3D3] px-2 py-1 text-[12px]">
        <span className="font-semibold text-gray-800">{title}</span>
        <span className="text-gray-700">
          {fmtDate(pts[0].date)} → {fmtDate(pts[pts.length - 1].date)}: {fmtAmt(first)} → {fmtAmt(last)}{" "}
          <b className={overall > 0.05 ? "text-red-700" : overall < -0.05 ? "text-green-700" : "text-gray-700"}>
            ({overall > 0 ? "▲ +" : overall < 0 ? "▼ " : ""}
            {overall.toFixed(1)}%)
          </b>
        </span>
      </div>
      <div className="relative" onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`${title}: ${pts.length} points from ${fmtAmt(first)} to ${fmtAmt(last)}`}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth="1" />
              <text x={PAD.l - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize="11" fill={MUTED}>
                {fmtAmt(t)}
              </text>
            </g>
          ))}
          <line x1={PAD.l} x2={W - PAD.r} y1={PAD.t + ih} y2={PAD.t + ih} stroke="#9ca3af" strokeWidth="1" />
          <text x={PAD.l} y={H - 8} fontSize="11" fill={MUTED}>{fmtDate(pts[0].date)}</text>
          <text x={W - PAD.r} y={H - 8} fontSize="11" fill={MUTED} textAnchor="end">{fmtDate(pts[pts.length - 1].date)}</text>

          {avg !== null && (
            <g>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(avg)} y2={y(avg)} stroke={MUTED} strokeWidth="1" strokeDasharray="2 3" />
              <text x={W - PAD.r + 6} y={avgY} dy="0.32em" fontSize="11" fill={MUTED}>Avg {fmtAmt(avg)}</text>
            </g>
          )}
          {cur !== null && (
            <g>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(cur)} y2={y(cur)} stroke={INK} strokeWidth="1.5" strokeDasharray="6 4" />
              <text x={W - PAD.r + 6} y={curY} dy="0.32em" fontSize="11" fontWeight="600" fill={INK}>This {fmtAmt(cur)}</text>
            </g>
          )}

          <path d={path} fill="none" stroke={LINE} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {h && <line x1={h.cx} x2={h.cx} y1={PAD.t} y2={PAD.t + ih} stroke="#9ca3af" strokeWidth="1" />}
          {coords.map((c, i) => (
            <circle key={i} cx={c.cx} cy={c.cy} r={hover === i ? 5.5 : 4} fill={LINE} stroke="#fff" strokeWidth="2" />
          ))}
          {/* last value labelled directly */}
          <text x={coords[coords.length - 1].cx - 8} y={coords[coords.length - 1].cy < PAD.t + 16 ? coords[coords.length - 1].cy + 16 : coords[coords.length - 1].cy - 10} textAnchor="end" fontSize="11" fontWeight="600" fill={INK}>
            {fmtAmt(last)}
          </text>
          {/* hit areas wider than the dots */}
          {coords.map((c, i) => {
            const left = i ? (coords[i - 1].cx + c.cx) / 2 : PAD.l - 8;
            const right = i < coords.length - 1 ? (coords[i + 1].cx + c.cx) / 2 : W - PAD.r + 8;
            return (
              <rect key={`hit-${i}`} x={left} y={PAD.t} width={Math.max(right - left, 1)} height={ih} fill="transparent" onMouseEnter={() => setHover(i)} />
            );
          })}
        </svg>
        {h && (
          <div
            className="pointer-events-none absolute z-10 min-w-[170px] border border-[#9e9e9e] bg-white px-2 py-1.5 text-[11px] text-gray-800 shadow"
            style={{
              left: `${(h.cx / W) * 100}%`,
              top: `${(h.cy / H) * 100}%`,
              transform: `translate(${h.cx > W / 2 ? "calc(-100% - 10px)" : "10px"}, -50%)`,
            }}
          >
            <div className="font-semibold">{h.docNo || "—"} · {fmtDate(h.date)}</div>
            {h[partyKey] ? <div className="text-gray-600">{h[partyKey]}</div> : null}
            {h.project ? <div className="text-gray-600">Project {h.project}</div> : null}
            <div className="mt-0.5">
              Rate <b>{fmtAmt(h.v)}</b>
              {hChange !== null && (
                <span className={hChange > 0 ? "text-red-700" : hChange < 0 ? "text-green-700" : "text-gray-600"}>
                  {" "}({hChange > 0 ? "▲ +" : hChange < 0 ? "▼ " : ""}{hChange.toFixed(1)}% vs previous)
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
