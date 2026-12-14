"use client";

// Shortcut tooltips — hover (or reach with Tab) any button that has a keyboard
// shortcut and a small tip shows what it does and its keys, e.g.
//     Save as Draft   [Ctrl] + [S]
// Keys come from config/shortcuts.config.js (data-shortcut="draft" → Ctrl+S), or
// from a key written in the button's title ("Shortcut: Alt+I", "(Ctrl+Enter)").
// The browser's plain title tooltip is hidden while ours shows. Mounted once
// (FormKeyboard); pages need nothing.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { SHORTCUTS } from "@/config/shortcuts.config";
import Kbd from "./Kbd";

const DELAY = 380;
const KEY_IN_TITLE = /\b((?:Ctrl|Alt|Shift|Cmd)\+[A-Za-z0-9←→↑↓]+(?:\+[A-Za-z0-9]+)?|F\d{1,2})\b/g;

// data-shortcut name → shortcut entry (first one that targets it)
const BY_TARGET = (() => {
  const map = {};
  for (const s of SHORTCUTS) {
    for (const t of s.target || []) if (!map[t]) map[t] = s;
  }
  // buttons named by the engine but not in "target" lists
  map["delete-row"] = { keys: ["Alt+R"], label: "Remove this line" };
  map.primary = map.primary || { keys: ["Ctrl+Enter"], label: "Confirm" };
  return map;
})();

function tipFor(el) {
  const name = el.getAttribute("data-shortcut");
  const title = el.getAttribute("title") || el.dataset.kbTitle || "";
  const fromTitle = title.match(KEY_IN_TITLE);
  const s = name ? BY_TARGET[name] : null;
  const keys = s ? s.keyLabels || s.keys : fromTitle;
  if (!keys?.length) return null;
  // the button's own short label first ("Add Row", "Save as Draft"), then the
  // aria-label, the shortcut's name, and last what is left of the title
  const visible = (el.innerText || "").trim().split("\n")[0];
  const fromTitleText = title
    .replace(KEY_IN_TITLE, "")
    .replace(/\([^)]*\)/g, "")
    .replace(/shortcut:?/gi, "")
    .replace(/[\s:,–-]+$/, "")
    .trim();
  const text =
    (visible && visible.length <= 32 ? visible : "") ||
    el.getAttribute("aria-label") ||
    s?.label ||
    fromTitleText ||
    "";
  return { text: text.slice(0, 48), keys: keys.slice(0, 2), macControl: !!s?.macControl };
}

const HOST = '[data-shortcut], button[title], a[title], [role="button"][title]';

export default function ShortcutTipLayer() {
  const [tip, setTip] = useState(null);
  const current = useRef(null);
  const timer = useRef(null);
  const tipRef = useRef(null);

  // centred on the button, but never past the window edges
  useLayoutEffect(() => {
    const node = tipRef.current;
    if (!node || tip?.anchor == null) return;
    const w = node.offsetWidth;
    const left = Math.max(6, Math.min(tip.anchor - w / 2, window.innerWidth - w - 6));
    node.style.left = `${left}px`;
    node.style.transform = "none";
    node.style.visibility = "visible";
  }, [tip]);

  useEffect(() => {
    const restoreTitle = (el) => {
      if (el?.dataset.kbTitle !== undefined) {
        el.setAttribute("title", el.dataset.kbTitle);
        delete el.dataset.kbTitle;
      }
    };
    const hide = () => {
      clearTimeout(timer.current);
      document.documentElement.classList.remove("erp-tip-own");
      restoreTitle(current.current);
      current.current = null;
      setTip(null);
    };
    const show = (el) => {
      const t = tipFor(el);
      if (!t || !el.isConnected) return;
      // our tip replaces the browser's plain one
      if (el.hasAttribute("title")) {
        el.dataset.kbTitle = el.getAttribute("title");
        el.removeAttribute("title");
      }
      const r = el.getBoundingClientRect();
      const below = window.innerHeight - r.bottom > 48;
      setTip({
        ...t,
        anchor: r.left + r.width / 2,
        style: {
          left: r.left + r.width / 2,
          visibility: "hidden", // shown once measured and kept inside the window
          ...(below ? { top: r.bottom + 6 } : { bottom: window.innerHeight - r.top + 6 }),
        },
      });
    };
    const target = (node) => {
      const el = node?.closest?.(HOST);
      if (!el || el.disabled || el.closest('[role="listbox"], [role="menu"]')) return null;
      return tipFor(el) ? el : null;
    };
    const onOver = (e) => {
      const el = target(e.target);
      if (el === current.current) return;
      hide();
      if (!el) return;
      current.current = el;
      // a button that also has its own tooltip: only ours (name + keys) shows
      if (el.hasAttribute("data-tooltip-trigger")) document.documentElement.classList.add("erp-tip-own");
      timer.current = setTimeout(() => show(el), DELAY);
    };
    const onFocus = (e) => {
      const el = target(e.target);
      if (!el || !el.matches(":focus-visible")) return;
      hide();
      current.current = el;
      if (el.hasAttribute("data-tooltip-trigger")) document.documentElement.classList.add("erp-tip-own");
      timer.current = setTimeout(() => show(el), 150);
    };
    const onLeave = (e) => {
      if (current.current && (e.type !== "focusout" || e.target === current.current)) hide();
    };

    document.addEventListener("mouseover", onOver);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onLeave);
    document.addEventListener("mousedown", hide, true);
    document.addEventListener("keydown", hide, true);
    window.addEventListener("scroll", hide, true);
    return () => {
      hide();
      document.removeEventListener("mouseover", onOver);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onLeave);
      document.removeEventListener("mousedown", hide, true);
      document.removeEventListener("keydown", hide, true);
      window.removeEventListener("scroll", hide, true);
    };
  }, []);

  if (!tip) return null;
  return (
    <div ref={tipRef} className="erp-key-tip" style={tip.style} role="tooltip">
      {tip.text && <span className="erp-key-tip-text">{tip.text}</span>}
      {tip.keys.map((k, i) => (
        <span key={k} className="inline-flex items-center gap-1">
          {i > 0 && <span className="text-[10px] opacity-70">or</span>}
          <Kbd combo={k} macControl={tip.macControl} />
        </span>
      ))}
    </div>
  );
}
