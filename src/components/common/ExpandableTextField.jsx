"use client";

import { useEffect, useRef, useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { Button } from "@/components/ui/button";

import { Maximize2 } from "lucide-react";

import { getInputClass } from "@/lib/formStyles";
import { formScopeOf, FIELD_SELECTOR, isField, isUsable } from "@/lib/formKeyboard";

// next / previous field or button the Tab key would reach (after an inline edit closes)
function tabTarget(from, dir) {
  const all = Array.from(
    document.querySelectorAll(`${FIELD_SELECTOR}, button, a[href], [tabindex]:not([tabindex="-1"])`),
  ).filter((n) => n === from || ((isField(n) ? isUsable(n) : !n.disabled) && n.tabIndex >= 0 && n.getClientRects().length));
  const i = all.indexOf(from);
  return all[i + dir] || null;
}

export default function ExpandableTextField({
  value = "",

  onChange,

  disabled = false,

  error,

  placeholder = "Enter text",

  title = "Text",

  subHeader = "Add a detailed description.",

  minHeight = "min-h-[42px]",

  modalHeight = "min-h-[180px]",

  className = "",
}) {
  const [open, setOpen] = useState(false);

  const [localValue, setLocalValue] = useState("");

  const currentValue = value || "";

  const fieldRef = useRef(null);
  const textRef = useRef(null);
  const inlineRef = useRef(null);

  // ── inline editing (type straight into the box; the big editor is optional) ──
  // typing / click / F2 / Space → edit in place in an overlay that grows down
  // (layout does not move). Enter = save + next field, Shift/Alt+Enter = new
  // line, Esc = cancel, Tab = save + move on, Alt+Z or ⤢ = big editor.
  const [inline, setInline] = useState(false);
  const [draft, setDraft] = useState("");
  const cancelled = useRef(false);

  const startInline = (text) => {
    if (disabled) return;
    cancelled.current = false;
    setDraft(text);
    setInline(true);
  };

  const commitInline = (next) => {
    const val = (next ?? draft).replace(/\s+$/, "");
    setInline(false);
    if (cancelled.current || val === currentValue) return;
    onChange?.(val);
    fieldRef.current?.dispatchEvent(
      new CustomEvent("erp:field-change", { bubbles: true, detail: { before: currentValue, after: val } }),
    );
  };

  // size the overlay to its text, cursor to the end when it opens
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
    t.style.height = `${Math.min(t.scrollHeight + 2, 240)}px`;
  }, [draft, inline]);

  // Esc inside a pop-up closes only the inline editor (Radix listens on document capture)
  useEffect(() => {
    if (!inline) return;
    const onEsc = (e) => {
      if (e.key !== "Escape" || e.target !== inlineRef.current) return;
      e.preventDefault();
      e.stopPropagation();
      cancelled.current = true;
      setInline(false);
      requestAnimationFrame(() => fieldRef.current?.focus());
    };
    window.addEventListener("keydown", onEsc, true);
    return () => window.removeEventListener("keydown", onEsc, true);
  }, [inline]);

  const onInlineKeyDown = (e) => {
    const t = e.currentTarget;
    if (e.key === "Enter" && (e.shiftKey || e.altKey) && !e.ctrlKey && !e.metaKey) {
      // new line (Alt+Enter like Excel)
      e.preventDefault();
      const { selectionStart: a, selectionEnd: b, value } = t;
      const v = `${value.slice(0, a)}\n${value.slice(b)}`;
      setDraft(v);
      requestAnimationFrame(() => t.setSelectionRange(a + 1, a + 1));
      return;
    }
    if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) {
      // save and go on like any field: the field passes Enter to the form / table
      e.preventDefault();
      commitInline(t.value);
      requestAnimationFrame(() => {
        const f = fieldRef.current;
        if (!f) return;
        f.focus();
        f.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
      });
      return;
    }
    if (e.key === "Tab" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      commitInline(t.value);
      const dir = e.shiftKey ? -1 : 1;
      requestAnimationFrame(() => {
        const f = fieldRef.current;
        const next = f && tabTarget(f, dir);
        (next || f)?.focus();
      });
      return;
    }
    if (e.code === "KeyZ" && e.altKey && !e.ctrlKey && !e.metaKey) {
      // big editor with what was typed so far
      e.preventDefault();
      cancelled.current = true;
      setInline(false);
      setLocalValue(t.value);
      setOpen(true);
    }
  };

  const handleOpen = (startText) => {
    setLocalValue(typeof startText === "string" ? startText : currentValue);
    setOpen(true);
  };

  // paste / fill down / undo from an item table (components/erp-grid)
  useEffect(() => {
    const el = fieldRef.current;
    if (!el) return;
    const onSetText = (e) => {
      if (disabled) return;
      onChange?.(String(e.detail?.text ?? "").trim());
      e.detail.ok = true;
    };
    el.addEventListener("erp:set-text", onSetText);
    return () => el.removeEventListener("erp:set-text", onSetText);
  }, [disabled, onChange]);

  // Keys on the field (not editing):
  //   typing → edit in place, the letter is added at the end
  //   F2 / Space → edit in place, cursor at the end
  //   Alt+↓ / Alt+Z → the big editor
  //   Enter → next field inside entry forms and item tables, else the big editor
  const handleKeyDown = (e) => {
    if (e.ctrlKey || e.metaKey) return;
    if (e.key === "Enter") {
      if (!disabled && (e.currentTarget.closest("td") || formScopeOf(e.currentTarget))) return;
      e.preventDefault();
      handleOpen();
      return;
    }
    if ((e.altKey && e.key === "ArrowDown") || (e.altKey && e.code === "KeyZ")) {
      e.preventDefault();
      handleOpen();
      return;
    }
    if (disabled) return;
    if (e.key === "F2" || e.key === " ") {
      e.preventDefault();
      startInline(currentValue);
      return;
    }
    if (!e.altKey && e.key.length === 1) {
      e.preventDefault();
      startInline(currentValue + e.key);
    }
  };

  const handleClose = () => {
    setLocalValue(currentValue);
    setOpen(false);
  };

  const handleSave = () => {
    const trimmed = localValue.trim();

    onChange?.(trimmed);
    // one undo step for Ctrl+Z (lib/formHistory.js)
    if (trimmed !== currentValue) {
      fieldRef.current?.dispatchEvent(
        new CustomEvent("erp:field-change", { bubbles: true, detail: { before: currentValue, after: trimmed } }),
      );
    }

    setOpen(false);
  };

  const showExpand = currentValue.length > 40;

  return (
    <>
      {/* FIELD */}

      <div className="relative min-w-0">
      <div
        ref={fieldRef}
        role="button"
        data-text-field // looks like a field: event-day themes do not dress it as a button
        tabIndex={0}
        aria-disabled={disabled || undefined}
        aria-label={title}
        data-value={currentValue}
        onClick={() => (disabled ? handleOpen() : startInline(currentValue))}
        onDoubleClick={() => !disabled && handleOpen()}
        onKeyDown={handleKeyDown}
        aria-hidden={inline || undefined}
        className={`expandable-field ${inline ? "!hidden" : ""} ${className}
          relative

          ${getInputClass(error, disabled)}

          ${minHeight}

          px-3
          py-2

          flex
          items-center
          min-w-0
          overflow-hidden

          cursor-pointer
        `}
      >
        {currentValue ? (
          <p
            className={`
              text-sm
              leading-4
              pr-7
              overflow-hidden
  text-ellipsis
  whitespace-nowrap
  block
  w-full
  ${disabled ? "text-[#6f7b6f]" : "text-black"}
            `}
          >
            {currentValue}
          </p>
        ) : (
          <p
            className="
              text-sm
              text-gray-400
              pr-7
              overflow-hidden
              text-ellipsis
              whitespace-nowrap
              block
              w-full
            "
          >
            {placeholder}
          </p>
        )}

        <button
          type="button"
          tabIndex={-1}
          title="Open full text (Alt+Z)"
          aria-label="Open full text"
          onClick={(e) => {
            e.stopPropagation();
            handleOpen();
          }}
          className="absolute top-1/2 right-1.5 -translate-y-1/2 p-0.5 rounded text-gray-400 hover:text-[#1c3a5e] hover:bg-black/5 cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* inline editor: takes the box's place and grows with the text, so the
          section / table row grows with it (nothing is covered or cut off) */}
      {inline && (
        <>
        <textarea
          ref={inlineRef}
          value={draft}
          rows={1}
          aria-label={title}
          placeholder={placeholder}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onInlineKeyDown}
          onBlur={(e) => commitInline(e.target.value)}
          className={`erp-inline-edit block w-full ${minHeight} resize-none pl-3 pr-7 py-[6px] text-sm leading-5 text-black outline-none`}
        />
        <button
          type="button"
          tabIndex={-1}
          title="Open full text (Alt+Z)"
          aria-label="Open full text"
          // keep the cursor in the text while clicking
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            cancelled.current = true;
            setLocalValue(inlineRef.current?.value ?? draft);
            setInline(false);
            setOpen(true);
          }}
          className="absolute top-[7px] right-1.5 p-0.5 rounded text-gray-500 hover:text-[#1c3a5e] hover:bg-black/5 cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
        </>
      )}
      </div>

      {/* MODAL */}

      <Dialog
        open={open}
        onOpenChange={(val) => {
          if (!val) handleClose();
          else setOpen(true);
        }}
      >
        <DialogContent
          className="
            sm:max-w-[min(960px,calc(100%-2rem))]
          "
          onOpenAutoFocus={(e) => {
            // cursor at the end of the text, ready to continue typing
            const t = textRef.current;
            if (!t) return;
            e.preventDefault();
            t.focus();
            const n = t.value.length;
            t.setSelectionRange(n, n);
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {/* SUB HEADER — only renders if prop provided */}
            {subHeader && (
              <p className="text-[13px] text-[#666] mt-1">{subHeader}</p>
            )}
          </DialogHeader>

          {/* TEXTAREA */}

          <textarea
            ref={textRef}
            value={open ? localValue : currentValue}
            disabled={disabled}
            onChange={(e) => setLocalValue(e.target.value)}
            placeholder={placeholder}
            className={`
              w-full
              ${modalHeight}
              border
              rounded-md
              p-3
              text-sm
              resize-none
              outline-none
              focus:ring-2
              focus:ring-slate-300
              ${disabled ? "bg-[#dff4df] text-[#6f7b6f]" : "bg-white text-black"}
            `}
          />

          {/* FOOTER */}
          <div className="flex justify-between items-center pt-2">
            {/* CHAR COUNT */}
            <span className="text-[12px] text-[#888]">
              Character Count : {localValue.trim().length}
            </span>

            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={handleClose}>
                Close
              </Button>

              {!disabled && (
                <Button type="button" onClick={handleSave} data-shortcut="save" title="Save (Ctrl+Enter)">
                  Save
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
