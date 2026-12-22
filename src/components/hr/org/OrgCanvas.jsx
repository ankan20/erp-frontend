"use client";

// Free canvas of the Organization Structure (Lucidchart style): drag the background to pan, wheel to
// move, Ctrl / pinch + wheel to zoom, drag a card to put it anywhere — its branch and lines follow.
// Moving a card is looks only; who reports to whom changes with the arrows (orgConnect).

import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Maximize, Minus, Plus } from "lucide-react";
import { CARD_W, ancestorIds, descendantIds, layoutTree, linkLine } from "./orgTree";
import { CardArrows } from "./orgConnect";

const ZOOM = { min: 0.25, max: 2 };
const GRID = 22;
const DRAG_FROM = 4;                       // px before a press counts as a drag
const clampZoom = (z) => Math.min(ZOOM.max, Math.max(ZOOM.min, z));

/**
 *   canvasRef → { toWorld(clientX, clientY) }
 *   place     → { id, x, y } put this (just added) card there · onPlaced()
 *   onOffset(id, dx, dy) a card was moved · onDropRole(event, node | null) something from "Not placed"
 */
export default function OrgCanvas({
  canvasRef, viewKey, nodes, roots, closed, toggle, selId, setSelId, canEdit, showAdd, connect, targetId,
  place, onPlaced, onOffset, onDropRole, empty,
}) {
  const box = useRef(null);
  const [view, setView] = useState({ x: 0, y: 0, z: 1 });
  const [heights, setHeights] = useState({});
  const [drag, setDrag] = useState(null);           // { id, dx, dy } in canvas px
  const [overId, setOverId] = useState(null);       // card under something dragged from "Not placed"
  const [panning, setPanning] = useState(false);
  const press = useRef(null);
  const fitted = useRef(null);

  const pos = useMemo(() => layoutTree(roots, closed, heights, drag), [roots, closed, heights, drag]);
  const onHeight = useCallback((id, h) => setHeights((s) => (s[id] === h ? s : { ...s, [id]: h })), []);
  const ready = pos.size > 0 && [...pos.keys()].every((id) => heights[id]);

  const toWorld = useCallback((cx, cy) => {
    const r = box.current.getBoundingClientRect();
    return { x: (cx - r.left - view.x) / view.z, y: (cy - r.top - view.y) / view.z };
  }, [view]);
  useImperativeHandle(canvasRef, () => ({ toWorld }), [toWorld]);

  // ── view ──
  const fit = useCallback(() => {
    if (!box.current || !pos.size) return;
    const { clientWidth: W, clientHeight: H } = box.current;
    const all = [...pos.values()];
    const x0 = Math.min(...all.map((p) => p.x)), x1 = Math.max(...all.map((p) => p.x + CARD_W));
    const y0 = Math.min(...all.map((p) => p.y)), y1 = Math.max(...all.map((p) => p.y + p.h));
    const z = clampZoom(Math.min(1, (W - 80) / (x1 - x0), (H - 90) / (y1 - y0)));
    // centred; a small tree starts near the top rather than floating in the middle
    setView({ z, x: (W - (x1 - x0) * z) / 2 - x0 * z, y: Math.min(48, Math.max(40, (H - (y1 - y0) * z) / 2)) - y0 * z });
  }, [pos]);

  useEffect(() => {                                  // first look at a project: everything in view
    if (!ready || fitted.current === viewKey) return;
    fitted.current = viewKey;
    fit();
  }, [ready, viewKey, fit]);

  const zoomAt = useCallback((factor, cx, cy) => setView((v) => {
    const z = clampZoom(v.z * factor);
    const k = z / v.z;
    return { z, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k };
  }), []);
  const zoomBtn = (factor) => zoomAt(factor, box.current.clientWidth / 2, box.current.clientHeight / 2);

  const closeLink = connect.set;
  useEffect(() => {                                  // React's onWheel is passive, so attach it by hand
    const el = box.current;
    const wheel = (e) => {
      e.preventDefault();
      closeLink(null);
      if (e.ctrlKey || e.metaKey) {
        const r = el.getBoundingClientRect();
        zoomAt(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.008), e.clientX - r.left, e.clientY - r.top);
      } else {
        const unit = e.deltaMode === 1 ? 18 : 1;     // Firefox mouse wheels count lines
        const dx = (e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX) * unit;
        const dy = (e.shiftKey && !e.deltaX ? 0 : e.deltaY) * unit;
        setView((v) => ({ ...v, x: v.x - dx, y: v.y - dy }));
      }
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [closeLink, zoomAt]);

  // ── a card just added at a chosen spot: turn that spot into its offset ──
  useEffect(() => {
    const p = place && pos.get(place.id);
    if (!p || !heights[place.id]) return;
    onOffset(place.id, Math.round((p.node.dx || 0) + place.x - p.x), Math.round((p.node.dy || 0) + place.y - p.y));
    onPlaced();
  }, [place, pos, heights, onOffset, onPlaced]);

  // ── pan the background / drag a card ──
  const down = (e) => {
    if (e.button || e.target.closest("button")) return;
    const el = e.target.closest("[data-org-node]");
    const id = el && canEdit ? Number(el.dataset.orgNode) : null;
    press.current = { id, x: e.clientX, y: e.clientY, view, moved: false, onCard: !!el };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    const p = press.current;
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (!p.moved && Math.hypot(dx, dy) < DRAG_FROM) return;
    if (!p.moved) { p.moved = true; closeLink(null); setPanning(p.id == null); }
    if (p.id != null) setDrag({ id: p.id, dx: dx / p.view.z, dy: dy / p.view.z });
    else setView({ ...p.view, x: p.view.x + dx, y: p.view.y + dy });
  };
  const up = (e) => {
    const p = press.current;
    press.current = null;
    setPanning(false);
    if (!p) return;
    if (p.moved && p.id != null) {
      const n = pos.get(p.id)?.node;
      if (n) {
        onOffset(p.id, Math.round((n.dx || 0) + (e.clientX - p.x) / p.view.z), Math.round((n.dy || 0) + (e.clientY - p.y) / p.view.z));
      }
    } else if (!p.moved) {                           // a plain click
      const id = Number(document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-org-node]")?.dataset.orgNode) || null;
      setSelId(id === selId ? null : id);
    }
    setDrag(null);
  };

  const line = useMemo(() => (selId == null ? new Set()
    : new Set([selId, ...ancestorIds(nodes, selId), ...descendantIds(nodes, selId)])), [nodes, selId]);
  const cardUnder = (e) => Number(e.target.closest?.("[data-org-node]")?.dataset.orgNode) || null;

  return (
    <div
      ref={box}
      role="group"
      aria-label="Organization structure"
      className={`relative overflow-hidden h-[calc(100vh-325px)] min-h-[420px] touch-none select-none ${panning ? "cursor-grabbing" : "cursor-grab"}`}
      style={{
        backgroundColor: "#fafcfd",
        backgroundImage: "radial-gradient(#cbd8e0 1.1px, transparent 1.1px)",
        backgroundSize: `${GRID * view.z}px ${GRID * view.z}px`, backgroundPosition: `${view.x}px ${view.y}px`,
      }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up}
      onPointerCancel={() => { press.current = null; setDrag(null); setPanning(false); }}
      onDragOver={(e) => { if (canEdit) { e.preventDefault(); setOverId(cardUnder(e)); } }}
      onDragLeave={() => setOverId(null)}
      onDrop={(e) => { setOverId(null); onDropRole(e, pos.get(cardUnder(e))?.node || null); }}
    >
      {!pos.size && <div className="absolute inset-0 flex items-center justify-center p-8 text-center text-gray-600 pointer-events-none">{empty}</div>}

      <div className="absolute left-0 top-0 origin-top-left" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
        <svg width="1" height="1" className="absolute left-0 top-0 overflow-visible pointer-events-none" aria-hidden="true">
          {[...pos.values()].map((p) => {
            const { node } = p;
            const boss = pos.get(node.parentId);
            if (!boss) return null;
            const { d, end } = linkLine(boss, p);
            const on = line.has(node.id) && line.has(node.parentId);
            return (
              <g key={node.id} fill="none" stroke={on ? "#2f7d95" : "#9db4c2"}>
                <path d={d} strokeWidth={on ? 2.5 : 1.75} strokeLinecap="round" />
                <circle cx={end.x} cy={end.y} r="3.5" fill={on ? "#2f7d95" : "#9db4c2"} stroke="#fff" strokeWidth="1.5" />
              </g>
            );
          })}
        </svg>
        {[...pos.values()].map(({ node, x, y }) => (
          <Card
            key={node.id} node={node} x={x} y={y} selected={selId === node.id} dragging={drag?.id === node.id}
            hot={overId === node.id || targetId === node.id} isClosed={closed.has(node.id)} canEdit={canEdit} showAdd={showAdd && !drag}
            connect={connect} toggle={toggle} onHeight={onHeight} onSelect={() => setSelId(selId === node.id ? null : node.id)}
          />
        ))}
      </div>

      <div className="absolute right-3 bottom-3 flex items-center bg-white border border-[#b5c4ce] rounded-md shadow-sm overflow-hidden text-[12px]">
        <Tool label="Zoom out" disabled={view.z <= ZOOM.min} onClick={() => zoomBtn(1 / 1.2)}><Minus size={13} /></Tool>
        <button type="button" title="Back to 100%" className="w-12 h-7 tabular-nums hover:bg-[#eef5f8]" onClick={() => zoomBtn(1 / view.z)}>{Math.round(view.z * 100)}%</button>
        <Tool label="Zoom in" disabled={view.z >= ZOOM.max} onClick={() => zoomBtn(1.2)}><Plus size={13} /></Tool>
        <Tool label="Show the whole structure" onClick={fit}><Maximize size={13} /></Tool>
      </div>
    </div>
  );
}

function Tool({ label, children, ...rest }) {
  return (
    <button type="button" aria-label={label} title={label} className="w-8 h-7 flex items-center justify-center hover:bg-[#eef5f8] disabled:opacity-40" {...rest}>
      {children}
    </button>
  );
}

function Card({ node, x, y, selected, dragging, hot, isClosed, canEdit, showAdd, connect, toggle, onHeight, onSelect }) {
  const el = useRef(null);
  useEffect(() => {
    const ob = new ResizeObserver(() => el.current && onHeight(node.id, el.current.offsetHeight));
    ob.observe(el.current);
    return () => ob.disconnect();
  }, [node.id, onHeight]);
  const kids = node.children.length;
  return (
    <div className={`absolute left-0 top-0 group/card hover:z-10 ${dragging || selected ? "z-20" : ""}`} style={{ width: CARD_W, transform: `translate(${x}px, ${y}px)` }}>
      <div
        ref={el}
        role="button"
        tabIndex={0}
        aria-pressed={selected}
        data-org-node={node.id}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(); } }}
        className={`text-left bg-white border rounded-lg overflow-hidden outline-none transition-shadow ${canEdit ? (dragging ? "cursor-grabbing" : "cursor-move") : "cursor-pointer"} ${
          hot ? "border-[#d97a2b] ring-2 ring-[#f4b183]"
            : selected ? "border-[#2f7d95] ring-2 ring-[#9fd0de]"
              : "border-[#b5c4ce] hover:border-[#2f7d95] focus-visible:ring-2 focus-visible:ring-[#9fd0de]"
        } ${dragging ? "shadow-[0_10px_24px_rgb(28_58_94/0.22)]" : "shadow-[0_1px_4px_rgb(28_58_94/0.12)] hover:shadow-[0_4px_12px_rgb(28_58_94/0.16)]"}`}
      >
        <span className={`block px-3 py-1.5 font-semibold break-words border-b border-[#d5e0d0] ${selected ? "bg-[#d6e9f0]" : "bg-[#e8f0df]"}`}>
          {node.designation}
        </span>
        <span className="block px-3 pt-1.5 pb-2.5 text-[12px] leading-snug">
          {node.users.map((u) => (
            <span key={u.id} className={`block break-words ${u.active ? "" : "text-gray-500 line-through"}`}>{u.name}</span>
          ))}
          {!node.users.length && <span className="block text-amber-700">{node.inSettings ? "Vacant" : "Removed from settings"}</span>}
          {node.team && <span className="block text-gray-600 break-words">{node.team}</span>}
        </span>
      </div>
      {showAdd && <CardArrows node={node} hasToggle={kids > 0} pinned={selected} disabled={!canEdit} connect={connect} />}
      {kids > 0 && (
        <button
          type="button"
          onClick={() => toggle(node.id)}
          aria-label={isClosed ? `Show positions below ${node.designation}` : `Hide positions below ${node.designation}`}
          className="absolute left-1/2 -translate-x-1/2 -bottom-[10px] z-10 h-5 px-1.5 flex items-center text-[11px] rounded-full border border-[#9db4c2] bg-white hover:bg-[#e3f2f7]"
        >
          {isClosed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}{kids}
        </button>
      )}
    </div>
  );
}
