"use client";

// ExpandableTextCell — text inside an item-table cell (Item Name, Description…).
//
// Keyboard (same as every note box of the app):
//   Tab / Enter / ← → / ↑ ↓      reach it like any cell (it is a real field now)
//   type, click, F2, Space       edit right in the cell — it grows taller, the row grows
//   Enter                        save, next cell      Shift+Enter / Alt+Enter  new line
//   Esc                          cancel               Tab  save, move on
//   Alt+Z / Alt+↓ / ⤢           big editor (Ctrl+Enter = Done, Esc = close)
// Paste / fill down / undo of the item table write into it (erp:set-text).

import { useState, useRef, useEffect, useLayoutEffect } from "react";
import { Maximize2, X } from "lucide-react";

export default function ExpandableTextCell({
  value       = "",
  onChange,
  disabled    = false,
  placeholder = "—",
  label       = "Description",
  textSize    = "text-[11px]",
  lineClamp   = 1,
  className   = "",
}) {
  const [open, setOpen]             = useState(false);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [inline, setInline]         = useState(false);
  const [draft, setDraft]           = useState("");
  const textRef     = useRef(null);
  const textareaRef = useRef(null);
  const inlineRef   = useRef(null);
  const cancelled   = useRef(false);

  // Detect whether the text is actually truncated
  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el) return;
    const check = () => {
      if (lineClamp === 1) {
        setIsOverflowing(el.scrollWidth > el.clientWidth + 1);
      } else {
        setIsOverflowing(el.scrollHeight > el.clientHeight + 1);
      }
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [value, lineClamp, inline]);

  // Esc closes the big editor (window capture: before any page-level handler)
  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      requestAnimationFrame(() => textRef.current?.focus());
    };
    window.addEventListener("keydown", close, true);
    return () => window.removeEventListener("keydown", close, true);
  }, [open]);

  // Focus + move cursor to end when modal opens in edit mode
  useEffect(() => {
    if (!open || disabled || !textareaRef.current) return;
    textareaRef.current.focus();
    const len = textareaRef.current.value.length;
    textareaRef.current.setSelectionRange(len, len);
  }, [open, disabled]);

  // inline editor: cursor at the end, height follows the text
  useEffect(() => {
    const t = inlineRef.current;
    if (!inline || !t) return;
    t.focus();
    const n = t.value.length;
    t.setSelectionRange(n, n);
  }, [inline]);
  useEffect(() => {
    const t = inlineRef.current;
    if (!t) return;
    t.style.height = "auto";
    t.style.height = `${Math.min(t.scrollHeight + 2, 200)}px`;
  }, [draft, inline]);

  // paste / fill down / undo from the item table (components/erp-grid). The box is a new element after
  // every in-place edit (`inline`), so it has to listen again
  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    const onSetText = (e) => {
      if (disabled) return;
      onChange?.(String(e.detail?.text ?? ""));
      e.detail.ok = true;
    };
    el.addEventListener("erp:set-text", onSetText);
    return () => el.removeEventListener("erp:set-text", onSetText);
  }, [disabled, onChange, inline]);

  const canOpen = isOverflowing || !disabled;

  const startInline = (text) => {
    if (disabled) return;
    cancelled.current = false;
    setDraft(text);
    setInline(true);
  };

  const commit = (text) => {
    setInline(false);
    if (cancelled.current) return;
    const v = text.replace(/\s+$/, "");
    if (v !== value) {
      onChange?.(v);
      textRef.current?.dispatchEvent(
        new CustomEvent("erp:field-change", { bubbles: true, detail: { before: value, after: v } }),
      );
    }
  };

  const openBig = () => {
    if (!canOpen) return;
    setOpen(true);
  };

  const onCellKeyDown = (e) => {
    if (e.ctrlKey || e.metaKey) return;
    if ((e.altKey && (e.key === "ArrowDown" || e.code === "KeyZ")) ) {
      e.preventDefault();
      openBig();
      return;
    }
    if (disabled || e.altKey) return;
    if (e.key === "F2" || e.key === " ") {
      e.preventDefault();
      startInline(value);
      return;
    }
    if (e.key.length === 1) {
      e.preventDefault();
      startInline(value + e.key);
    }
    // Enter / arrows / Tab: the item table moves to the next cell
  };

  const onInlineKeyDown = (e) => {
    const t = e.currentTarget;
    if (e.key === "Enter" && (e.shiftKey || e.altKey) && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      const { selectionStart: a, selectionEnd: b } = t;
      setDraft(`${t.value.slice(0, a)}\n${t.value.slice(b)}`);
      requestAnimationFrame(() => t.setSelectionRange(a + 1, a + 1));
      return;
    }
    if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      commit(t.value);
      requestAnimationFrame(() => {
        const c = textRef.current;
        if (!c) return;
        c.focus();
        c.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
      });
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      cancelled.current = true;
      setInline(false);
      requestAnimationFrame(() => textRef.current?.focus());
      return;
    }
    if (e.key === "Tab") {
      commit(t.value); // the browser moves on from here
      return;
    }
    if (e.code === "KeyZ" && e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      commit(t.value);
      setOpen(true);
    }
  };

  return (
    <>
      {/* ── CELL CONTENT ───────────────────────────────────────────────── */}
      <div className={`relative w-full overflow-hidden ${className}`}>
        {inline ? (
          <textarea
            ref={inlineRef}
            value={draft}
            rows={1}
            aria-label={label}
            placeholder={placeholder}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onInlineKeyDown}
            onBlur={(e) => commit(e.target.value)}
            className={`erp-inline-edit block w-full resize-none px-1.5 py-0.5 pr-5 leading-tight text-black outline-none ${textSize}`}
          />
        ) : (
          <div
            ref={textRef}
            role="button"
            tabIndex={disabled ? -1 : 0}
            data-kb-field=""
            data-value={value}
            aria-label={label}
            aria-disabled={disabled || undefined}
            onClick={() => (disabled ? canOpen && setOpen(true) : startInline(value))}
            onDoubleClick={() => !disabled && setOpen(true)}
            onKeyDown={onCellKeyDown}
            className={`w-full px-1.5 py-0.5 leading-tight outline-none focus:bg-[var(--erp-focus-bg)] ${isOverflowing ? "pr-5" : "pr-1.5"} ${textSize} ${disabled ? "text-[#9ca3af]" : "text-inherit"} ${canOpen ? "cursor-pointer" : ""}`}
            style={lineClamp === 1 ? {
              overflow:     "hidden",
              whiteSpace:   "nowrap",
              textOverflow: "ellipsis",
            } : {
              display:         "-webkit-box",
              WebkitLineClamp: lineClamp,
              WebkitBoxOrient: "vertical",
              overflow:        "hidden",
              wordBreak:       "break-word",
            }}
          >
            {value || <span className="text-[#bbb] italic">{placeholder}</span>}
          </div>
        )}

        {(isOverflowing || inline) && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              if (inline) commit(inlineRef.current?.value ?? draft);
              setOpen(true);
            }}
            tabIndex={-1}
            className="absolute bottom-0.5 right-0.5 p-0.5 rounded opacity-50 hover:opacity-100 hover:bg-[#e8f0fa] transition"
            title={`Expand ${label} (Alt+Z)`}
          >
            <Maximize2 size={9} className="text-[#3b6ea5]" />
          </button>
        )}
      </div>

      {/* ── MODAL ──────────────────────────────────────────────────────── */}
      {open && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40"
          onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
        >
          {/* role + data-state: the global keys treat it as a pop-up (Ctrl+Enter = Done, not the form's Submit) */}
          <div role="dialog" data-state="open" aria-modal="true" aria-label={label} className="bg-white rounded-md shadow-2xl w-[520px] max-w-[92vw] flex flex-col">

            {/* Header */}
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#d8e6f0] bg-[#eef4fb] rounded-t-md">
              <span className="font-semibold text-[13px] text-[#1c3a5e]">{label}</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-[#888] hover:text-[#333] transition-colors"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            {/* Textarea */}
            <div className="p-4">
              <textarea
                ref={textareaRef}
                value={value}
                onChange={(e) => onChange?.(e.target.value)}
                disabled={disabled}
                placeholder={placeholder}
                rows={7}
                data-enter="native"
                className={`
                  w-full border rounded p-2.5 text-[13px] leading-relaxed resize-none outline-none
                  ${disabled
                    ? "bg-[#f5f5f5] text-[#555] border-[#ddd] cursor-default"
                    : "bg-white text-[#333] border-[#b5b5b5] focus:border-[#3b6ea5] focus:ring-1 focus:ring-[#3b6ea5]/30"
                  }
                `}
              />
              {disabled && (
                <p className="text-[11px] text-[#aaa] mt-1">Read-only</p>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between px-4 pb-4">
              <span className="text-[11px] text-gray-400">
                {value.trim() ? `${value.trim().split(/\s+/).filter(Boolean).length} words` : "0 words"}
              </span>
              <button
                type="button"
                data-shortcut="save"
                onClick={() => {
                  setOpen(false);
                  requestAnimationFrame(() => textRef.current?.focus());
                }}
                className="px-5 py-1.5 bg-[#3b6ea5] text-white text-[13px] rounded hover:brightness-110 transition"
              >
                {disabled ? "Close" : "Done"}
              </button>
            </div>

          </div>
        </div>
      )}
    </>
  );
}
