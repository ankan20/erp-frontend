"use client";

// Searchable select that behaves like a normal text field — the way Tally / SAP
// pick a ledger or an item: put the cursor in it and start typing, matching
// entries appear right under it, Enter takes the highlighted one and moves on.
//
// Same props as the old SearchableSelect (kept as SearchableSelect.legacy.jsx),
// so every page gets it without changes. SearchableSelect.jsx re-exports this file;
// point it back to the legacy file to revert.
//
// Keys (field focused)
//   type            filter the list (every word must match: "cem 53" finds "Cement OPC 53")
//   F4 / Alt+↓      open the list (F4 again closes) — works inside item tables too
//   ↓ / Alt+↓       open the list (inside an item table only Alt+↓, ↓ moves to the next row)
//   click           first click = cursor in the field (like any text box); click again or ▾ = list
//   ↑ ↓ PgUp PgDn   move in the open list
//   Enter           take the highlighted entry and go to the next field
//   Tab             take the highlighted entry (only after typing) and go on
//   Esc             close the list and put the old value back
//   Alt+N           create a new master with the typed name (when the page offers it)
//   Delete / Backspace on an empty field + Enter / Tab   clear (when a clear option exists)

import { startTransition, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Loader2, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFxLite } from "@/lib/fxQuality";

const MAX_SHOWN = 150;
const FIRST_SHOWN = 40; // more than the list shows without scrolling

// position:fixed is measured from the nearest ancestor with transform/translate/filter
// (e.g. a dialog centred with translate). Find it so the dropdown is placed right.
const getFixedContainer = (el) => {
  let node = el?.parentElement;
  while (node && node !== document.body) {
    const st = window.getComputedStyle(node);
    if (
      (st.transform && st.transform !== "none") ||
      (st.translate && st.translate !== "none") ||
      (st.scale && st.scale !== "none") ||
      (st.rotate && st.rotate !== "none") ||
      (st.perspective && st.perspective !== "none") ||
      (st.filter && st.filter !== "none") ||
      (st.backdropFilter && st.backdropFilter !== "none") ||
      /paint|layout|strict|content/.test(st.contain || "")
    ) {
      return node;
    }
    node = node.parentElement;
  }
  return null;
};

const norm = (s) => String(s ?? "").toLowerCase();

// inside an editable item table, ↑ / ↓ belong to the table (previous / next row)
const inGrid = (el) => {
  const td = el?.closest?.("td");
  return !!td && !td.closest('[data-grid="off"]');
};

export function Highlight({ text, words, markClassName = "font-semibold text-[#0b4f8a]" }) {
  if (!words.length || !text) return text;
  const lower = text.toLowerCase();
  const marks = new Array(text.length).fill(false);
  for (const w of words) {
    let i = lower.indexOf(w);
    while (w && i >= 0) {
      for (let k = i; k < i + w.length; k++) marks[k] = true;
      i = lower.indexOf(w, i + w.length);
    }
  }
  const out = [];
  let start = 0;
  for (let i = 1; i <= text.length; i++) {
    if (i === text.length || marks[i] !== marks[start]) {
      const part = text.slice(start, i);
      out.push(marks[start] ? <b key={start} className={markClassName}>{part}</b> : part);
      start = i;
    }
  }
  return out;
}

/** The entries of an open list. A weak device draws the first ones, and the rest once the list is on the screen. */
function ListRows({ rows, active, draw }) {
  const lite = useFxLite();
  const [all, setAll] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => startTransition(() => setAll(true)), 150);
    return () => clearTimeout(t);
  }, []);
  return (all || !lite || active >= FIRST_SHOWN ? rows : rows.slice(0, FIRST_SHOWN)).map(draw);
}

export default function SearchCombobox({
  options = [],
  value,
  onChange,
  placeholder = "Select",
  searchPlaceholder, // kept for compatibility: shown while the list is open and empty
  disabled = false,
  loading = false,
  className = "",
  searchKeys = [],
  labelKey = "label", // or ["name", "code"]
  valueKey = "value",
  emptyText = "No Data Found",
  dropdownPosition = "down",
  labelSeparator = " : ",
  clearLabel = null, // when provided, renders a clear/empty option at the top
  allowCustom = false, // also accept a typed value that is not in the list: onChange(text, null)
  customLabel = (text) => `Use “${text}”`,
  buttonClassName = "", // extra classes for the field (merged, so they can override height/border)
  onCreate, // (typedText) => void — offers “Create new …” (Alt+N) for masters
  createLabel = (text) => (text ? `Create new “${text}”` : "Create new"),
  markClassName, // how the typed words are marked in the list (default: bold blue)
  hasError = false, // red cell / border + aria-invalid (validation)
  id,
  name,
  autoFocus,
  "aria-label": ariaLabel,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(null); // null = not typing, show the selected label
  const [active, setActive] = useState(0);
  const [dropdownStyle, setDropdownStyle] = useState({});

  const wrapperRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const pressed = useRef(false); // the mouse button went down on the list
  const picked = useRef(false); // …and its release took an entry (the click that follows is the same pick)
  const byMouse = useRef(false); // the highlight follows the mouse, not the keys
  const clickStamp = useRef(0); // bumped by typing / picking so a late click-open is dropped
  const listId = useId();

  const labelOf = useCallback(
    (item) =>
      !item
        ? ""
        : Array.isArray(labelKey)
          ? labelKey.map((k) => item[k]).filter((v) => v !== undefined && v !== null && v !== "").join(labelSeparator)
          : String(item[labelKey] ?? ""),
    [labelKey, labelSeparator],
  );

  const keys = useMemo(
    () => (searchKeys.length ? searchKeys : Array.isArray(labelKey) ? labelKey : [labelKey]),
    [searchKeys, labelKey],
  );

  const selectedOption = useMemo(
    () => options.find((item) => String(item[valueKey]) === String(value)),
    [options, value, valueKey],
  );

  const selectedLabel = selectedOption ? labelOf(selectedOption) : allowCustom && value ? String(value) : "";

  const typed = (query ?? "").trim();
  const words = useMemo(() => norm(typed).split(/\s+/).filter(Boolean), [typed]);

  // every typed word must be found in one of the search keys; names that start
  // with the typed text come first
  const filtered = useMemo(() => {
    if (!words.length) return options;
    const scored = [];
    for (const item of options) {
      const hay = keys.map((k) => norm(item[k]));
      if (!words.every((w) => hay.some((h) => h.includes(w)))) continue;
      const label = norm(labelOf(item));
      const first = words[0];
      const score = label.startsWith(norm(typed)) ? 0 : label.startsWith(first) ? 1
        : new RegExp(`(^|[^a-z0-9])${first.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(label) ? 2 : 3;
      scored.push([score, item]);
    }
    return scored.sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  }, [options, keys, words, typed, labelOf]);

  const showCustom =
    allowCustom && typed && !options.some((item) => norm(labelOf(item)) === norm(typed) || norm(item[labelKey]) === norm(typed));
  const showCreate = !!onCreate && (typed ? filtered.length === 0 || !filtered.some((o) => norm(labelOf(o)) === norm(typed)) : true);
  const showClear = !!clearLabel && !typed;

  // rows of the list, in order: clear, custom, options, create
  const rows = useMemo(() => {
    const r = [];
    if (showClear) r.push({ kind: "clear" });
    if (showCustom) r.push({ kind: "custom" });
    filtered.slice(0, MAX_SHOWN).forEach((item) => r.push({ kind: "item", item }));
    if (showCreate) r.push({ kind: "create" });
    return r;
  }, [showClear, showCustom, filtered, showCreate]);

  // ── open / position ───────────────────────────────────────────────────────
  const place = useCallback(() => {
    const anchor = wrapperRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    // closed when its field scrolls out of sight
    if (rect.bottom < 0 || rect.top > window.innerHeight) {
      setOpen(false);
      return;
    }
    const spaceBelow = window.innerHeight - rect.bottom - 4;
    const spaceAbove = rect.top - 4;
    const goUp = dropdownPosition === "up" || (spaceBelow < 160 && spaceAbove > spaceBelow);
    const minWidth = Math.max(rect.width, 220);
    const maxWidth = Math.max(minWidth, Math.min(520, window.innerWidth - 16));
    const left = Math.max(4, Math.min(rect.left, window.innerWidth - minWidth - 8));
    const container = getFixedContainer(anchor);
    const cRect = container ? container.getBoundingClientRect() : null;
    const scrollX = container ? container.scrollLeft : 0;
    const scrollY = container ? container.scrollTop : 0;
    const offsetX = cRect ? cRect.left - scrollX : 0;
    const offsetY = cRect ? cRect.top - scrollY : 0;
    const bottomEdge = cRect ? cRect.bottom - scrollY : window.innerHeight;
    const base = { position: "fixed", left: left - offsetX, minWidth, maxWidth, zIndex: 999999 };
    const next = goUp
        ? { ...base, bottom: bottomEdge - rect.top + 2, maxHeight: Math.min(spaceAbove, 300) }
        : { ...base, top: rect.bottom + 2 - offsetY, maxHeight: Math.min(spaceBelow, 300) };
    setDropdownStyle((prev) => (Object.keys({ ...prev, ...next }).every((k) => prev[k] === next[k]) ? prev : next));
  }, [dropdownPosition]);

  const indexOfSelected = useCallback(
    (list) => {
      const i = list.findIndex((r) => r.kind === "item" && String(r.item[valueKey]) === String(value));
      return i >= 0 ? i : 0;
    },
    [value, valueKey],
  );

  const openList = useCallback(() => {
    if (disabled || loading) return;
    pressed.current = picked.current = byMouse.current = false;
    place();
    setOpen(true);
  }, [disabled, loading, place]);

  const close = useCallback(() => {
    clickStamp.current++;
    setOpen(false);
    setQuery(null);
  }, []);

  // keep the highlight on the selected entry when opening without typing,
  // and on the best match while typing
  useLayoutEffect(() => {
    if (!open) return;
    setActive(query === null ? indexOfSelected(rows) : rows.findIndex((r) => r.kind === "item" || r.kind === "custom") >= 0
      ? rows.findIndex((r) => r.kind === "item" || r.kind === "custom") : 0);
    // only when the list opens or the typed text changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, query]);

  // follow the page / dialog while it scrolls
  useEffect(() => {
    if (!open) return;
    const onMove = (e) => { if (!listRef.current?.contains(e.target)) place(); }; // not for the list's own scrolling
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [open, place]);

  // Esc closes only this list, not the pop-up the field sits in (Radix listens on
  // document in capture phase, so catch it on window first)
  useEffect(() => {
    if (!open) return;
    const onEsc = (e) => {
      if (e.key !== "Escape" || e.target !== inputRef.current) return;
      e.preventDefault();
      e.stopPropagation();
      close();
      requestAnimationFrame(() => {
        // not when the user is already in another field
        if (document.activeElement === inputRef.current) inputRef.current.select();
      });
    };
    window.addEventListener("keydown", onEsc, true);
    return () => window.removeEventListener("keydown", onEsc, true);
  }, [open, close]);

  // highlighted row stays in view
  useEffect(() => {
    // not when the mouse did it: the list would move under the pointer and another entry be taken
    if (!open || byMouse.current) return;
    listRef.current?.querySelector(`[data-row="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  // ── choosing ──────────────────────────────────────────────────────────────
  const choose = useCallback(
    (row) => {
      if (!row) return false;
      if (row.kind === "item") onChange?.(row.item[valueKey], row.item);
      else if (row.kind === "clear") onChange?.("", null);
      else if (row.kind === "custom") onChange?.(typed, null);
      else if (row.kind === "create") onCreate?.(typed);
      close();
      return true;
    },
    [onChange, onCreate, valueKey, typed, close],
  );

  // clicking away: an entry typed in full is taken, part of a name is not (the old value stays)
  const leave = () => {
    const full = open && typed && rows.find((r) => r.kind === "item" && norm(labelOf(r.item)) === norm(typed));
    if (full && String(full.item[valueKey]) !== String(value)) choose(full);
    else close();
  };

  // paste / fill down / undo from an item table write text into this field
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    const onSetText = (e) => {
      const text = String(e.detail?.text ?? "").trim();
      if (!text) {
        // empty: only where the field can be cleared, or when undo puts back an empty field
        if (clearLabel || allowCustom || e.detail?.restore) {
          try {
            onChange?.("", null);
            e.detail.ok = true;
          } catch {
            /* this page's handler does not accept an empty value */
          }
        }
        return;
      }
      const t = norm(text);
      const match =
        options.find((o) => norm(labelOf(o)) === t) ||
        options.find((o) => keys.some((k) => norm(o[k]) === t)) ||
        options.find((o) => norm(o[valueKey]) === t) ||
        (() => {
          const hits = options.filter((o) => norm(labelOf(o)).includes(t));
          return hits.length === 1 ? hits[0] : null;
        })();
      if (match) {
        onChange?.(match[valueKey], match);
        e.detail.ok = true;
      } else if (allowCustom) {
        onChange?.(text, null);
        e.detail.ok = true;
      }
    };
    el.addEventListener("erp:set-text", onSetText);
    return () => el.removeEventListener("erp:set-text", onSetText);
  }, [options, keys, labelOf, valueKey, onChange, clearLabel, allowCustom]);

  // ── keys ──────────────────────────────────────────────────────────────────
  const move = (delta) => {
    if (!rows.length) return;
    byMouse.current = false;
    setActive((i) => Math.max(0, Math.min(rows.length - 1, i + delta)));
  };

  const onKeyDown = (e) => {
    if (e.isComposing) return;
    const alt = e.altKey && !e.ctrlKey && !e.metaKey;
    switch (e.key) {
      case "ArrowDown":
        if (open) {
          e.preventDefault();
          if (alt) return;
          move(1);
        } else if (alt || !inGrid(e.currentTarget)) {
          e.preventDefault();
          openList();
        }
        return;
      case "F4":
        // F4 = show the list (SAP / Excel), like Alt+↓; again = close
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        e.preventDefault();
        if (open) close();
        else openList();
        return;
      case "ArrowUp":
        if (open) {
          e.preventDefault();
          if (alt) close();
          else move(-1);
        }
        return;
      case "PageDown":
        if (open) {
          e.preventDefault();
          move(8);
        }
        return;
      case "PageUp":
        if (open) {
          e.preventDefault();
          move(-8);
        }
        return;
      case "Enter": {
        if (e.ctrlKey || e.metaKey || e.altKey || !open) return; // closed: Enter goes to the next field
        const row = rows[active];
        if (query !== null && !typed && !clearLabel) {
          // emptied the box without a clear option: keep the old value
          close();
          return;
        }
        if (!row || (query !== null && typed && row.kind === "clear")) {
          // typed something that matches nothing: stay here
          e.preventDefault();
          return;
        }
        if (row.kind === "create") e.preventDefault(); // the new-master screen takes over
        else e.nativeEvent.kbPicked = true; // tells the form / table to move to the next field
        choose(row);
        // not prevented → the form moves on to the next field
        return;
      }
      case "Tab":
        if (open && query !== null && typed && rows[active] && rows[active].kind !== "create") choose(rows[active]);
        else if (open && query !== null && !typed && clearLabel) choose({ kind: "clear" });
        else if (open) close();
        return;
      case "n":
      case "N":
        if (alt && onCreate && e.code === "KeyN") {
          e.preventDefault();
          choose({ kind: "create" });
        }
        return;
      default:
    }
  };

  const display = query !== null ? query : selectedLabel;
  const activeRow = open ? rows[active] : null;

  return (
    <div
      ref={wrapperRef}
      className={`searchable-select relative w-full overflow-visible ${className}`}
      data-no-capitalize
    >
      <input
        ref={inputRef}
        id={id}
        name={name}
        type="text"
        role="combobox"
        aria-label={ariaLabel || placeholder}
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-autocomplete="list"
        aria-invalid={hasError ? true : undefined}
        aria-activedescendant={activeRow ? `${listId}-${active}` : undefined}
        data-kb-owns={open ? (onCreate ? "Alt+N,Enter" : "Enter") : onCreate ? "Alt+N" : undefined}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        disabled={disabled || loading}
        title={!open && selectedLabel ? selectedLabel : undefined}
        value={display}
        placeholder={open && searchPlaceholder && !selectedLabel ? searchPlaceholder : placeholder}
        onChange={(e) => {
          clickStamp.current++;
          byMouse.current = false;
          setQuery(e.target.value);
          if (!open) openList();
        }}
        onFocus={(e) => e.target.select()}
        onMouseDown={(e) => {
          if (disabled || loading) return;
          // Like a normal text field: the first click only puts the cursor in it
          // (the list shows while typing, with ↓ / Alt+↓, or from the ▾ button).
          // A click on a field that already has the cursor opens / closes the list.
          if (open) {
            close();
            return;
          }
          if (document.activeElement !== e.currentTarget) return;
          const stamp = ++clickStamp.current;
          requestAnimationFrame(() => {
            if (clickStamp.current === stamp && document.activeElement === inputRef.current) openList();
          });
        }}
        onBlur={leave}
        onKeyDown={onKeyDown}
        className={cn(
          "w-full h-[30px] border border-[#8f8f8f] rounded-sm bg-white pl-2 pr-6 text-left text-[13px] font-normal outline-none truncate " +
            "focus:border-[#2b78c5] focus:ring-1 focus:ring-[#2b78c5]/40 placeholder:text-gray-400 " +
            "disabled:border-[#7fa37f] disabled:bg-[#edf8ed] disabled:text-gray-500 disabled:cursor-not-allowed",
          disabled && selectedLabel && "disabled:text-black",
          hasError && "has-error border-red-500 bg-red-50",
          buttonClassName,
        )}
      />

      <span
        aria-hidden
        onMouseDown={(e) => {
          e.preventDefault();
          if (disabled || loading) return;
          inputRef.current?.focus();
          if (open) close();
          else openList();
        }}
        className={cn(
          "absolute right-1 top-1/2 -translate-y-1/2 text-gray-500",
          disabled ? "hidden" : "cursor-pointer",
        )}
      >
        {loading ? <Loader2 size={14} className="animate-spin text-gray-400" /> : <ChevronDown size={15} />}
      </span>

      {open && !disabled && (
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          // keep the cursor in the field while picking with the mouse
          onMouseDown={(e) => {
            e.preventDefault();
            pressed.current = e.button === 0;
            picked.current = false;
          }}
          className="erp-listbox border border-[var(--erp-panel-border)] rounded-sm bg-white shadow-[0_6px_18px_rgb(28_58_94/0.18)] flex flex-col overflow-y-auto text-[13px]"
          style={dropdownStyle}
        >
          <ListRows rows={rows} active={active} draw={(row, i) => {
            const isActive = i === active;
            const isSel = row.kind === "item" && String(row.item[valueKey]) === String(value);
            const base = cn(
              "w-full text-left px-3 py-[6px] border-b border-gray-100 cursor-pointer select-none",
              isActive ? "bg-[#cfe3f5]" : isSel ? "bg-[#eef5fb]" : "bg-white hover:bg-[#e6f0f9]",
            );
            const rowKey = row.kind === "item" ? `i-${row.item[valueKey]}-${i}` : row.kind;
            const common = {
              id: `${listId}-${i}`,
              "data-row": i,
              role: "option",
              "aria-selected": isActive,
              onMouseEnter: () => {
                byMouse.current = true;
                setActive(i);
              },
              // taken when the button is released, like a normal drop-down: a mouse that slips to
              // the next entry while clicking gives no click event at all
              onMouseUp: (e) => {
                if (e.button !== 0 || !pressed.current) return;
                pressed.current = false;
                picked.current = true;
                choose(row);
              },
              onClick: () => {
                if (!picked.current) choose(row);
                picked.current = false;
              },
            };
            if (row.kind === "clear")
              return (
                <div key={rowKey} {...common} className={cn(base, !value ? "" : "text-gray-400 italic")}>
                  {clearLabel}
                </div>
              );
            if (row.kind === "custom")
              return (
                <div key={rowKey} {...common} className={cn(base, "flex items-center gap-1.5 text-blue-700")}>
                  <Plus size={14} className="shrink-0" /> {customLabel(typed)}
                </div>
              );
            if (row.kind === "create")
              return (
                <div key={rowKey} {...common} className={cn(base, "flex items-center justify-between gap-2 text-[#0b6b3a] font-medium")}>
                  <span className="flex items-center gap-1.5">
                    <Plus size={14} className="shrink-0" /> {createLabel(typed)}
                  </span>
                  <kbd className="text-[10px] text-gray-500 border border-gray-300 rounded px-1">Alt+N</kbd>
                </div>
              );
            return (
              <div key={rowKey} {...common} className={cn(base, isSel && "font-medium")}>
                <Highlight text={labelOf(row.item)} words={words} markClassName={markClassName} />
              </div>
            );
          }} />

          {filtered.length === 0 && !showCustom && !showCreate && (
            <div className="px-3 py-2 text-gray-500">{typed ? `No match for “${typed}”` : emptyText}</div>
          )}
          {filtered.length > MAX_SHOWN && (
            <div className="px-3 py-1.5 text-[12px] text-gray-500 bg-[#fafafa]">
              Showing {MAX_SHOWN} of {filtered.length} — type more to narrow down
            </div>
          )}
        </div>
      )}
    </div>
  );
}
