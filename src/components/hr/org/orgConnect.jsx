"use client";

// Lucidchart-style adding on the tree: arrows appear around a card on hover.
//   hover an arrow → preview of the new box · click → pick the designation there
//   drag an arrow  → draws a line; drop on a card to connect the two, on empty space to add there

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import { elbow, peopleOf, roleKey } from "./orgTree";

const BOX = { w: 170, h: 50 };            // preview box
const PICK = { w: 250, h: 290 };          // designation picker
const GAP = 34;                           // card → preview
const DRAG_FROM = 6;                      // px before a press counts as a drag

const SIDES = [
  { side: "top", placement: "parent", Icon: ArrowUp, at: "left-1/2 -translate-x-1/2 bottom-full", text: "above" },
  { side: "left", placement: "parallel", Icon: ArrowLeft, at: "right-full top-1/2 -translate-y-1/2", text: "at the same level as" },
  { side: "right", placement: "parallel", Icon: ArrowRight, at: "left-full top-1/2 -translate-y-1/2", text: "at the same level as" },
  { side: "bottom", placement: "child", Icon: ArrowDown, at: "left-1/2 -translate-x-1/2 top-full", text: "below" },
];

// middle of that side of the card, in screen pixels
const edge = (r, side) => ({
  x: side === "left" ? r.left : side === "right" ? r.right : (r.left + r.right) / 2,
  y: side === "top" ? r.top : side === "bottom" ? r.bottom : (r.top + r.bottom) / 2,
});

const cardAt = (x, y) => {
  const el = document.elementFromPoint(x, y)?.closest("[data-org-node]");
  return el ? Number(el.dataset.orgNode) : null;
};

/** The four arrows of one card. `connect` = { set(state | null), link(node, placement, targetId) }. */
export function CardArrows({ node, hasToggle, pinned, disabled, connect }) {
  const press = useRef(null);

  const base = (e, s) => ({
    node, side: s.side, placement: s.placement, text: s.text,
    from: edge(e.currentTarget.parentElement.querySelector("[data-org-node]").getBoundingClientRect(), s.side),
  });
  const targetOf = (e) => {
    const id = cardAt(e.clientX, e.clientY);
    return id === node.id ? null : id;
  };

  return SIDES.map((s) => (
    <button
      key={s.side}
      type="button"
      disabled={disabled}
      title={`Add ${s.text} ${node.designation}. Drag to connect to another card.`}
      aria-label={`Add ${s.text} ${node.designation} (${s.side})`}
      onPointerEnter={(e) => { if (!press.current && e.pointerType === "mouse") connect.set({ ...base(e, s), mode: "preview" }); }}
      onPointerLeave={() => { if (!press.current) connect.set((c) => (c?.mode === "preview" ? null : c)); }}
      onPointerDown={(e) => {
        if (e.button) return;
        e.stopPropagation();                                  // the canvas must not pan
        e.currentTarget.setPointerCapture(e.pointerId);
        press.current = { x: e.clientX, y: e.clientY, moved: false };
      }}
      onPointerMove={(e) => {
        const p = press.current;
        if (!p) return;
        if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) < DRAG_FROM) return;
        p.moved = true;
        connect.set({ ...base(e, s), mode: "draw", to: { x: e.clientX, y: e.clientY }, targetId: targetOf(e) });
      }}
      onPointerUp={(e) => {
        const p = press.current;
        press.current = null;
        if (!p?.moved) return;                                  // a plain click → onClick
        e.currentTarget.dataset.dragged = "1";
        const onCard = cardAt(e.clientX, e.clientY);
        if (onCard === node.id) connect.set(null);
        else if (onCard) { connect.set(null); connect.link(node, s.placement, onCard); }
        else connect.set({ ...base(e, s), mode: "pick", to: { x: e.clientX, y: e.clientY } });
      }}
      onPointerCancel={() => { press.current = null; connect.set(null); }}
      onClick={(e) => {
        e.stopPropagation();
        const dragged = e.currentTarget.dataset.dragged;
        delete e.currentTarget.dataset.dragged;
        if (!dragged) connect.set({ ...base(e, s), mode: "pick" });
      }}
      className={`absolute z-20 w-[22px] h-[22px] flex items-center justify-center text-[#2f7d95] hover:text-white hover:bg-[#4d8ea3] rounded-full touch-none cursor-pointer transition-opacity ${
        pinned ? "opacity-100" : "opacity-0 pointer-events-none group-hover/card:opacity-100 group-hover/card:pointer-events-auto group-focus-within/card:opacity-100 focus-visible:opacity-100"
      } ${s.side === "bottom" && hasToggle ? "left-1/2 ml-[20px] top-full" : s.at}`}
    >
      <s.Icon size={16} strokeWidth={2.5} />
    </button>
  ));
}

const clamp = (v, size, max) => Math.max(8, Math.min(v, max - size - 8));

/** Preview box, the line being drawn, and the designation picker — drawn over the whole page. */
export function ConnectOverlay({ state, unplaced, busy, onPick, onNew, onClose }) {
  const picking = state?.mode === "pick";
  useEffect(() => {
    if (!state) return undefined;
    const esc = (e) => e.key === "Escape" && onClose();
    const away = (e) => { if (picking && !e.target.closest?.("[data-org-picker]")) onClose(); };
    window.addEventListener("keydown", esc);
    window.addEventListener("pointerdown", away);
    window.addEventListener("scroll", away, true);             // the card moved away from the drawing
    window.addEventListener("resize", onClose);
    return () => {
      window.removeEventListener("keydown", esc);
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("scroll", away, true);
      window.removeEventListener("resize", onClose);
    };
  }, [state, picking, onClose]);
  if (!state) return null;

  const { side, from, mode, node, text } = state;
  // where the new box / picker goes: next to that side, or where the line was dropped
  const p = state.to || {
    x: from.x + (side === "right" ? GAP : side === "left" ? -GAP : 0),
    y: from.y + (side === "bottom" ? GAP : side === "top" ? -GAP : 0),
  };
  // above / below, the picker shrinks to the free space rather than covering its own card
  const room = side === "bottom" ? window.innerHeight - p.y - 8 : side === "top" ? p.y - 8 : PICK.h;
  const size = picking ? { w: PICK.w, h: Math.min(PICK.h, Math.max(150, room)) } : BOX;
  const left = clamp(side === "right" ? p.x : side === "left" ? p.x - size.w : p.x - size.w / 2, size.w, window.innerWidth);
  const top = clamp(side === "bottom" ? p.y : side === "top" ? p.y - size.h : p.y - size.h / 2, size.h, window.innerHeight);
  const end = mode === "draw" ? state.to : edge({ left, top, right: left + size.w, bottom: top + size.h },
    { top: "bottom", bottom: "top", left: "right", right: "left" }[side]);

  return createPortal(
    <div className="fixed inset-0 z-[60] pointer-events-none text-[13px]">
      <svg className="absolute inset-0 w-full h-full" aria-hidden="true">
        <defs>
          <marker id="org-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
            <path d="M0,0 L8,4 L0,8 Z" fill="#2f7d95" />
          </marker>
        </defs>
        <path d={elbow(from, end, side)} fill="none" stroke="#2f7d95" strokeWidth="2" strokeLinecap="round" strokeDasharray={mode === "preview" ? "5 4" : undefined} markerEnd="url(#org-arrow)" />
      </svg>
      {mode === "preview" && (
        <div
          className="absolute rounded-lg border border-dashed border-[#2f7d95] bg-[#e3f2f7]/90 flex items-center justify-center text-center px-2 text-[12px] text-[#1c3a5e]"
          style={{ left, top, width: size.w, height: size.h }}
        >
          Click to add {text} {node.designation}
        </div>
      )}
      {picking && (
        <Picker
          title={`Add ${text} ${node.designation}`} // above the card it hangs from its bottom edge, so a short list still touches the line
          style={{ left, width: size.w, maxHeight: size.h, ...(side === "top" ? { bottom: window.innerHeight - top - size.h } : { top }) }}
          unplaced={unplaced} busy={busy} onPick={onPick} onNew={onNew} askLevel={state.placement === "child"}
        />
      )}
    </div>,
    document.body,
  );
}

function Picker({ title, style, unplaced, busy, onPick, onNew, askLevel }) {
  const [gap, setGap] = useState(1);
  const [q, setQ] = useState("");
  const rows = unplaced.filter((r) => `${r.designation} ${r.team || ""} ${peopleOf(r)}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div
      data-org-picker role="dialog" aria-label={title} style={style}
      className="absolute pointer-events-auto bg-white border border-[#4d8ea3] rounded-lg overflow-hidden shadow-lg flex flex-col"
    >
      <div className="bg-[#d6e6f2] border-b border-[#b5b5b5] px-2 py-1 font-semibold break-words">{title}</div>
      {unplaced.length ? (
        <>
          {askLevel && (
            <div className="flex border-b border-[#b5b5b5]" role="group" aria-label="Show as">
              {["Child", "Grandchild"].map((t, i) => (
                <button key={t} type="button" aria-pressed={gap === i + 1} onClick={() => setGap(i + 1)}
                  title={i ? "Reports here, but is shown one level lower" : "Shown on the next level"}
                  className={`flex-1 h-7 text-[12px] cursor-pointer ${gap === i + 1 ? "bg-[#7fc3d4] font-semibold" : "bg-white hover:bg-[#e3f2f7]"}`}>{t}</button>
              ))}
            </div>
          )}
          <input
            autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search designation or person"
            aria-label="Search designation or person" className="border-b border-[#b5b5b5] px-2 h-8 outline-none"
            onKeyDown={(e) => { if (e.key === "Enter" && rows.length && !busy) { e.preventDefault(); onPick(rows[0], gap); } }}
          />
          <div className="overflow-auto">
            {rows.map((r) => (
              <button
                key={roleKey(r)} type="button" disabled={busy} onClick={() => onPick(r, gap)}
                className="block w-full text-left px-2 py-1 border-b border-[#e2e2e2] hover:bg-[#e3f2f7] focus-visible:bg-[#e3f2f7] outline-none cursor-pointer disabled:opacity-60"
              >
                <span className="block font-semibold break-words">{r.designation}</span>
                <span className="block text-[12px] text-gray-600 break-words">{[r.team, peopleOf(r)].filter(Boolean).join(" · ")}</span>
              </button>
            ))}
            {!rows.length && <div className="px-2 py-3 text-gray-600">No match</div>}
          </div>
        </>
      ) : (
        <div className="px-2 py-2 text-gray-700">
          Every designation is already placed. Drag the arrow to a card to connect them, or create a new one.
        </div>
      )}
      <button
        type="button" disabled={busy} onClick={() => onNew(gap)}
        className="shrink-0 h-8 px-2 text-left font-semibold text-[#1c5a99] border-t border-[#b5b5b5] bg-[#f2f8fb] hover:bg-[#e3f2f7] cursor-pointer disabled:opacity-60"
      >
        + New designation
      </button>
    </div>
  );
}
