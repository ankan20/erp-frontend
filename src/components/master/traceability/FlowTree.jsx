"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, CornerDownRight, ListFilter, MapPin, X } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  LINK_KIND,
  STAGE_STYLE,
  buildTreeRows,
  fmtAmt,
  fmtDate,
  fmtQty,
  formatWorkflowStatus,
  isRejected,
  statusClass,
} from "./wbUtils";
import DocIcon from "./DocIcon";

export function LinkChip({ edge }) {
  if (!edge) return null;
  const k = LINK_KIND[edge.kind] || LINK_KIND.HEADER;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={`inline-flex cursor-help items-center whitespace-nowrap rounded border px-1.5 text-[10px] font-semibold ${k.cls}`}>
          {edge.meaning}
          {edge.qty !== null && edge.qty !== undefined ? ` ${fmtQty(edge.qty)}` : ""}
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" variant="text" className="max-w-[min(300px,90vw)]">
        <b>{k.label}.</b> {k.help}
        {edge.lineCount ? ` ${edge.lineCount} line(s).` : ""}
        {edge.kind === "ITEM" && edge.qty === null ? " Several items — quantities are not added together." : ""}
      </TooltipContent>
    </Tooltip>
  );
}

export function nodeQty(node) {
  if (!node || node.restricted) return "—";
  if (node.qty !== undefined && node.qty !== null) return `${fmtQty(node.qty)} ${node.unit || ""}`;
  if (node.lineCount) return `${node.lineCount} line${node.lineCount > 1 ? "s" : ""}, ${node.itemCount || 0} item${node.itemCount === 1 ? "" : "s"}`;
  return "—";
}

// one cell: clipped, single line, with a light divider to the next column
const CELL = "overflow-hidden text-ellipsis whitespace-nowrap border-r border-[#e3e9ef] px-2";
const ROW_H = 40; // every row is one fixed height (doc no + type label), so windowing is exact
const WINDOW_FROM = 120; // below this many rows everything is drawn
const OVERSCAN = 12;

/**
 * Document flow as an indented tree table.
 *  - scrolls inside its own frame (header stays put; the page does not grow with the flow)
 *  - large flows draw only the rows in view (up to 400 documents per trace)
 *  - filter keeps each match's parents, so a match is never shown out of context
 *  - keyboard: ↑ ↓ select, ← → collapse / expand, Home / End
 */
export default function FlowTree({ nodes, edges, selectedKey, related, onSelect }) {
  const { rows } = useMemo(() => buildTreeRows(nodes, edges), [nodes, edges]);
  const [collapsed, setCollapsed] = useState(() => new Set());
  const [filter, setFilter] = useState("");
  const scrollRef = useRef(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewH, setViewH] = useState(600);

  // rows that match the filter, plus every ancestor path of a match
  const keepPaths = useMemo(() => {
    const t = filter.trim().toLowerCase();
    if (!t) return null;
    const keep = new Set();
    let hits = 0;
    for (const r of rows) {
      const n = r.node;
      const hay = n.restricted ? "restricted" : `${n.docNo} ${n.typeLabel} ${n.party || ""} ${n.status || ""} ${r.edge?.meaning || ""}`;
      if (hay.toLowerCase().includes(t)) {
        hits += 1;
        keep.add(r.id);
        let p = r.path;
        while (p) {
          keep.add(p);
          p = p.slice(0, p.lastIndexOf("/"));
        }
      }
    }
    keep.hits = hits;
    return keep;
  }, [rows, filter]);

  const visible = useMemo(
    () =>
      rows.filter((r) => {
        if (keepPaths && !keepPaths.has(r.id)) return false;
        if (keepPaths) return true; // filtering shows matches fully expanded
        for (const c of collapsed) if (r.path === c || r.path.startsWith(`${c}/`)) return false;
        return true;
      }),
    [rows, collapsed, keepPaths],
  );
  const matchCount = keepPaths?.hits || 0;

  const toggle = (id) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  const parents = rows.filter((r) => r.hasChildren).map((r) => r.id);
  const allCollapsed = parents.length > 0 && parents.every((id) => collapsed.has(id));

  // windowing
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setViewH(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const windowed = visible.length > WINDOW_FROM;
  const first = windowed ? Math.max(0, Math.floor(scrollTop / ROW_H) - OVERSCAN) : 0;
  const last = windowed ? Math.min(visible.length, Math.ceil((scrollTop + viewH) / ROW_H) + OVERSCAN) : visible.length;
  const slice = visible.slice(first, last);

  // keep the selected row in view (keyboard, or a pick from another panel)
  const selIndex = visible.findIndex((r) => r.node.key === selectedKey && !r.isRef);
  const reveal = useCallback((i) => {
    const el = scrollRef.current;
    if (!el || i < 0) return;
    const head = 34;
    const top = i * ROW_H;
    if (top < el.scrollTop) el.scrollTop = top;
    else if (top + ROW_H > el.scrollTop + el.clientHeight - head) el.scrollTop = top + ROW_H - el.clientHeight + head;
  }, []);
  useEffect(() => reveal(selIndex), [selIndex, reveal]);

  const onKey = (e) => {
    if (!visible.length) return;
    const i = selIndex < 0 ? 0 : selIndex;
    const r = visible[i];
    const go = (j) => {
      e.preventDefault();
      onSelect(visible[Math.max(0, Math.min(visible.length - 1, j))].node.key);
    };
    if (e.key === "ArrowDown") go(i + 1);
    else if (e.key === "ArrowUp") go(i - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(visible.length - 1);
    else if (e.key === "PageDown") go(i + 10);
    else if (e.key === "PageUp") go(i - 10);
    else if (e.key === "Enter" && r) {
      e.preventDefault();
      onSelect(r.node.key, { open: true });
    } else if (e.key === "ArrowLeft" && r) {
      e.preventDefault();
      if (r.hasChildren && !collapsed.has(r.id)) toggle(r.id);
      else if (r.depth > 0) {
        const parentId = r.path;
        const p = visible.findIndex((x) => x.id === parentId);
        if (p >= 0) onSelect(visible[p].node.key);
      }
    } else if (e.key === "ArrowRight" && r?.hasChildren) {
      e.preventDefault();
      if (collapsed.has(r.id)) toggle(r.id);
      else go(i + 1);
    }
  };

  return (
    <div className="overflow-hidden rounded-[6px] border border-[#b9cadb] bg-white">
      <div className="flex flex-wrap items-center gap-2 border-b border-[#e3eaf1] bg-[#f7fafd] px-2 py-1.5">
        <div className="relative min-w-[12rem] flex-1 sm:max-w-xs">
          <ListFilter className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setFilter("")}
            placeholder="Filter by number, type, party or status"
            className="h-7 w-full rounded-[4px] border border-[#c9d6e2] bg-white pl-7 pr-7 text-[12px] outline-none focus:border-[#3b6ea5]"
            aria-label="Filter documents in this flow"
          />
          {filter && (
            <button type="button" onClick={() => setFilter("")} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600" aria-label="Clear filter">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <span className="text-[11.5px] text-gray-500">
          {filter ? `${matchCount} of ${nodes.length} match` : `${nodes.length} document${nodes.length === 1 ? "" : "s"}`}
        </span>
        {parents.length > 0 && !filter && (
          <button
            type="button"
            onClick={() => setCollapsed(allCollapsed ? new Set() : new Set(parents))}
            className="ml-auto inline-flex items-center gap-1 rounded-[4px] px-2 py-1 text-[11.5px] font-medium text-[#1c3a5e] hover:bg-[#e8f0f8]"
          >
            {allCollapsed ? <ChevronsUpDown className="h-3.5 w-3.5" /> : <ChevronsDownUp className="h-3.5 w-3.5" />}
            {allCollapsed ? "Expand all" : "Collapse all"}
          </button>
        )}
      </div>

      <div
        ref={scrollRef}
        onScroll={windowed ? (e) => setScrollTop(e.currentTarget.scrollTop) : undefined}
        tabIndex={0}
        onKeyDown={onKey}
        role="tree"
        aria-label="Document flow"
        className="max-h-[min(72vh,calc(100dvh-15rem))] min-h-[12rem] overflow-auto outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#3b6ea5]/40"
      >
        {/* Fixed layout with a colgroup: column widths are exact, the app-wide drag-to-resize
            (tableResizeLayer) works on it, and a narrowed column clips with "…" instead of
            spilling into its neighbour. Every column is always rendered (no CSS-hidden cells,
            which would shift the resize widths). */}
        {/* Document takes the space left over (at least ~300px); the rest are fixed. */}
        <table className="wb-flow-table w-full min-w-[1090px] table-fixed border-collapse text-[12.5px]">
          <colgroup>
            <col />
            <col style={{ width: 132 }} />
            <col style={{ width: 104 }} />
            <col style={{ width: 104 }} />
            <col style={{ width: 200 }} />
            <col style={{ width: 118 }} />
            <col style={{ width: 132 }} />
          </colgroup>
          <thead className="sticky top-0 z-10 bg-[#1c3a5e] text-white">
            <tr className="h-[34px]">
              <th className="truncate border-r border-white/20 px-2 text-left font-semibold">Document</th>
              <th className="truncate border-r border-white/20 px-2 text-left font-semibold">Link from parent</th>
              <th className="truncate border-r border-white/20 px-2 text-left font-semibold">Date</th>
              <th className="truncate border-r border-white/20 px-2 text-left font-semibold">Status</th>
              <th className="truncate border-r border-white/20 px-2 text-left font-semibold">Party / Project</th>
              <th className="truncate border-r border-white/20 px-2 text-right font-semibold">Qty in flow</th>
              <th className="truncate px-2 text-right font-semibold">Doc Amount (₹)</th>
            </tr>
          </thead>
          <tbody>
            {first > 0 && <tr aria-hidden style={{ height: first * ROW_H }} />}
            {slice.map((r) => {
              const n = r.node;
              const style = STAGE_STYLE[n.stage] || STAGE_STYLE.REQUISITION;
              const selected = n.key === selectedKey;
              const dim = related && !related.has(n.key);
              const isOpen = !collapsed.has(r.id);
              return (
                <tr
                  key={r.id}
                  role="treeitem"
                  aria-selected={selected}
                  aria-level={r.depth + 1}
                  aria-expanded={r.hasChildren ? isOpen : undefined}
                  onClick={() => onSelect(n.key, { open: true })}
                  style={{ height: ROW_H }}
                  className={`cursor-pointer border-b border-[#e8edf2] ${
                    selected ? "bg-[#fff6cc] shadow-[inset_3px_0_0_#c99a06]" : n.isStart ? "bg-[#eef5fc]" : "bg-white hover:bg-[#f5f9fd]"
                  } ${dim ? "opacity-45" : ""}`}
                >
                  <td className={CELL}>
                    <div className="flex min-w-0 items-center gap-1.5" style={{ paddingLeft: r.depth * 20 }}>
                      {r.hasChildren && !filter ? (
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggle(r.id);
                          }}
                          className="rounded text-gray-500 hover:bg-black/5 hover:text-gray-800"
                          aria-label={isOpen ? "Collapse" : "Expand"}
                        >
                          {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                        </button>
                      ) : (
                        <span className="w-3.5 shrink-0" />
                      )}
                      {r.isRef && <CornerDownRight className="h-3.5 w-3.5 shrink-0 text-gray-400" />}
                      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-[5px] text-white ${n.restricted ? "bg-gray-400" : style.dot}`}>
                        <DocIcon node={n} className="h-3.5 w-3.5" />
                      </span>
                      <span className="min-w-0">
                        <span className="flex min-w-0 items-center gap-1.5 whitespace-nowrap">
                          <span className={`truncate font-semibold ${n.restricted ? "italic text-gray-500" : isRejected(n.status) ? "text-gray-400 line-through" : "text-[#1c3a5e]"}`}>
                            {n.restricted ? "Restricted document" : n.docNo}
                          </span>
                          {n.isStart && (
                            <span className="inline-flex items-center gap-0.5 rounded-[3px] bg-[#1c3a5e] px-1 text-[9.5px] font-semibold text-white">
                              <MapPin className="h-2.5 w-2.5" /> Start
                            </span>
                          )}
                          {n.legacy && <span className="rounded-[3px] bg-gray-200 px-1 text-[9.5px] font-semibold text-gray-600">Legacy</span>}
                          {r.isRef && <span className="text-[10.5px] italic text-gray-500">also linked here</span>}
                        </span>
                        <span className="block truncate text-[10.5px] text-gray-500">{n.typeLabel}</span>
                      </span>
                    </div>
                  </td>
                  <td className={CELL}>{r.edge ? <LinkChip edge={r.edge} /> : <span className="text-[11px] text-gray-400">origin</span>}</td>
                  <td className={`${CELL} tabular-nums`}>{n.restricted ? "—" : fmtDate(n.date)}</td>
                  <td className={CELL}>
                    {n.restricted ? (
                      "—"
                    ) : (
                      <span className={`whitespace-nowrap rounded-[4px] border px-1.5 py-[1px] text-[10.5px] font-semibold ${statusClass(n.status)}`}>
                        {formatWorkflowStatus(n.status)}
                      </span>
                    )}
                  </td>
                  <td className={`${CELL} text-gray-700`} title={n.party || ""}>
                    {n.restricted ? "—" : `${n.party || "—"}${n.projectCode ? `, ${n.projectCode}` : ""}`}
                  </td>
                  <td className={`${CELL} text-right tabular-nums`}>{nodeQty(n)}</td>
                  <td className={`${CELL} border-r-0 text-right tabular-nums`}>
                    {n.amount !== null && n.amount !== undefined ? fmtAmt(n.amount) : "—"}
                  </td>
                </tr>
              );
            })}
            {last < visible.length && <tr aria-hidden style={{ height: (visible.length - last) * ROW_H }} />}
            {!visible.length && (
              <tr>
                <td colSpan={7} className="px-3 py-6 text-center text-[12px] text-gray-500">
                  No document in this flow matches “{filter}”.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
