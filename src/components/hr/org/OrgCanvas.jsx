"use client";

// Free canvas of the Organization Structure (Lucidchart style): drag the background to pan, wheel to
// move, Ctrl / pinch + wheel to zoom, drag a card to put it anywhere — its branch and lines follow.
// Moving a card is looks only; who reports to whom changes with the arrows (orgConnect).

import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Maximize, Minus, Moon, Plus, Spline, Sun } from "lucide-react";
import AuthImage from "@/components/common/AuthImage";
import { userFileUrl } from "@/lib/userFiles";
import {
  AVATAR, CARD_W, ancestorIds, curve, descendantIds, elbow, layoutTree, levelColor, linkLine, peopleOf, textOn,
} from "./orgTree";
import { CardArrows } from "./orgConnect";

const ZOOM = { min: 0.25, max: 2 };
const GRID = 22;
const DRAG_FROM = 4;                       // px before a press counts as a drag
const clampZoom = (z) => Math.min(ZOOM.max, Math.max(ZOOM.min, z));

/**
 *   canvasRef → { toWorld(clientX, clientY) }
 *   place     → { id, x, y } put this (just added) card there · onPlaced()
 *   colors    → one per level · onColor(level, hex) | null · look { dark, curved }
 *   onOffset(id, dx, dy) a card was moved · onDropRole(event, node | null) something from "Not placed"
 */
export default function OrgCanvas({
  canvasRef, viewKey, nodes, roots, closed, toggle, selId, setSelId, canEdit, showAdd, connect, targetId,
  place, onPlaced, onOffset, onDropRole, empty, colors, onColor, look, setLook,
}) {
  const { dark, curved } = look;                    // this person's own choice of background and lines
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
    const z = clampZoom(Math.min(1, (W - 80) / (x1 - x0), (H - 110) / (y1 - y0)));
    // centred; a small tree starts near the top rather than floating in the middle
    setView({ z, x: (W - (x1 - x0) * z) / 2 - x0 * z, y: Math.min(64, Math.max(54, (H - (y1 - y0) * z) / 2)) - y0 * z });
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
    if (e.button || e.target.closest("button, label")) return;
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
        backgroundColor: dark ? "#1f2532" : "#fafcfd",
        backgroundImage: `radial-gradient(${dark ? "#353d4e" : "#cbd8e0"} 1.1px, transparent 1.1px)`,
        backgroundSize: `${GRID * view.z}px ${GRID * view.z}px`, backgroundPosition: `${view.x}px ${view.y}px`,
      }}
      onPointerDown={down} onPointerMove={move} onPointerUp={up}
      onPointerCancel={() => { press.current = null; setDrag(null); setPanning(false); }}
      onDragOver={(e) => { if (canEdit) { e.preventDefault(); setOverId(cardUnder(e)); } }}
      onDragLeave={() => setOverId(null)}
      onDrop={(e) => { setOverId(null); onDropRole(e, pos.get(cardUnder(e))?.node || null); }}
    >
      {!pos.size && <div className={`absolute inset-0 flex items-center justify-center p-8 text-center pointer-events-none ${dark ? "text-gray-300" : "text-gray-600"}`}>{empty}</div>}

      <div className="absolute left-0 top-0 origin-top-left" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
        <svg width="1" height="1" className="absolute left-0 top-0 overflow-visible pointer-events-none" aria-hidden="true">
          {[...pos.values()].map((p) => {
            const { node } = p;
            const boss = pos.get(node.parentId);
            if (!boss) return null;
            const on = line.has(node.id) && line.has(node.parentId);
            return (
              <path
                key={node.id} d={linkLine(boss, p, curved ? curve : elbow)} fill="none" strokeLinecap="round" strokeWidth={on ? 3 : 2}
                stroke={on ? (dark ? "#ffffff" : "#1c3a5e") : dark ? "#8c97ab" : "#93a7b5"}
              />
            );
          })}
        </svg>
        {[...pos.values()].map(({ node, x, y, level }) => (
          <Card
            key={node.id} node={node} x={x} y={y} color={levelColor(colors, level)} dark={dark} selected={selId === node.id} dragging={drag?.id === node.id}
            hot={overId === node.id || targetId === node.id} isClosed={closed.has(node.id)} canEdit={canEdit} showAdd={showAdd && !drag}
            connect={connect} toggle={toggle} onHeight={onHeight} onSelect={() => setSelId(selId === node.id ? null : node.id)}
          />
        ))}
      </div>

      {pos.size > 0 && <Legend count={Math.max(...[...pos.values()].map((p) => p.level)) + 1} colors={colors} dark={dark} onColor={canEdit ? onColor : null} />}

      <div className="absolute right-3 bottom-3 flex items-center bg-white border border-[#b5c4ce] rounded-md shadow-sm overflow-hidden text-[12px]">
        <Tool label={dark ? "Light background" : "Dark background"} onClick={() => setLook({ ...look, dark: !dark })}>{dark ? <Sun size={13} /> : <Moon size={13} />}</Tool>
        <Tool label={curved ? "Straight lines" : "Curved lines"} pressed={curved} onClick={() => setLook({ ...look, curved: !curved })}><Spline size={13} /></Tool>
        <span className="w-px h-4 bg-[#b5c4ce]" />
        <Tool label="Zoom out" disabled={view.z <= ZOOM.min} onClick={() => zoomBtn(1 / 1.2)}><Minus size={13} /></Tool>
        <button type="button" title="Back to 100%" className="w-12 h-7 tabular-nums hover:bg-[#eef5f8]" onClick={() => zoomBtn(1 / view.z)}>{Math.round(view.z * 100)}%</button>
        <Tool label="Zoom in" disabled={view.z >= ZOOM.max} onClick={() => zoomBtn(1.2)}><Plus size={13} /></Tool>
        <Tool label="Show the whole structure" onClick={fit}><Maximize size={13} /></Tool>
      </div>
    </div>
  );
}

function Tool({ label, pressed, children, ...rest }) {
  return (
    <button type="button" aria-label={label} title={label} aria-pressed={pressed}
      className={`w-8 h-7 flex items-center justify-center hover:bg-[#eef5f8] disabled:opacity-40 ${pressed ? "bg-[#d6e9f0]" : ""}`} {...rest}>
      {children}
    </button>
  );
}

// The person in the circle: their photo, else a plain figure in the level's colour.
function Avatar({ user, color, faded }) {
  const figure = (
    <svg viewBox="0 0 84 84" className="w-full h-full" aria-hidden="true">
      <rect width="84" height="84" fill={faded ? "#e3e8ec" : "#bfe3ee"} />
      <path d="M10 84V72c0-15 14-23 32-23s32 8 32 23v12z" fill={faded ? "#b4bec6" : color} />
      <path d="M35 42h14v9a7 7 0 0 1-14 0z" fill={faded ? "#cdd5db" : "#f4f7f9"} />
      <circle cx="42" cy="29" r="15" fill={faded ? "#cdd5db" : "#ffffff"} />
    </svg>
  );
  return user?.photo
    ? <AuthImage src={userFileUrl(user.id, "profile", user.photo)} alt="" className="w-full h-full object-cover" fallback={figure} />
    : figure;
}

function Card({ node, x, y, color, dark, selected, dragging, hot, isClosed, canEdit, showAdd, connect, toggle, onHeight, onSelect }) {
  const el = useRef(null);
  useEffect(() => {
    const ob = new ResizeObserver(() => el.current && onHeight(node.id, el.current.offsetHeight));
    ob.observe(el.current);
    return () => ob.disconnect();
  }, [node.id, onHeight]);
  const kids = node.children.length;
  const ring = hot ? "#d97a2b" : selected ? (dark ? "#ffffff" : "#1c3a5e") : null;
  const people = node.users.filter((u) => u.active);
  return (
    <div className={`absolute left-0 top-0 group/card hover:z-10 ${dragging || selected ? "z-20" : ""}`} style={{ width: CARD_W, transform: `translate(${x}px, ${y}px)` }}>
      <div
        ref={el}
        role="button"
        tabIndex={0}
        aria-pressed={selected}
        aria-label={`${node.designation}, ${peopleOf(node)}`}
        data-org-node={node.id}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(); } }}
        className={`flex flex-col items-center text-center outline-none ${canEdit ? (dragging ? "cursor-grabbing" : "cursor-move") : "cursor-pointer"}`}
      >
        <div
          className="rounded-full overflow-hidden shrink-0 pointer-events-none"
          style={{ width: AVATAR, height: AVATAR, boxShadow: ring ? `0 0 0 3px ${ring}` : dragging ? "0 10px 22px rgb(20 30 50 / .3)" : "0 1px 4px rgb(20 30 50 / .18)" }}
        >
          <Avatar user={people[0]} color={color} faded={!people.length} />
        </div>
        <div
          className="relative -mt-[18px] w-full min-h-[36px] px-3 py-1.5 rounded-[18px] flex items-center justify-center font-semibold text-[13px] leading-[1.2] break-words"
          style={{ background: color, color: textOn(color), boxShadow: ring ? `0 0 0 2px ${ring}` : "0 1px 3px rgb(20 30 50 / .2)" }}
        >
          <span className="min-w-0 break-words">{node.designation}</span>
        </div>
        <div className={`mt-1 px-1 pb-2 max-w-full text-[12px] leading-snug ${dark ? "text-gray-100" : "text-gray-800"}`}>
          {node.users.map((u) => (
            <span key={u.id} className={`block break-words ${u.active ? "" : "opacity-60 line-through"}`}>{u.name}</span>
          ))}
          {!node.users.length && <span className={`block ${dark ? "text-amber-300" : "text-amber-700"}`}>{node.inSettings ? "Vacant" : "Removed from settings"}</span>}
          {node.team && <span className={`block ${dark ? "text-gray-300" : "text-gray-600"} text-[11px]`}>{node.team}</span>}
        </div>
      </div>
      {showAdd && <CardArrows node={node} hasToggle={kids > 0} pinned={selected} disabled={!canEdit} connect={connect} />}
      {kids > 0 && (
        <button
          type="button"
          onClick={() => toggle(node.id)}
          aria-label={isClosed ? `Show positions below ${node.designation}` : `Hide positions below ${node.designation}`}
          className="absolute left-1/2 -translate-x-1/2 -bottom-[10px] z-10 h-5 px-1.5 flex items-center text-[11px] text-gray-800 rounded-full border border-[#9db4c2] bg-white hover:bg-[#e3f2f7]"
        >
          {isClosed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}{kids}
        </button>
      )}
    </div>
  );
}

// "Level 1 ● Level 2 ●": what the colours mean; editors click one to change the whole level
function Legend({ count, colors, dark, onColor }) {
  return (
    <div className="absolute left-3 top-3 flex flex-wrap gap-1.5 text-[12px]">
      {Array.from({ length: count }, (_, i) => {
        const c = levelColor(colors, i);
        return (
          <label
            key={i} title={onColor ? `Change the colour of level ${i + 1}` : undefined}
            className={`relative h-7 pl-1.5 pr-2.5 flex items-center gap-1.5 rounded-full border ${dark ? "bg-[#2a3140] border-[#4a5366] text-gray-100" : "bg-white border-[#b5c4ce] text-gray-800"} ${onColor ? "cursor-pointer hover:border-[#2f7d95] focus-within:ring-2 focus-within:ring-[#9fd0de]" : ""}`}
          >
            <span className="w-4 h-4 rounded-full" style={{ background: c }} />
            Level {i + 1}
            {onColor && (
              <input type="color" aria-label={`Colour of level ${i + 1}`} value={c} onChange={(e) => onColor(i, e.target.value)}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
            )}
          </label>
        );
      })}
    </div>
  );
}
