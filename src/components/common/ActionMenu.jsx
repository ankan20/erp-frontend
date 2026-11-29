"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MoreVertical } from "lucide-react";

/**
 * "⋮" button that opens a small menu of row actions.
 * items: [{ label, icon: LucideIcon, onClick, tone: "danger" | undefined, hidden }]
 * The menu is fixed to the viewport, so it is not cut off by scrolling tables; it closes on
 * a pick, a click outside, Esc or scroll.
 */
export default function ActionMenu({ items = [], label = "Actions", align = "right" }) {
  const [open, setOpen] = useState(false);
  const btn = useRef(null);
  const menu = useRef(null);

  useLayoutEffect(() => {
    if (!open || !btn.current || !menu.current) return;
    const r = btn.current.getBoundingClientRect();
    const m = menu.current;
    const left = align === "right" ? r.right - m.offsetWidth : r.left;
    const below = r.bottom + 4;
    const top = below + m.offsetHeight > window.innerHeight - 8 ? r.top - m.offsetHeight - 4 : below;
    m.style.left = `${Math.max(8, Math.min(left, window.innerWidth - m.offsetWidth - 8))}px`;
    m.style.top = `${Math.max(8, top)}px`;
  }, [open, align]);

  useEffect(() => {
    if (!open) return;
    const close = (e) => !btn.current?.contains(e.target) && !menu.current?.contains(e.target) && setOpen(false);
    const shut = () => setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    window.addEventListener("keydown", esc);
    window.addEventListener("scroll", shut, true);
    return () => { document.removeEventListener("mousedown", close); window.removeEventListener("keydown", esc); window.removeEventListener("scroll", shut, true); };
  }, [open]);

  const shown = items.filter((i) => !i.hidden);
  return (
    <>
      <button ref={btn} type="button" aria-label={label} title={label} aria-haspopup="menu" aria-expanded={open}
        onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
        className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors ${open ? "bg-gray-100 border-gray-300 text-gray-800" : "bg-white border-gray-200 text-gray-500 hover:bg-gray-50 hover:text-gray-800"}`}>
        <MoreVertical className="w-4 h-4" />
      </button>
      {open && (
        <div ref={menu} role="menu" onClick={(e) => e.stopPropagation()}
          className="fixed z-[70] min-w-[180px] bg-white rounded-lg border border-gray-200 shadow-lg py-1" style={{ top: 0, left: 0 }}>
          {shown.map((i) => (
            <button key={i.label} type="button" role="menuitem"
              onClick={() => { setOpen(false); i.onClick?.(); }}
              className={`w-full flex items-center gap-2 px-3 py-2 text-xs text-left transition-colors ${i.tone === "danger" ? "text-red-600 hover:bg-red-50" : "text-gray-700 hover:bg-gray-50"}`}>
              {i.icon && <i.icon className="w-3.5 h-3.5 shrink-0" />}{i.label}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
