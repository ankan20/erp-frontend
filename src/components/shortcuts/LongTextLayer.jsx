"use client";

// Long text, anywhere — mounted once (FormKeyboard), pages need nothing.
//
//   • A field or table cell whose text does not fit shows "…" and keeps its width
//     (table text cells get .erp-clip — app/erp-theme.css).
//   • Hover it (or put the cursor in it) → a tooltip with the full text.
//   • Alt+Z → the full text in a pop-up: editable when the field is editable
//     (Save / Ctrl+Enter writes it back through the field, one undo step),
//     read-only in view mode. Esc closes, the cursor returns to the field.
//   • Note boxes (ExpandableTextField) already have their own editor: Alt+Z opens it.

import { useCallback, useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FIELD_SELECTOR, isField, isUsable, setFieldValue, readFieldText } from "@/lib/formKeyboard";
import { recordChanges, fieldName } from "@/lib/formHistory";

const SHOW_DELAY = 350;

function textOf(el) {
  if (!el) return "";
  if (isField(el)) return readFieldText(el);
  return (el.innerText || el.textContent || "").trim();
}

// does the visible box cut the text off?
function isCut(el) {
  if (!el) return false;
  if (el.classList?.contains("expandable-field")) {
    const p = el.querySelector("p");
    return !!p && p.scrollWidth > p.clientWidth + 1;
  }
  if (el.tagName === "TEXTAREA") return el.scrollHeight > el.clientHeight + 1;
  if (el.tagName === "SELECT") return false;
  return el.scrollWidth > el.clientWidth + 1;
}

// the element that holds the text under the pointer / cursor
function holderOf(target) {
  if (!target?.closest) return null;
  const field = target.closest(FIELD_SELECTOR);
  if (field && isField(field)) return field.getAttribute("type") === "date" ? null : field;
  const td = target.closest("td");
  if (td && !td.querySelector(FIELD_SELECTOR)) return td;
  const trunc = target.closest(".truncate, .text-ellipsis");
  return trunc || null;
}

// column title for a table cell (used as the pop-up title)
function headerFor(td) {
  const table = td.closest("table");
  const head = table?.tHead?.rows[table.tHead.rows.length - 1];
  if (!head) return "";
  let x = 0;
  for (const c of td.parentElement.cells) {
    if (c === td) break;
    x += c.colSpan || 1;
  }
  let hx = 0;
  for (const th of head.cells) {
    if (x >= hx && x < hx + (th.colSpan || 1)) return (th.innerText || "").replace(/\*/g, "").trim();
    hx += th.colSpan || 1;
  }
  return "";
}

function titleFor(el) {
  if (el.tagName === "TD") return headerFor(el) || "Text";
  const td = el.closest("td");
  if (td) return headerFor(td) || fieldName(el) || "Text";
  const row = el.closest("label, .group, [class*='flex']");
  const label = row?.querySelector("label, span, div")?.innerText?.split("\n")[0];
  return (fieldName(el) || label || "Text").replace(/[:*]/g, "").trim().slice(0, 60);
}

const TEXT_CELL_MIN = 28; // characters before a table text cell is clipped

// keep long plain text from widening item tables
const TEXT_CELL = "table.erp-skin > tbody > tr > td:not(.erp-clip)";
function clipTextCells(cells = document.querySelectorAll(TEXT_CELL)) {
  cells.forEach((td) => {
    if ((td.textContent || "").trim().length < TEXT_CELL_MIN) return;
    if (td.querySelector(FIELD_SELECTOR) || td.querySelector("button, table")) return;
    td.classList.add("erp-clip");
  });
}

// the text cells a change of the page touched: looking at all of them after every change is slow in long tables
function changedCells(list, into) {
  const add = (td) => { if (td?.matches(TEXT_CELL)) into.add(td); };
  list.forEach((m) => {
    add(m.target.closest?.("td"));
    m.addedNodes.forEach((n) => {
      if (n.nodeType !== 1) return;
      if (n.tagName === "TD") add(n);
      else n.querySelectorAll("td").forEach(add);
    });
  });
}

export default function LongTextLayer() {
  const [tip, setTip] = useState(null); // { text, style, hint }
  const [modal, setModal] = useState(null); // { el, title, text, editable }
  const [draft, setDraft] = useState("");
  const timer = useRef(null);
  const hovered = useRef(null);
  const textRef = useRef(null);

  const hide = useCallback(() => {
    clearTimeout(timer.current);
    setTip(null);
  }, []);

  const show = useCallback((el) => {
    if (!el?.isConnected || !isCut(el)) return;
    const text = textOf(el);
    if (!text) return;
    const r = el.getBoundingClientRect();
    const below = window.innerHeight - r.bottom > 140;
    setTip({
      text: text.length > 1200 ? `${text.slice(0, 1200)}…` : text,
      hint: "Alt+Z: open full text",
      style: {
        left: Math.max(8, Math.min(r.left, window.innerWidth - 448)),
        ...(below ? { top: r.bottom + 4 } : { bottom: window.innerHeight - r.top + 4 }),
      },
    });
  }, []);

  const open = useCallback((el) => {
    if (!el) return;
    hide();
    if (el.classList?.contains("expandable-field")) {
      el.click(); // its own editor
      return;
    }
    const editable =
      isField(el) && isUsable(el) && (el.tagName === "TEXTAREA" || (el.tagName === "INPUT" && /^(text|search|)$/.test(el.type || "")));
    const text = textOf(el);
    setDraft(text);
    setModal({ el, title: titleFor(el), text, editable });
  }, [hide]);

  useEffect(() => {
    const onOver = (e) => {
      const el = holderOf(e.target);
      if (el === hovered.current) return;
      hovered.current = el;
      hide();
      if (el) timer.current = setTimeout(() => show(el), SHOW_DELAY);
    };
    const onFocus = (e) => {
      const el = holderOf(e.target);
      hide();
      if (el && isField(el)) timer.current = setTimeout(() => show(el), SHOW_DELAY);
    };
    const onKey = (e) => {
      if (e.defaultPrevented) return;
      // Alt+Z (Option+Z on a Mac) — by physical key, so it works on every layout
      if (e.code === "KeyZ" && e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        // the text that is cut off: the field with the cursor first, then the one
        // under the pointer; a focused text box opens even when it fits
        const focused = holderOf(document.activeElement);
        const hover = hovered.current;
        const el = [focused, hover].find((x) => x && isCut(x)) ||
          (focused && /^(INPUT|TEXTAREA)$/.test(focused.tagName) && focused.getAttribute("role") !== "combobox" ? focused : null);
        if (!el || document.querySelector('[role="dialog"][data-state="open"]')) return;
        e.preventDefault();
        open(el);
        return;
      }
      if (!["Shift", "Alt", "Control", "Meta"].includes(e.key)) hide();
    };
    const onScroll = () => hide();

    document.addEventListener("mouseover", onOver);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", hide, true);
    window.addEventListener("scroll", onScroll, true);

    clipTextCells();
    let pending = null;
    const changed = new Set();
    const mo = new MutationObserver((list) => {
      changedCells(list, changed);
      if (pending || !changed.size) return;
      pending = requestAnimationFrame(() => {
        pending = null;
        clipTextCells(changed);
        changed.clear();
      });
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      document.removeEventListener("mouseover", onOver);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", hide, true);
      window.removeEventListener("scroll", onScroll, true);
      mo.disconnect();
      clearTimeout(timer.current);
    };
  }, [hide, show, open]);

  const save = () => {
    const { el, text } = modal;
    if (draft !== text && el.isConnected && setFieldValue(el, draft)) {
      recordChanges([{ el, before: text, after: draft }]);
    }
    setModal(null);
  };

  return (
    <>
      {tip && (
        <div className="erp-tip" style={tip.style} role="tooltip">
          {tip.text}
          <span className="erp-tip-hint">{tip.hint}</span>
        </div>
      )}

      <Dialog open={!!modal} onOpenChange={(v) => !v && setModal(null)}>
        <DialogContent
          className="sm:max-w-[min(960px,calc(100%-2rem))]"
          data-sync-ignore
          onOpenAutoFocus={(e) => {
            const t = textRef.current;
            if (!t) return;
            e.preventDefault();
            t.focus();
            const n = t.value.length;
            t.setSelectionRange(n, n);
          }}
        >
          <DialogHeader>
            <DialogTitle className="text-[15px] text-[var(--erp-ink)]">{modal?.title}</DialogTitle>
            <p className="text-[12px] text-gray-500">
              {modal?.editable ? "Edit the full text. Ctrl+Enter saves, Esc closes." : "Full text (read only). Esc closes."}
            </p>
          </DialogHeader>
          <textarea
            ref={textRef}
            value={draft}
            readOnly={!modal?.editable}
            onChange={(e) => setDraft(e.target.value)}
            data-enter="native"
            className={`w-full min-h-[200px] max-h-[60vh] resize-y rounded-sm border border-[var(--erp-panel-border)] p-3 text-[13px] leading-relaxed outline-none focus:bg-[var(--erp-focus-bg)] ${
              modal?.editable ? "bg-white text-black" : "bg-[var(--erp-readonly-bg)] text-gray-700"
            }`}
          />
          <div className="flex items-center justify-between pt-1">
            <span className="text-[12px] text-gray-500">{draft.length} characters</span>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setModal(null)}>
                Close
              </Button>
              {modal?.editable && (
                <Button type="button" onClick={save} data-shortcut="save" title="Save (Ctrl+Enter)">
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
