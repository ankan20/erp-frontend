"use client";

// Table tools shown on top of every editable table (mounted once in FormKeyboard):
//  • right-click menu (Shift+F10 / Menu key from the keyboard; Shift+right-click
//    still opens the browser's own menu)
//  • selection status bar: lines × columns, and Sum / Avg / Min / Max of the numbers
//  • short notices after paste / fill / clear / copy ("Pasted 3 lines × 4 columns…")
// The grid engine (components/erp-grid/gridKeyboard.js) does the work and sends
// "erp:grid-selection" / "erp:grid-notice" / "erp:grid-menu" events.

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ClipboardPaste, Copy, CopyPlus, Eraser, ArrowDownToLine, Rows3, Scissors,
  SquareStack, Plus, Trash2, Undo2, Redo2, TableProperties,
} from "lucide-react";
import Kbd from "./Kbd";
import { gridActions, selectionStats } from "@/components/erp-grid/gridKeyboard";
import { gridCellOf } from "@/components/erp-grid/gridDom";

const fmt = (v, d) =>
  Number(v).toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });

function menuItems(st) {
  const edit = !!st?.editable;
  return [
    [
      { id: "cut", label: "Cut", keys: "Ctrl+X", icon: Scissors, run: () => gridActions.cut(), disabled: !edit },
      { id: "copy", label: "Copy", keys: "Ctrl+C", icon: Copy, run: () => gridActions.copy() },
      { id: "copyh", label: "Copy with headings", icon: TableProperties, run: () => gridActions.copy(true) },
      { id: "paste", label: "Paste", keys: "Ctrl+V", icon: ClipboardPaste, run: () => gridActions.paste(), disabled: !edit },
    ],
    [
      { id: "fill", label: "Fill down", keys: "Ctrl+D", icon: ArrowDownToLine, run: () => gridActions.fillDown(), disabled: !edit },
      { id: "clear", label: "Clear cells", keys: "Delete", icon: Eraser, run: () => gridActions.clear(), disabled: !edit },
    ],
    [
      { id: "add", label: "Add line", keys: "Alt+I", icon: Plus, run: () => gridActions.addLine(), disabled: !st?.canAdd },
      { id: "dup", label: "Duplicate line", keys: "Alt+Shift+D", icon: CopyPlus, run: () => gridActions.duplicateLine(), disabled: !st?.canAdd || !st?.onLine },
      { id: "remove", label: "Remove line", keys: "Alt+R", icon: Trash2, run: () => gridActions.removeLine(), disabled: !st?.canRemove, danger: true },
    ],
    [
      { id: "line", label: "Select line", icon: Rows3, run: () => gridActions.selectLine(), disabled: !st?.onLine },
      { id: "all", label: "Select all lines", keys: "Ctrl+A", icon: SquareStack, run: () => gridActions.selectAll() },
    ],
    [
      { id: "undo", label: "Undo", keys: "Ctrl+Z", icon: Undo2, run: () => gridActions.undo(), disabled: !st?.canUndo },
      { id: "redo", label: "Redo", keys: "Ctrl+Y", icon: Redo2, run: () => gridActions.redo(), disabled: !st?.canRedo },
    ],
  ];
}

function GridMenu({ at, onClose }) {
  const ref = useRef(null);
  const [st] = useState(() => gridActions.state());
  const groups = menuItems(st);
  const flat = groups.flat();
  const [active, setActive] = useState(() => flat.findIndex((i) => !i.disabled));
  const activeRef = useRef(active);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);
  const [pos, setPos] = useState({ left: at.x, top: at.y });
  // where the focus was (the cell / line) — it goes back there when the menu closes
  const [returnTo] = useState(() => (typeof document !== "undefined" ? document.activeElement : null));
  const close = useCallback(() => {
    onClose();
    gridActions.restoreFocus(returnTo);
  }, [onClose, returnTo]);

  // keep the menu inside the window
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const left = Math.max(8, Math.min(at.x, window.innerWidth - r.width - 8));
    const top = at.y + r.height + 8 > window.innerHeight ? Math.max(8, at.y - r.height) : at.y;
    setPos({ left, top });
    el.focus({ preventScroll: true });
  }, [at]);

  const run = useCallback(
    (item) => {
      if (!item || item.disabled) return;
      close();
      // after the menu is gone, so the cell has its focus back first
      requestAnimationFrame(() => item.run());
    },
    [close],
  );

  const onKeyDown = (e) => {
    // step from the latest position (fast key presses must not reuse an old one)
    const step = (d) => {
      e.preventDefault();
      setActive((cur) => {
        let i = cur;
        for (let n = 0; n < flat.length; n++) {
          i = (i + d + flat.length) % flat.length;
          if (!flat[i].disabled) break;
        }
        return i;
      });
    };
    if (e.key === "ArrowDown") step(1);
    else if (e.key === "ArrowUp") step(-1);
    else if (e.key === "Home") { e.preventDefault(); setActive(flat.findIndex((i) => !i.disabled)); }
    else if (e.key === "End") { e.preventDefault(); setActive(flat.length - 1 - [...flat].reverse().findIndex((i) => !i.disabled)); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); run(flat[activeRef.current]); }
    else if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); e.stopPropagation(); close(); }
  };

  // index of each group's first item in the flat list (keyboard order)
  const starts = groups.map((_, gi) => groups.slice(0, gi).reduce((n, g) => n + g.length, 0));
  return (
    <div
      ref={ref}
      role="menu"
      aria-label="Table actions"
      tabIndex={-1}
      className="erp-grid-menu"
      style={{ left: pos.left, top: pos.top }}
      onKeyDown={onKeyDown}
      onMouseDown={(e) => e.preventDefault()}
      data-kb-owns="all"
    >
      {groups.map((g, gi) => (
        <div key={gi} className="erp-grid-menu-group" role="group">
          {g.map((item, ii) => {
            const i = starts[gi] + ii;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                aria-disabled={item.disabled || undefined}
                className={`erp-grid-menu-item ${i === active ? "is-active" : ""} ${item.danger ? "is-danger" : ""}`}
                onMouseEnter={() => !item.disabled && setActive(i)}
                onClick={() => run(item)}
                tabIndex={-1}
              >
                <Icon size={14} aria-hidden className="erp-grid-menu-icon" />
                <span className="erp-grid-menu-label">{item.label}</span>
                {item.keys ? <Kbd combo={item.keys} className="erp-grid-menu-keys" /> : null}
              </button>
            );
          })}
        </div>
      ))}
      <div className="erp-grid-menu-foot">Shift + right-click: browser menu</div>
    </div>
  );
}

export default function GridTools() {
  const [stats, setStats] = useState(null);
  const [note, setNote] = useState(null);
  const [menu, setMenu] = useState(null);
  const noteTimer = useRef(0);

  useEffect(() => {
    const onSel = (e) => setStats(e.detail);
    const onNote = (e) => {
      clearTimeout(noteTimer.current);
      setNote({ ...e.detail, key: Date.now() });
      noteTimer.current = setTimeout(() => setNote(null), e.detail.tone === "warn" ? 6000 : 3500);
    };
    const onMenuKey = (e) => setMenu({ x: e.detail.x, y: e.detail.y });
    const onContext = (e) => {
      if (e.shiftKey) return; // Shift+right-click: the browser's own menu
      const grid = gridCellOf(e.target) || (() => {
        const td = e.target.closest?.("td");
        return td && td.closest("table") ? { td } : null;
      })();
      if (!grid?.td || !grid.td.closest("table")?.querySelector("input, select, textarea, [role=combobox], [data-kb-field]")) return;
      if (!gridActions.prepare(grid.td, e.clientY)) return;
      e.preventDefault();
      setMenu({ x: e.clientX, y: e.clientY });
    };
    // typing / undo inside a table: refresh the totals of the selected block
    let raf = 0;
    const onInput = (e) => {
      if (!e.target?.closest?.("td")) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setStats(selectionStats()));
    };
    document.addEventListener("input", onInput, true);
    document.addEventListener("erp:grid-selection", onSel);
    document.addEventListener("erp:grid-notice", onNote);
    document.addEventListener("erp:grid-menu", onMenuKey);
    document.addEventListener("contextmenu", onContext);
    return () => {
      document.removeEventListener("input", onInput, true);
      cancelAnimationFrame(raf);
      document.removeEventListener("erp:grid-selection", onSel);
      document.removeEventListener("erp:grid-notice", onNote);
      document.removeEventListener("erp:grid-menu", onMenuKey);
      document.removeEventListener("contextmenu", onContext);
      clearTimeout(noteTimer.current);
    };
  }, []);

  // close the menu on an outside click, scroll or resize
  useEffect(() => {
    if (!menu) return;
    const close = (e) => {
      if (e?.target?.closest?.(".erp-grid-menu")) return;
      setMenu(null);
    };
    const t = setTimeout(() => {
      document.addEventListener("mousedown", close, true);
      window.addEventListener("resize", close);
      document.addEventListener("scroll", close, true);
    }, 0);
    return () => {
      clearTimeout(t);
      document.removeEventListener("mousedown", close, true);
      window.removeEventListener("resize", close);
      document.removeEventListener("scroll", close, true);
    };
  }, [menu]);

  const showStats = stats && stats.cells > 1;

  return (
    <>
      {menu ? <GridMenu key={`${menu.x},${menu.y}`} at={menu} onClose={() => setMenu(null)} /> : null}
      <div className="erp-grid-status" aria-live="polite">
        {note ? (
          <div key={note.key} className={`erp-grid-note ${note.tone === "warn" ? "is-warn" : ""}`} role="status">
            {note.text}
          </div>
        ) : null}
        {showStats ? (
          <div className="erp-grid-stats" role="status" aria-label="Selection">
            <span>
              {stats.lines} {stats.lines === 1 ? "line" : "lines"} × {stats.columns} {stats.columns === 1 ? "column" : "columns"}
            </span>
            {stats.numbers > 0 ? (
              <>
                <span className="erp-grid-stats-sum">Sum {fmt(stats.sum, stats.decimals)}</span>
                {stats.numbers > 1 ? (
                  <>
                    <span>Avg {fmt(stats.avg, Math.max(stats.decimals, 2))}</span>
                    <span>Min {fmt(stats.min, stats.decimals)}</span>
                    <span>Max {fmt(stats.max, stats.decimals)}</span>
                  </>
                ) : null}
                <span className="erp-grid-stats-dim">{stats.numbers} of {stats.cells} numbers</span>
              </>
            ) : (
              <span className="erp-grid-stats-dim">{stats.filled} of {stats.cells} filled</span>
            )}
          </div>
        ) : null}
      </div>
    </>
  );
}
