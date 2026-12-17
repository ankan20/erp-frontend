"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, CornerDownLeft, History, Layers, Loader2, Search, X } from "lucide-react";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { getLocalStorage, setLocalStorage } from "@/lib/localStorage";
import DocIcon from "./DocIcon";
import { CHAINS, STAGE_STYLE, fmtDate, fmtQty, formatWorkflowStatus, statusClass } from "./wbUtils";

/*
 * Document finder.
 *
 * One field and one wide panel. The panel's left rail ("Look in") lists the
 * three business chains and their document types, so nobody scrolls a 40-item
 * dropdown. Results:
 *   - nothing typed, no type  → recent traces only (no wall of "latest" rows)
 *   - typed, all types        → a few matches per type, "Show all" narrows to it
 *   - one type chosen         → a paged list; older pages load as you scroll,
 *                               asked for with beforeId (keyset, never OFFSET)
 */

const RECENT_KEY = "traceability-workbench-recent";
const MAX_RECENT = 8;
const CACHE_MS = 60_000; // reuse a response for a minute (backspacing, reopening the list)
const DEBOUNCE_MS = 250;
const PER_TYPE = 8; // matches per type when searching all types (SEARCH_LIMIT_PER_TYPE)
const PAGE_SIZE = 20; // one type chosen (SEARCH_PAGE_SIZE in workbench_service.py)

// "@" shortcuts → document type filter. "@all" clears the filter.
const ALIASES = {
  "": ["all"],
  INDENT_ITEM: ["item", "items"],
  INDENT: ["indent", "ind"],
  ORDER: ["order", "ord", "po", "mo"],
  PW_ORDER: ["service", "so", "wo"],
  GRN: ["grn"],
  SRN: ["srn"],
  GIN: ["gin"],
  DC: ["dc", "challan"],
  BRR: ["brr", "bill"],
  BRB: ["brb", "reconcile"],
  PURCHASE_BILL: ["pb", "purchase"],
  BILL_PAYMENT: ["payment", "pay", "bpr"],
  OG_SALE_ORDER: ["saleorder", "ogso", "so"],
  CLAIM_BILL: ["claim", "claimbill", "clm"],
  CERTIFIED_BILL: ["certified", "certifiedbill", "crt", "cert"],
  SALE_BILL: ["saleinvoice", "salebill", "invoice"],
  SALE_RECEIPT: ["salereceipt", "receipt", "sr"],
  SALE_RECEIPT_BILLING: ["srb", "receiptbilling"],
  CONTRA_ENTRY: ["contra", "transfer"],
  PETTY_CASH_VOUCHER: ["petty", "pettycash", "docket"],
  ENQUIRY: ["enquiry", "enq", "rfq"],
  TRANSIT_REQUEST: ["transit", "tr"],
  LOGISTICS_BILL: ["logistics", "freight", "lb"],
  DLR: ["dlr", "labour"],
  LOG_BOOK: ["logbook", "lbk", "machinery"],
  BATCHING: ["batching", "despatch", "rmc"],
  ASSET_LOAN: ["loan", "asset"],
  DEBIT_NOTE: ["debit", "dn"],
  CREDIT_NOTE: ["credit", "cn"],
  PAYMENT_REQUEST: ["payreq", "prq", "request"],
  ADVANCE_ADJUSTMENT: ["advance", "adjustment", "adj"],
  BANK_PAYOUT: ["payout", "bank"],
  JOURNAL_ENTRY: ["journal", "jv", "je"],
  JOURNAL_VOUCHER: ["vouchering", "jvoucher"],
  BUDGET: ["budget", "bud"],
  SALE_ORDER_AMENDMENT: ["amendment", "amd"],
  UNCERTIFIED_STATEMENT: ["uncertified", "ua", "hold"],
};

// keep the 40 most recent responses
function trimCache(map) {
  const keys = Object.keys(map);
  if (keys.length <= 40) return map;
  keys.sort((a, b) => map[a].at - map[b].at);
  const out = { ...map };
  keys.slice(0, keys.length - 40).forEach((k) => delete out[k]);
  return out;
}

export function rememberTrace(entry) {
  const list = (getLocalStorage(RECENT_KEY) || []).filter(
    (r) => !(r.docType === entry.docType && r.docId === entry.docId),
  );
  setLocalStorage(RECENT_KEY, [entry, ...list].slice(0, MAX_RECENT));
}

/** Parse "@grn 7200" → { typeToken: "grn", rest: "7200", complete: true }. */
function parseAt(text) {
  const m = text.match(/^@(\S*)(\s+(.*))?$/);
  if (!m) return null;
  return { typeToken: m[1].toLowerCase(), rest: (m[3] || "").trimStart(), complete: m[2] !== undefined };
}

function resolveAlias(token, options) {
  if (!token) return null;
  for (const o of options) if (o.aliases.includes(token)) return o;
  return null;
}

function Highlight({ text, term }) {
  if (!text) return null;
  const s = String(text);
  if (!term) return s;
  const i = s.toLowerCase().indexOf(term.toLowerCase());
  if (i < 0) return s;
  return (
    <>
      {s.slice(0, i)}
      <mark className="rounded-[2px] bg-[#fff1a8] px-0 text-inherit">{s.slice(i, i + term.length)}</mark>
      {s.slice(i + term.length)}
    </>
  );
}

/** One result. Columns line up once the list is wide enough; stacked below that. */
function ResultRow({ r, onPick, active, term, setRef, showType, onHover }) {
  const style = STAGE_STYLE[r.stage] || STAGE_STYLE.REQUISITION;
  const isItem = r.docType === "INDENT_ITEM";
  return (
    <button
      ref={setRef}
      type="button"
      role="option"
      aria-selected={active}
      onMouseDown={(e) => e.preventDefault()}
      onMouseMove={onHover}
      onClick={() => onPick(r)}
      className={`group grid w-full grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-2.5 border-l-2 px-3 py-[7px] text-left @[44rem]:grid-cols-[1.5rem_minmax(0,1.5fr)_5.5rem_5.5rem_minmax(0,1fr)] ${
        active ? "border-[#3b6ea5] bg-[#eaf2fb]" : "border-transparent hover:bg-[#f4f8fc]"
      }`}
    >
      <span className={`flex h-6 w-6 items-center justify-center rounded-[5px] text-white ${style.dot}`}>
        <DocIcon docType={isItem ? "INDENT" : r.docType} className="h-3.5 w-3.5" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[13px] font-semibold text-[#1c3a5e]">
          <Highlight text={r.docNo} term={term} />
        </span>
        <span className="block truncate text-[11px] text-gray-500">
          {isItem ? (
            <>
              <Highlight text={r.itemName || r.itemCode} term={term} />
              {r.itemName && r.itemCode && <span className="text-gray-400"> (<Highlight text={r.itemCode} term={term} />)</span>}
              {r.qty != null && <>, {fmtQty(r.qty)} {r.unit || ""}</>}
            </>
          ) : (
            <>
              {showType && <span className="text-gray-600">{r.typeLabel}</span>}
              {/* stacked layout: the facts that get their own columns when wide */}
              <span className="@[44rem]:hidden">
                {showType ? ", " : ""}
                {fmtDate(r.date)}, {r.projectCode || "no project"}
                {r.party ? <>, <Highlight text={r.party} term={term} /></> : null}
              </span>
            </>
          )}
        </span>
      </span>
      <span className={`justify-self-end rounded-[3px] border px-1.5 text-[10px] font-semibold @[44rem]:justify-self-start ${statusClass(r.status)}`}>
        {formatWorkflowStatus(r.status)}
      </span>
      <span className="hidden text-[12px] tabular-nums text-gray-600 @[44rem]:block">{fmtDate(r.date)}</span>
      <span className="hidden min-w-0 truncate text-[12px] text-gray-600 @[44rem]:block">
        <span className="font-medium text-gray-700">{r.projectCode || "—"}</span>
        {r.party && <span className="text-gray-500">, <Highlight text={r.party} term={term} /></span>}
      </span>
    </button>
  );
}

function GroupHeader({ children, right }) {
  return (
    <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-[#e3eaf1] bg-[#f7fafd]/95 px-3 py-1 text-[11.5px] font-semibold text-[#1c3a5e] backdrop-blur">
      {children}
      {right && <span className="ml-auto font-normal">{right}</span>}
    </div>
  );
}

/** "Look in" choices: everything, items, then each chain's document types. */
function useLookIn(docTypes) {
  return useMemo(() => {
    const allowed = new Map(docTypes.filter((t) => t.searchable && !t.legacy).map((t) => [t.docType, t]));
    const opt = (value, label) => ({ value, label, aliases: ALIASES[value] || [value.toLowerCase()] });
    const groups = CHAINS.map((c) => ({
      key: c.key,
      name: c.name,
      options: c.stages.flatMap((s) => s.docs).filter((d) => allowed.has(d)).map((d) => opt(d, allowed.get(d).label)),
    })).filter((g) => g.options.length);
    // anything the server can search that no chain lists still gets a place
    const listed = new Set(groups.flatMap((g) => g.options.map((o) => o.value)));
    const rest = [...allowed.keys()].filter((d) => !listed.has(d)).map((d) => opt(d, allowed.get(d).label));
    if (rest.length) groups.push({ key: "other", name: "Other", options: rest });
    const all = { value: "", label: "All documents", aliases: ALIASES[""] };
    const items = { value: "INDENT_ITEM", label: "Items on indents", aliases: ALIASES.INDENT_ITEM };
    return { groups, flat: [all, items, ...groups.flatMap((g) => g.options)] };
  }, [docTypes]);
}

export default function WorkbenchSearch({ docTypes = [], projectCode, onPick, onStateChange, resetSignal = 0 }) {
  const [text, setText] = useState("");
  const [type, setType] = useState("");
  const [open, setOpen] = useState(false);
  // key "(term)|(type)|(project)" → { at, data, more, loadingMore }; results derive from it
  const [responses, setResponses] = useState({});
  const [recent, setRecent] = useState([]);
  const [cursor, setCursor] = useState(0);
  const [railOpen, setRailOpen] = useState(false); // narrow screens: rail shown in place of results
  const inFlight = useRef(new Set());
  const wrapRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const rowRefs = useRef([]);
  const sentinelRef = useRef(null);

  const { groups, flat: typeOptions } = useLookIn(docTypes);

  // "Clear" on the page empties the box and the type as well
  useEffect(() => {
    if (!resetSignal) return;
    setText("");
    setType("");
    setOpen(false);
    setRailOpen(false);
  }, [resetSignal]);
  const typeLabel = typeOptions.find((o) => o.value === type)?.label || "All documents";

  // "@" handling: "@" alone → type picker; "@grn " → set the type and keep typing
  const at = parseAt(text);
  const showTypePicker = !!at;
  const atToken = at?.typeToken ?? null;
  const pickerOptions = useMemo(
    () =>
      atToken === null
        ? []
        : typeOptions.filter(
            (o) => !atToken || o.aliases.some((a) => a.startsWith(atToken)) || o.label.toLowerCase().includes(atToken),
          ),
    [atToken, typeOptions],
  );

  const term = showTypePicker ? "" : text.trim();
  const browsingNothing = !term && !type; // show recent traces + the rail, not 100 "latest" rows
  const key = `${term.toLowerCase()}|${type}|${projectCode || ""}`;
  const entry = responses[key];
  const results = useMemo(() => entry?.data || [], [entry]);
  const loading = open && !showTypePicker && !browsingNothing && !entry;

  const fetchPage = useCallback(
    async (k, beforeId) => {
      if (inFlight.current.has(k + (beforeId || ""))) return;
      inFlight.current.add(k + (beforeId || ""));
      const params = { q: term };
      if (type) params.type = type;
      if (projectCode) params.projectCode = projectCode;
      if (beforeId) params.beforeId = beforeId;
      try {
        const res = await apiRequest({ url: API_ENDPOINTS.MASTER.TRACEABILITY.SEARCH, params });
        const rows = res?.data || [];
        setResponses((prev) => {
          const base = beforeId ? prev[k]?.data || [] : [];
          return trimCache({
            ...prev,
            [k]: { at: Date.now(), data: [...base, ...rows], more: !!type && rows.length >= PAGE_SIZE },
          });
        });
      } catch {
        setResponses((prev) => trimCache({ ...prev, [k]: { ...(prev[k] || { data: [] }), at: Date.now(), more: false, failed: true } }));
      } finally {
        inFlight.current.delete(k + (beforeId || ""));
      }
    },
    [term, type, projectCode],
  );

  // first page for the current (term, type, project); cached for a minute
  useEffect(() => {
    if (!open || showTypePicker || browsingNothing) return;
    if (entry && Date.now() - entry.at < CACHE_MS) return;
    const t = setTimeout(() => fetchPage(key), term ? DEBOUNCE_MS : 0);
    return () => clearTimeout(t);
  }, [open, showTypePicker, browsingNothing, key, entry, term, fetchPage]);

  const loadMore = useCallback(() => {
    if (!entry?.more || !results.length) return;
    const last = results[results.length - 1];
    fetchPage(key, last.docId);
  }, [entry, results, key, fetchPage]);

  // scrolling near the end of a single-type list asks for the next page
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !entry?.more) return;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && loadMore(), {
      root: listRef.current,
      rootMargin: "120px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [entry, loadMore]);

  const recentShown = useMemo(() => {
    if (showTypePicker) return [];
    const t = term.toLowerCase();
    const known = new Set(typeOptions.map((o) => o.value).filter(Boolean));
    return recent
      .filter((r) => known.has(r.docType))
      .filter((r) => !type || r.docType === type)
      .filter((r) => !t || [r.docNo, r.itemName, r.itemCode].some((v) => String(v || "").toLowerCase().includes(t)))
      .slice(0, term || type ? 3 : MAX_RECENT);
  }, [recent, type, term, showTypePicker, typeOptions]);

  // all types: grouped by type in chain order; one type: a single flat list
  const grouped = useMemo(() => {
    if (type) return [[typeLabel, type, results]];
    const g = new Map();
    for (const r of results) {
      if (!g.has(r.docType)) g.set(r.docType, [r.typeLabel, r.docType, []]);
      g.get(r.docType)[2].push(r);
    }
    const order = Object.fromEntries(typeOptions.map((o, i) => [o.value, i]));
    return [...g.values()].sort((a, b) => (order[a[1]] ?? 99) - (order[b[1]] ?? 99));
  }, [results, type, typeLabel, typeOptions]);
  const countByType = useMemo(() => {
    const c = {};
    if (term && !type) for (const r of results) c[r.docType] = (c[r.docType] || 0) + 1;
    return c;
  }, [results, term, type]);

  const flat = useMemo(() => {
    if (showTypePicker) return pickerOptions.map((o) => ({ kind: "type", o }));
    if (railOpen) return [];
    return [
      ...recentShown.map((r) => ({ kind: "doc", r })),
      ...grouped.flatMap(([, , list]) => list.map((r) => ({ kind: "doc", r }))),
    ];
  }, [showTypePicker, pickerOptions, recentShown, grouped, railOpen]);

  useEffect(() => {
    rowRefs.current[cursor]?.scrollIntoView({ block: "nearest" });
  }, [cursor]);

  // close when focus or a click goes outside the finder
  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!wrapRef.current?.contains(e.target)) {
        setOpen(false);
        setRailOpen(false);
      }
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const openList = () => {
    setRecent(getLocalStorage(RECENT_KEY) || []);
    setOpen(true);
  };
  const onText = (value) => {
    const p = parseAt(value);
    const match = p?.complete ? resolveAlias(p.typeToken, typeOptions) : null;
    if (match) {
      setType(match.value);
      setText(p.rest);
    } else {
      setText(value);
    }
    setCursor(0);
    setRailOpen(false);
    openList();
  };
  const pickType = (value) => {
    setType(value);
    if (parseAt(text)) setText("");
    setCursor(0);
    setRailOpen(false);
    openList();
    listRef.current?.scrollTo?.({ top: 0 });
    inputRef.current?.focus();
  };
  const pickDoc = (r) => {
    setOpen(false);
    setRailOpen(false);
    setText("");
    onPick(r);
  };
  const choose = (en) => (en.kind === "type" ? pickType(en.o.value) : pickDoc(en.r));

  const onKey = (e) => {
    if (e.key === "Escape") {
      if (railOpen) setRailOpen(false);
      else if (open) setOpen(false);
      else if (text) setText("");
      return;
    }
    if (!open) {
      if (e.key === "ArrowDown") openList();
      return;
    }
    if (!flat.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => Math.min(c + 1, flat.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
    } else if (e.key === "PageDown" || e.key === "PageUp") {
      e.preventDefault();
      setCursor((c) => Math.max(0, Math.min(flat.length - 1, c + (e.key === "PageDown" ? 8 : -8))));
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(flat[Math.min(cursor, flat.length - 1)]);
    }
  };

  // tell the page (Smart Guide) what the user is doing in the search box
  useEffect(() => {
    onStateChange?.({ text, term, type, typeLabel, open, picker: showTypePicker, loading, results: results.length, recent: recentShown.length });
  }, [onStateChange, text, term, type, typeLabel, open, showTypePicker, loading, results.length, recentShown.length]);

  let idx = -1;
  const nextIdx = () => ++idx;
  const scope = `${type ? typeLabel.toLowerCase() : "documents"}${projectCode ? ` in ${projectCode}` : ""}`;

  const rail = (
    <nav aria-label="Look in" className="py-1.5 text-[12.5px]">
      {typeOptions.slice(0, 2).map((o) => (
        <RailItem key={o.value || "all"} o={o} active={type === o.value} onPick={pickType} />
      ))}
      {groups.map((g) => (
        <div key={g.key} className="mt-2">
          <div className="px-3 pb-0.5 text-[11px] font-semibold text-gray-500">{g.name}</div>
          {g.options.map((o) => (
            <RailItem key={o.value} o={o} active={type === o.value} count={countByType[o.value]} onPick={pickType} />
          ))}
        </div>
      ))}
    </nav>
  );

  return (
    <div ref={wrapRef} className="relative min-w-0 flex-1" data-guide="search" data-guide-quiet={open ? "true" : undefined}>
      <div
        className={`flex h-[38px] items-stretch rounded-[5px] border bg-white transition-colors ${
          open ? "border-[#3b6ea5] ring-2 ring-[#3b6ea5]/15" : "border-[#8fa3b8] hover:border-[#6f8aa6]"
        }`}
      >
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            openList();
            setRailOpen((v) => !v);
            inputRef.current?.focus();
          }}
          className="flex max-w-[45%] shrink-0 items-center gap-1.5 rounded-l-[4px] border-r border-[#d5e0ea] bg-[#eef4fa] pl-2.5 pr-2 text-[12.5px] font-medium text-[#1c3a5e] hover:bg-[#e3edf7]"
          aria-label={`Look in: ${typeLabel}`}
          aria-expanded={railOpen}
          data-guide="search-type"
        >
          <Layers className="h-3.5 w-3.5 shrink-0 text-[#3b6ea5]" />
          <span className={`truncate ${type ? "" : "sr-only sm:not-sr-only"}`}>{typeLabel}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-gray-500" />
        </button>
        <div className="relative flex min-w-0 flex-1 items-center">
          <Search className="pointer-events-none absolute left-2.5 h-4 w-4 text-gray-400" />
          <input
            ref={inputRef}
            value={text}
            onChange={(e) => onText(e.target.value)}
            onFocus={openList}
            onClick={openList}
            onKeyDown={onKey}
            placeholder={type ? `${typeLabel} number${type === "INDENT_ITEM" ? ", item code or name" : " or party"}` : "Document number, party or item"}
            className="h-full w-full bg-transparent pl-8 pr-14 text-[13px] outline-none placeholder:text-gray-400"
            aria-label="Search documents"
            data-guide="search-input"
            // the app-wide "/" shortcut (shortcuts.config "search") focuses this box
            data-shortcut-focus="search"
            aria-expanded={open}
            role="combobox"
            aria-controls="wb-search-list"
            aria-autocomplete="list"
          />
          <span className="absolute right-2 flex items-center gap-1.5">
            {loading && <Loader2 className="h-4 w-4 animate-spin text-gray-400" />}
            {text ? (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onText("")}
                className="rounded p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            ) : (
              !open && <kbd className="hidden rounded border border-gray-300 bg-gray-50 px-1.5 text-[10.5px] text-gray-500 sm:inline">/</kbd>
            )}
          </span>
        </div>
      </div>

      {open && (
        <div
          className="absolute left-0 right-0 top-[42px] z-40 flex max-h-[min(72vh,560px)] min-w-0 flex-col overflow-hidden rounded-[6px] border border-[#b9cadb] bg-white shadow-[0_12px_32px_-8px_rgba(28,58,94,0.28)] md:grid md:grid-cols-[13.5rem_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)_auto]"
        >
          {/* rail: always visible on wide screens; on narrow ones it replaces the list when asked for */}
          <div className={`min-h-0 overflow-y-auto border-[#e3eaf1] bg-[#f7fafd] md:row-span-1 md:block md:border-r ${railOpen ? "block flex-1" : "hidden"}`}>
            {rail}
          </div>

          <div
            id="wb-search-list"
            role="listbox"
            ref={listRef}
            className={`@container min-h-0 overflow-y-auto ${railOpen ? "hidden md:block" : "flex-1"}`}
          >
            {showTypePicker ? (
              <>
                <GroupHeader>Look in…</GroupHeader>
                {pickerOptions.length ? (
                  pickerOptions.map((o) => {
                    const i = nextIdx();
                    return (
                      <button
                        key={o.value || "all"}
                        ref={(el) => (rowRefs.current[i] = el)}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => pickType(o.value)}
                        className={`flex w-full items-center gap-3 border-l-2 px-3 py-1.5 text-left text-[13px] ${cursor === i ? "border-[#3b6ea5] bg-[#eaf2fb]" : "border-transparent hover:bg-[#f4f8fc]"}`}
                      >
                        <span className="w-44 shrink-0 font-medium text-[#1c3a5e]">{o.label}</span>
                        <span className="truncate text-[11.5px] text-gray-500">{o.aliases.map((a) => `@${a}`).join("   ")}</span>
                      </button>
                    );
                  })
                ) : (
                  <p className="px-3 py-3 text-[12px] text-gray-500">No document type is called “@{atToken}”. Try @grn, @claim, @jv.</p>
                )}
              </>
            ) : (
              <>
                {recentShown.length > 0 && (
                  <div>
                    <GroupHeader>
                      <History className="h-3.5 w-3.5 text-gray-400" /> Recent traces
                    </GroupHeader>
                    {recentShown.map((r) => {
                      const i = nextIdx();
                      return (
                        <ResultRow key={`recent:${r.docType}:${r.docId}`} r={r} term={term} showType onPick={pickDoc} active={cursor === i} onHover={() => cursor !== i && setCursor(i)} setRef={(el) => (rowRefs.current[i] = el)} />
                      );
                    })}
                  </div>
                )}

                {browsingNothing ? (
                  !recentShown.length && (
                    <div className="px-4 py-6 text-[12.5px] leading-relaxed text-gray-600">
                      <p className="font-medium text-[#1c3a5e]">Type a number, a party or an item.</p>
                      <p className="mt-1">
                        Or pick a document type under <b>Look in</b> to browse its latest entries. Typing <b>@</b> and a short
                        name also picks a type: <code className="rounded bg-gray-100 px-1">@grn 7200</code>,{" "}
                        <code className="rounded bg-gray-100 px-1">@claim 12</code>, <code className="rounded bg-gray-100 px-1">@jv 45</code>.
                      </p>
                    </div>
                  )
                ) : loading && !results.length ? (
                  <div className="space-y-1.5 p-3" aria-busy="true">
                    {[0, 1, 2, 3].map((k) => (
                      <div key={k} className="h-9 animate-pulse rounded bg-[#eef3f8]" />
                    ))}
                  </div>
                ) : entry?.failed && !results.length ? (
                  <div className="px-4 py-5 text-[12.5px] text-gray-600">
                    Search did not respond.{" "}
                    <button type="button" className="font-medium text-[#3b6ea5] underline" onMouseDown={(e) => e.preventDefault()} onClick={() => fetchPage(key)}>
                      Try again
                    </button>
                  </div>
                ) : !results.length ? (
                  <div className="px-4 py-5 text-[12.5px] text-gray-600">
                    {term ? <>No {scope} you can open match “{term}”.</> : <>There are no {scope} you can open yet.</>}
                    {(type || projectCode) && (
                      <p className="mt-1 text-gray-500">
                        {type && (
                          <button type="button" className="font-medium text-[#3b6ea5] underline" onMouseDown={(e) => e.preventDefault()} onClick={() => pickType("")}>
                            Search all documents
                          </button>
                        )}
                        {type && projectCode && " or "}
                        {projectCode && "clear the project filter."}
                      </p>
                    )}
                  </div>
                ) : (
                  grouped.map(([label, dt, list]) => (
                    <div key={dt}>
                      <GroupHeader
                        right={
                          !type && list.length >= PER_TYPE ? (
                            <button type="button" className="text-[11.5px] font-medium text-[#3b6ea5] hover:underline" onMouseDown={(e) => e.preventDefault()} onClick={() => pickType(dt)}>
                              Show all
                            </button>
                          ) : (
                            <span className="text-gray-400">{list.length}{type && entry?.more ? "+" : ""}</span>
                          )
                        }
                      >
                        {term ? label : `Latest ${label}`}
                      </GroupHeader>
                      {list.map((r) => {
                        const i = nextIdx();
                        return (
                          <ResultRow key={`${r.docType}:${r.docId}`} r={r} term={term} showType={false} onPick={pickDoc} active={cursor === i} onHover={() => cursor !== i && setCursor(i)} setRef={(el) => (rowRefs.current[i] = el)} />
                        );
                      })}
                    </div>
                  ))
                )}

                {type && results.length > 0 && (
                  <div ref={sentinelRef} className="px-3 py-2 text-center text-[11.5px] text-gray-500">
                    {entry?.more ? (
                      <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={loadMore} className="inline-flex items-center gap-1.5 text-[#3b6ea5] hover:underline">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading older entries
                      </button>
                    ) : (
                      <>All {results.length} shown</>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="hidden items-center gap-4 border-t border-[#e3eaf1] bg-[#f7fafd] px-3 py-1.5 text-[11px] text-gray-500 md:col-span-2 md:flex">
            <span><Kbd>↑</Kbd> <Kbd>↓</Kbd> move</span>
            <span><Kbd><CornerDownLeft className="inline h-2.5 w-2.5" /></Kbd> trace</span>
            <span><Kbd>@</Kbd> type</span>
            <span className="ml-auto"><Kbd>Esc</Kbd> close</span>
          </div>
        </div>
      )}
    </div>
  );
}

function Kbd({ children }) {
  return <kbd className="rounded border border-gray-300 bg-white px-1 text-[10px] font-medium text-gray-600">{children}</kbd>;
}

function RailItem({ o, active, count, onPick }) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => onPick(o.value)}
      aria-pressed={active}
      className={`flex w-full items-center gap-2 py-[5px] pl-3 pr-2.5 text-left ${
        active ? "bg-[#3b6ea5] font-semibold text-white" : "text-gray-700 hover:bg-[#e8f0f8]"
      }`}
    >
      <span className="min-w-0 flex-1 truncate">{o.label}</span>
      {count > 0 && (
        <span className={`rounded-full px-1.5 text-[10.5px] tabular-nums ${active ? "bg-white/25" : "bg-[#dbe7f3] text-[#1c3a5e]"}`}>{count}</span>
      )}
    </button>
  );
}
