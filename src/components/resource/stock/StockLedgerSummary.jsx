"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { toast } from "sonner";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { useColumnResize } from "@/hooks/useColumnResize";
import RowsAsNeeded from "@/components/common/RowsAsNeeded";
import Highlight from "./Highlight";
import {
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  FileDown,
  Search,
  X,
} from "lucide-react";
import { batchLines, downloadClosingExcel, downloadMovementsExcel } from "./stockExcel";

// ── Movements Modal ─────────────────────────────────────────────
function MovementsModal({ projectCode, itemCode, locationId, onClose }) {
  const router = useRouter();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [batches, setBatches] = useState([]);
  const { tableRef } = useColumnResize();

  useEffect(() => {
    apiRequest({
      url: `${API_ENDPOINTS.RESOURCE.MATERIAL_MANAGEMENT.STOCK.BATCHES}?project_code=${projectCode}&item_code=${encodeURIComponent(itemCode)}`
        + (locationId ? `&location_id=${encodeURIComponent(locationId)}` : ""),
    })
      .then((r) => setBatches(r.data?.batches || []))
      .catch((e) => toast.error(e?.message || "Failed to fetch batches"));
  }, [projectCode, itemCode, locationId]);

  const doFetch = async (pg = 1) => {
    setLoading(true);
    try {
      let url = `${API_ENDPOINTS.RESOURCE.MATERIAL_MANAGEMENT.STOCK.LEDGER_MOVEMENTS}?project_code=${projectCode}&item_code=${itemCode}&page=${pg}&limit=50`;
      if (locationId) url += `&location_id=${encodeURIComponent(locationId)}`;
      if (fromDate) url += `&from_date=${fromDate}`;
      if (toDate) url += `&to_date=${toDate}`;
      const res = await apiRequest({ url, method: "GET" });
      setData(res.data);
    } catch (err) {
      toast.error(err?.message || "Failed to fetch stock movements");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { doFetch(1); }, [projectCode, itemCode]); // eslint-disable-line
  useEffect(() => { setPage(1); doFetch(1); }, [fromDate, toDate]); // eslint-disable-line
  useEffect(() => { doFetch(page); }, [page]); // eslint-disable-line

  const fmtNum = (n) =>
    n == null ? "-" : Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtDate = (d) => {
    if (!d) return "-";
    return new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  };

  const downloadMovements = () => {
    if (!data?.movements) return;
    downloadMovementsExcel(data.movements, itemCode, [[`Project: ${projectCode}`, locationId && `Location: ${locationId}`, (fromDate || toDate) && `${fromDate || "…"} to ${toDate || "…"}`].filter(Boolean).join("   |   ")]);
  };

  const movements = data?.movements || [];
  const pagination = data?.pagination || {};

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
         onClick={onClose}>
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden"
           onClick={(e) => e.stopPropagation()}>

        <div className="flex items-center justify-between px-5 py-3 bg-gradient-to-b from-[#f4f4f4] to-[#e3e3e3] border-b border-[#c4d1df]">
          <div>
            <h2 className="text-sm font-semibold text-gray-800">Stock Ledger — {itemCode}{locationId ? ` @ ${locationId}` : ""}</h2>
            <p className="text-xs text-gray-500 mt-0.5">{data?.item?.itemName || ""} ({data?.item?.unit || ""})</p>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 transition text-lg">✕</button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {batches.length > 0 && (
            <div>
              <div className="mb-1 text-xs font-semibold text-gray-700">Batches in stock now (issued in this order)</div>
              <div className="max-h-[190px] overflow-auto border border-[#9e9e9e]">
                <table className="w-full min-w-max border-collapse text-xs">
                  <thead className="bg-[#b7cfa5] sticky top-0 z-10">
                    <tr>
                      {["Batch", "Vendor Batch / Lot", "Received", "Location", "Qty Received", "Qty Left", "Rate (₹)", "Value (₹)"].map((h, i) => (
                        <th key={h} className={`border border-[#9e9e9e] px-2 py-1.5 font-semibold whitespace-nowrap ${i > 3 ? "text-right" : "text-left"}`}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {batches.map((b) => (
                      <tr key={`${b.batchId}-${b.locationId}`} className="bg-white">
                        <td className="border border-[#e6e4e4] px-2 py-1.5 font-medium whitespace-nowrap">
                          {b.grnId ? (
                            <button onClick={() => router.push(`/resource-management/material/grn/${b.grnId}`)}
                              title="Open its GRN" className="text-blue-600 underline hover:text-blue-800 cursor-pointer">{b.batchNo}</button>
                          ) : b.batchNo}
                        </td>
                        <td className="border border-[#e6e4e4] px-2 py-1.5">{b.supplierBatchNo || "-"}</td>
                        <td className="border border-[#e6e4e4] px-2 py-1.5 whitespace-nowrap">{fmtDate(b.receiptDate)}</td>
                        <td className="border border-[#e6e4e4] px-2 py-1.5">{b.locationId || "-"}</td>
                        <td className="border border-[#e6e4e4] px-2 py-1.5 text-right">{fmtNum(b.qtyReceived)}</td>
                        <td className="border border-[#e6e4e4] px-2 py-1.5 text-right font-semibold text-blue-700">{fmtNum(b.free)}</td>
                        <td className="border border-[#e6e4e4] px-2 py-1.5 text-right">{fmtNum(b.unitCost)}</td>
                        <td className="border border-[#e6e4e4] px-2 py-1.5 text-right">{fmtNum(b.value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="px-2.5 py-0.5 bg-[#b4b4d9] border border-[#6a6aa8] text-xs rounded-sm">From</span>
              <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)}
                className="h-6.5 w-34 border border-[#8f8f8f] px-2 text-xs rounded-sm outline-none" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="px-3 py-0.5 bg-[#b4b4d9] border border-[#6a6aa8] text-xs rounded-sm">To</span>
              <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)}
                className="h-6.5 w-34 border border-[#8f8f8f] px-2 text-xs rounded-sm outline-none" />
            </div>
            <button onClick={downloadMovements}
              className="flex items-center gap-1 px-2 py-0.5 border border-[#4d8ea3] rounded-sm bg-white hover:bg-[#eef6fa] text-[#4d8ea3] transition text-xs cursor-pointer">
              <FileDown size={13} /> Excel
            </button>
            {(fromDate || toDate) && (
              <button onClick={() => { setFromDate(""); setToDate(""); }}
                className="text-xs text-blue-500 hover:text-blue-700 underline">Clear</button>
            )}
            <span className="ml-auto text-xs text-gray-400">
              {movements.length} of {pagination.total || 0} entries
            </span>
          </div>

          {loading ? (
            <div className="flex justify-center py-12"><EdoxMark size={32} /></div>
          ) : (
            <div className="border border-[#9e9e9e] overflow-x-auto">
              <table ref={tableRef} className="w-full min-w-max border-collapse text-xs">
                <thead className="bg-[#b7cfa5] sticky top-0 z-10">
                  <tr>
                    {["#", "Date", "Type", "Source", "Batch", "Qty", "Rate (₹)", "Amount (₹)",
                      "Running Qty", "Running Value (₹)", "Average Rate (₹)", "Location"].map((h) => (
                      <th key={h} className="border border-[#9e9e9e] px-2 py-1.5 text-left font-semibold whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(data?.opening || []).map((o) => (
                    <tr key={`open-${o.locationId}`} className="bg-[#f8fafc] italic text-gray-600">
                      <td className="border border-[#e6e4e4] px-2 py-1.5" colSpan={8}>
                        Opening balance (before From date){o.locationId ? ` — ${o.locationId}` : ""}
                      </td>
                      <td className="border border-[#e6e4e4] px-2 py-1.5 text-right font-semibold">{fmtNum(o.qty)}</td>
                      <td className="border border-[#e6e4e4] px-2 py-1.5 text-right font-semibold">{fmtNum(o.value)}</td>
                      <td className="border border-[#e6e4e4] px-2 py-1.5 text-right">{o.qty > 0 ? fmtNum(o.value / o.qty) : "-"}</td>
                      <td className="border border-[#e6e4e4] px-2 py-1.5">{o.locationId || "-"}</td>
                    </tr>
                  ))}
                  {movements.length === 0 && (
                    <tr><td colSpan={12} className="text-center py-6 text-xs text-gray-400">No movements found</td></tr>
                  )}
                  {movements.map((m, i) => {
                    const isIn = m.type === "GRN";
                    return (
                      <tr key={m.id} className={i % 2 === 0 ? "bg-[#f2f2f2]" : "bg-white"}>
                        <td className="border border-[#e6e4e4] px-2 py-1.5 text-center text-gray-500">{i + 1}</td>
                        <td className="border border-[#e6e4e4] px-2 py-1.5 whitespace-nowrap">{fmtDate(m.date)}</td>
                        <td className={`border border-[#e6e4e4] px-2 py-1.5 text-center font-semibold ${isIn ? "text-green-700" : "text-red-600"}`}>
                          {m.isReversal ? `${m.type} (Rev)` : m.type}
                        </td>
                        <td className="border border-[#e6e4e4] px-2 py-1.5">
                          {m.sourceId ? (
                            <button
                              onClick={() => {
                                const type = (m.sourceType || "").toLowerCase();
                                if (type === "grn") router.push(`/resource-management/material/grn/${m.sourceId}`);
                                else if (type === "gin") router.push(`/resource-management/material/gin/${m.sourceId}`);
                              }}
                              className="text-blue-600 underline hover:text-blue-800 cursor-pointer font-medium"
                            >
                              {m.sourceType} #{m.sourceId}
                            </button>
                          ) : (
                            <span className="text-gray-700">{m.sourceType} #{m.sourceId}</span>
                          )}
                        </td>
                        <td className="border border-[#e6e4e4] px-2 py-1.5 whitespace-nowrap">
                          {(m.batches || []).map((b) => (
                            <div key={b.batchId ?? b.batchNo}>
                              {b.batchNo}{b.supplierBatchNo ? ` (${b.supplierBatchNo})` : ""}{m.batches.length > 1 ? ` × ${b.qty}` : ""}
                            </div>
                          ))}
                          {!m.batches?.length && "-"}
                        </td>
                        <td className={`border border-[#e6e4e4] px-2 py-1.5 text-right font-medium ${isIn ? "text-green-700" : "text-red-600"}`}>
                          {isIn ? "+" : "−"}{fmtNum(m.qty)}
                        </td>
                        <td className="border border-[#e6e4e4] px-2 py-1.5 text-right">{fmtNum(m.rate)}</td>
                        <td className="border border-[#e6e4e4] px-2 py-1.5 text-right">{fmtNum(Math.abs(m.amount))}</td>
                        <td className="border border-[#e6e4e4] px-2 py-1.5 text-right font-semibold text-blue-700">{fmtNum(m.runningQty)}</td>
                        <td className="border border-[#e6e4e4] px-2 py-1.5 text-right font-semibold text-blue-700">{fmtNum(m.runningValue)}</td>
                        <td className="border border-[#e6e4e4] px-2 py-1.5 text-right">{fmtNum(m.wacRate)}</td>
                        <td className="border border-[#e6e4e4] px-2 py-1.5 text-gray-600">{m.locationId || "-"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between px-1 py-1 text-xs text-gray-600">
              <span>Page {pagination.currentPage} of {pagination.totalPages}</span>
              <div className="flex gap-1">
                <button disabled={page === 1} onClick={() => setPage((p) => p - 1)}
                  className="px-2 py-0.5 border border-[#9e9e9e] rounded disabled:opacity-40 hover:bg-[#e6e6e6] transition">‹ Prev</button>
                <button disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)}
                  className="px-2 py-0.5 border border-[#9e9e9e] rounded disabled:opacity-40 hover:bg-[#e6e6e6] transition">Next ›</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


// ── Child-level columns ─────────────────────────────────────────
const CHILD_COLS = [
  { key: "itemCode",    label: "Item Code",       cls: "text-left",   cellCls: "text-blue-600 font-medium", numeric: false },
  { key: "itemName",    label: "Item Name",       cls: "text-left",   cellCls: "truncate",                  numeric: false },
  { key: "unit",        label: "Unit",            cls: "text-center", cellCls: "text-center text-gray-600", numeric: false },
  { key: "locationId",  label: "Location",        cls: "text-left",   cellCls: "text-gray-600",             numeric: false },
  { key: "batchText",   label: "Batch No / Lot",  cls: "text-left",   cellCls: "text-gray-700 whitespace-pre-line", numeric: false },
  { key: "closingQty",  label: "Closing Qty",     cls: "text-right",  cellCls: "text-right",                numeric: true  },
  { key: "wacRate",     label: "Average Rate (₹)",    cls: "text-right",  cellCls: "text-right",                numeric: true  },
  { key: "closingValue",label: "Closing Value (₹)", cls: "text-right", cellCls: "text-right font-medium",   numeric: true  },
];

const NON_NUMERIC_CHILD_KEYS = CHILD_COLS.filter((c) => !c.numeric).map((c) => c.key);

function ChildTable({ items: rawItems = [], onItemClick, highlight = "" }) {
  const { tableRef } = useColumnResize();
  const items = useMemo(() =>
    rawItems.map((item) => {
      const cleaned = { ...item, batchText: batchLines(item) };
      NON_NUMERIC_CHILD_KEYS.forEach((k) => {
        const v = cleaned[k];
        if (v == null || String(v).trim() === "") cleaned[k] = "-";
      });
      return cleaned;
    }),
    [rawItems]
  );

  const [sortConfig, setSortConfig] = useState({ key: null, direction: null });
  const [filterConfig, setFilterConfig] = useState({});
  const [activeFilterCol, setActiveFilterCol] = useState(null);
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0 });
  const [filterSearch, setFilterSearch] = useState("");
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!activeFilterCol) return;
    const close = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setActiveFilterCol(null);
        setFilterSearch("");
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [activeFilterCol]);

  const handleSort = (key) => {
    setSortConfig((prev) => {
      if (prev.key !== key) return { key, direction: "asc" };
      if (prev.direction === "asc") return { key, direction: "desc" };
      return { key: null, direction: null };
    });
  };

  const openFilter = (e, col) => {
    e.stopPropagation();
    if (activeFilterCol === col) { setActiveFilterCol(null); setFilterSearch(""); return; }
    const rect = e.currentTarget.getBoundingClientRect();
    const DROPDOWN_WIDTH = 200;
    const left = rect.left + DROPDOWN_WIDTH > window.innerWidth ? rect.right - DROPDOWN_WIDTH : rect.left;
    setDropdownPos({ top: rect.bottom + 2, left });
    setActiveFilterCol(col);
    setFilterSearch("");
  };

  const getUniqueValues = useCallback((key) => {
    const seen = new Set();
    items.forEach((r) => {
      const v = r[key];
      const s = (v == null || String(v).trim() === "") ? "-" : String(v).trim();
      seen.add(s);
    });
    return [...seen].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [items]);

  const toggleFilterValue = (col, val) => {
    setFilterConfig((prev) => {
      const cur = prev[col] || [];
      return { ...prev, [col]: cur.includes(val) ? cur.filter((v) => v !== val) : [...cur, val] };
    });
  };

  const toggleSelectAll = (col) => {
    const unique = getUniqueValues(col);
    const cur = filterConfig[col] || [];
    setFilterConfig((prev) => ({ ...prev, [col]: (cur.length === 0 || cur.length === unique.length) ? [] : unique }));
  };

  const isFilterActive = (col) => { const s = filterConfig[col]; return s && s.length > 0; };
  const clearFilter = (col) => setFilterConfig((prev) => ({ ...prev, [col]: [] }));

  const filtered = items.filter((row) =>
    Object.entries(filterConfig).every(([col, sel]) => {
      if (!sel || sel.length === 0) return true;
      const v = row[col];
      const s = (v == null || String(v).trim() === "") ? "-" : String(v).trim();
      return sel.includes(s);
    })
  );

  const sorted = [...filtered].sort((a, b) => {
    if (!sortConfig.key) return 0;
    const va = a[sortConfig.key] ?? "";
    const vb = b[sortConfig.key] ?? "";
    const numA = parseFloat(String(va).replace(/,/g, ""));
    const numB = parseFloat(String(vb).replace(/,/g, ""));
    if (!isNaN(numA) && !isNaN(numB))
      return sortConfig.direction === "asc" ? numA - numB : numB - numA;
    const sa = String(va).toLowerCase(), sb = String(vb).toLowerCase();
    if (sa < sb) return sortConfig.direction === "asc" ? -1 : 1;
    if (sa > sb) return sortConfig.direction === "asc" ? 1 : -1;
    return 0;
  });

  const fmtNum = (n) => n == null ? "-" : Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const renderFilterDropdown = () => {
    if (!activeFilterCol || typeof document === "undefined") return null;
    const unique = getUniqueValues(activeFilterCol);
    const selected = filterConfig[activeFilterCol] || [];
    const visible = filterSearch.trim() ? unique.filter((v) => v.toLowerCase().includes(filterSearch.toLowerCase())) : unique;
    const allChecked = selected.length === 0 || selected.length === unique.length;
    const someChecked = selected.length > 0 && selected.length < unique.length;
    return createPortal(
      <div
        ref={dropdownRef}
        style={{ position: "fixed", top: dropdownPos.top, left: dropdownPos.left, zIndex: 9999 }}
        className="w-[200px] bg-white border border-gray-200 rounded-lg shadow-xl overflow-hidden select-none"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="px-2 py-2 border-b border-gray-100">
          <div className="relative">
            <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
            <input autoFocus value={filterSearch} onChange={(e) => setFilterSearch(e.target.value)} placeholder="Search..."
              className="w-full pl-6 pr-2 py-1 text-xs border border-gray-200 rounded outline-none focus:border-blue-400" />
          </div>
        </div>
        <div onClick={() => toggleSelectAll(activeFilterCol)} className="flex items-center gap-2 px-3 py-1.5 hover:bg-gray-50 cursor-pointer border-b border-gray-100">
          <input type="checkbox" readOnly checked={allChecked} ref={(el) => { if (el) el.indeterminate = someChecked; }} className="cursor-pointer accent-blue-500" />
          <span className="text-xs font-semibold text-gray-600">Select All</span>
          {isFilterActive(activeFilterCol) && (
            <button onClick={(e) => { e.stopPropagation(); clearFilter(activeFilterCol); }} className="ml-auto text-[10px] text-blue-500 hover:text-blue-700 font-medium">Clear</button>
          )}
        </div>
        <div className="max-h-[200px] overflow-y-auto">
          {visible.length === 0 ? (
            <div className="px-3 py-3 text-xs text-gray-400 text-center">No results</div>
          ) : visible.map((val) => (
            <div key={val} onClick={() => toggleFilterValue(activeFilterCol, val)} className="flex items-center gap-2 px-3 py-1.5 hover:bg-blue-50 cursor-pointer">
              <input type="checkbox" readOnly checked={selected.length === 0 ? false : selected.includes(val)} className="cursor-pointer accent-blue-500 shrink-0" />
              <span className="text-xs text-gray-700 truncate">{val}</span>
            </div>
          ))}
        </div>
      </div>,
      document.body
    );
  };

  const ColHeader = ({ col }) => {
    const filterOn = isFilterActive(col.key);
    return (
      <th className={`border border-[#9e9e9e] px-2 py-1.5 font-semibold ${col.cls}`}>
        <div className="flex items-center justify-between gap-1">
          <span onClick={() => handleSort(col.key)} className="cursor-pointer flex-1 truncate">{col.label}</span>
          <div className="flex items-center gap-0.5 shrink-0">
            <span onClick={() => handleSort(col.key)} className="cursor-pointer text-[#2e5a72] hover:text-[#144664]">
              {sortConfig.key === col.key
                ? sortConfig.direction === "asc" ? <ArrowUp size={11} /> : <ArrowDown size={11} />
                : <ArrowUpDown size={11} className="opacity-60" />}
            </span>
            <span onClick={(e) => openFilter(e, col.key)}
              className={`cursor-pointer rounded px-0.5 hover:bg-black/10 transition-colors ${filterOn ? "text-blue-700" : "text-[#2e5a72]"}`}>
              {filterOn ? (
                <span className="relative inline-flex items-center">
                  <ChevronDown size={11} />
                  <span className="absolute -top-2 -right-2 bg-blue-500 text-white text-[9px] rounded-full w-3 h-3 flex items-center justify-center font-bold">
                    {filterConfig[col.key]?.length}
                  </span>
                </span>
              ) : <ChevronDown size={11} />}
            </span>
          </div>
        </div>
      </th>
    );
  };

  return (
    <div className="ml-6 border-l-4 border-[#7fc3d4] overflow-x-auto">
      <table ref={tableRef} className="w-full min-w-max border-collapse text-xs bg-[#f0f7fa]">
        <thead>
          <tr className="bg-[#c5dde8]">
            <th className="border border-[#9e9e9e] px-2 py-1.5 text-center font-semibold w-[60px] min-w-[60px]">Sl. no</th>
            {CHILD_COLS.map((col) => <ColHeader key={col.key} col={col} />)}
          </tr>
        </thead>
        {sorted.length === 0 ? (
          <tbody>
            <tr><td colSpan={CHILD_COLS.length + 1} className="px-4 py-3 text-xs text-gray-400">No items</td></tr>
          </tbody>
        ) : (
          <RowsAsNeeded rows={sorted} rowHeight={29}>
          {(item, ci) => (
            <tr
              key={ci}
              onClick={(e) => { e.stopPropagation(); onItemClick?.(item); }}
              className={`cursor-pointer border-b border-[#d4e8ef] hover:bg-[#dff0f7] transition-colors ${ci % 2 === 0 ? "bg-[#f0f7fa]" : "bg-white"}`}
            >
              <td className="border border-[#d4e8ef] px-2 py-1.5 text-center text-gray-500">{item.slNo || ci + 1}</td>
              {CHILD_COLS.map((col) => (
                <td key={col.key} className={`border border-[#d4e8ef] px-2 py-1.5 ${col.cellCls}`}
                  title={col.key === "itemName" ? item[col.key] : undefined}>
                  {col.numeric ? fmtNum(item[col.key]) : <Highlight text={item[col.key] ?? "-"} term={highlight} />}
                </td>
              ))}
            </tr>
          )}
          </RowsAsNeeded>
        )}
      </table>
      {renderFilterDropdown()}
    </div>
  );
}


// ── Parent-level Sort/Filter Header ─────────────────────────────
function SortFilterHeader({ colKey, label, sortConfig, onSort, filterConfig, onOpenFilter, isFilterActive }) {
  const filterOn = isFilterActive(colKey);
  return (
    <th className="border border-[#9e9e9e] px-2 py-1 font-semibold whitespace-nowrap">
      <div className="flex items-center justify-between gap-1">
        <span onClick={() => onSort(colKey)} className="cursor-pointer flex-1 truncate">
          {label}
        </span>
        <div className="flex items-center gap-0.5 shrink-0">
          <span onClick={() => onSort(colKey)} className="cursor-pointer text-white/70 hover:text-white">
            {sortConfig.key === colKey
              ? sortConfig.direction === "asc"
                ? <ArrowUp size={13} />
                : <ArrowDown size={13} />
              : <ArrowUpDown size={13} className="opacity-40" />}
          </span>
          <span
            onClick={(e) => onOpenFilter(e, colKey)}
            className={`cursor-pointer rounded px-0.5 hover:bg-black/10 transition-colors ${filterOn ? "text-yellow-300" : "text-white/70"}`}
          >
            {filterOn ? (
              <span className="relative inline-flex items-center">
                <ChevronDown size={13} />
                <span className="absolute -top-2 -right-2 bg-blue-500 text-white text-[9px] rounded-full w-3.5 h-3.5 flex items-center justify-center font-bold">
                  {filterConfig[colKey]?.length}
                </span>
              </span>
            ) : (
              <ChevronDown size={13} />
            )}
          </span>
        </div>
      </div>
    </th>
  );
}


// ── Main Summary Component ──────────────────────────────────────
export default function StockLedgerSummary({ projectCode }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [asOfDate, setAsOfDate] = useState("");
  const [search, setSearch] = useState("");
  const [selectedItem, setSelectedItem] = useState(null);
  const { tableRef } = useColumnResize();

  // ─── SORT
  const [sortConfig, setSortConfig] = useState({ key: null, direction: null });
  const handleSort = (key) => {
    setSortConfig((prev) => {
      if (prev.key !== key) return { key, direction: "asc" };
      if (prev.direction === "asc") return { key, direction: "desc" };
      return { key: null, direction: null };
    });
  };

  // ─── FILTER
  const [filterConfig, setFilterConfig] = useState({});
  const [activeFilterCol, setActiveFilterCol] = useState(null);
  const [dropdownPos, setDropdownPos] = useState({ top: 0, left: 0 });
  const [filterSearch, setFilterSearch] = useState("");
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!activeFilterCol) return;
    const close = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setActiveFilterCol(null);
        setFilterSearch("");
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [activeFilterCol]);

  const openFilter = (e, col) => {
    e.stopPropagation();
    if (activeFilterCol === col) { setActiveFilterCol(null); setFilterSearch(""); return; }
    const rect = e.currentTarget.getBoundingClientRect();
    const DROPDOWN_WIDTH = 200;
    const left = rect.left + DROPDOWN_WIDTH > window.innerWidth ? rect.right - DROPDOWN_WIDTH : rect.left;
    setDropdownPos({ top: rect.bottom + 2, left });
    setActiveFilterCol(col);
    setFilterSearch("");
  };

  const getUniqueValues = useCallback((key) => {
    const seen = new Set();
    data.forEach((row) => {
      const v = row[key];
      const s = (v == null || String(v).trim() === "") ? "-" : String(v).trim();
      seen.add(s);
    });
    return [...seen].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [data]);

  const toggleFilterValue = (col, val) => {
    setFilterConfig((prev) => {
      const cur = prev[col] || [];
      return { ...prev, [col]: cur.includes(val) ? cur.filter((v) => v !== val) : [...cur, val] };
    });
  };

  const toggleSelectAll = (col) => {
    const unique = getUniqueValues(col);
    const cur = filterConfig[col] || [];
    setFilterConfig((prev) => ({ ...prev, [col]: (cur.length === 0 || cur.length === unique.length) ? [] : unique }));
  };

  const isFilterActive = (col) => { const s = filterConfig[col]; return s && s.length > 0; };
  const clearFilter = (col) => setFilterConfig((prev) => ({ ...prev, [col]: [] }));

  // ─── EXPANDED ROWS
  const [expandedRows, setExpandedRows] = useState(new Set());
  const groupKey = (g) => g.ccCode || g.ccName || "__none__";
  const toggleRow = (key) => {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  };

  const fetchSummary = async () => {
    setLoading(true);
    try {
      let url = `${API_ENDPOINTS.RESOURCE.MATERIAL_MANAGEMENT.STOCK.LEDGER_SUMMARY}?project_code=${projectCode}`;
      if (asOfDate) url += `&as_of_date=${asOfDate}`;
      const res = await apiRequest({ url, method: "GET" });
      setData(res.data || []);
    } catch (err) {
      toast.error(err?.message || "Failed to fetch stock ledger summary");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!projectCode) return;
    fetchSummary();
  }, [projectCode, asOfDate]); // eslint-disable-line

  // ─── SEARCH FILTER
  const term = search.trim();
  const searchFiltered = useMemo(() => {
    if (!term) return data;
    const lower = term.toLowerCase();
    const hit = (v) => v != null && String(v).toLowerCase().includes(lower);
    const out = [];
    for (const g of data) {
      if (hit(g.ccCode) || hit(g.ccName)) { out.push(g); continue; }
      const items = (g.items || []).filter((it) =>
        hit(it.itemCode) || hit(it.itemName) || hit(it.locationId) || hit(it.unit) || hit(batchLines(it)));
      if (items.length) {
        out.push({ ...g, items, totalValue: items.reduce((t, it) => t + Number(it.closingValue || 0), 0) });
      }
    }
    return out;
  }, [data, term]);
  const matchCount = useMemo(
    () => searchFiltered.reduce((n, g) => n + (g.items || []).length, 0),
    [searchFiltered]
  );

  // ─── COLUMN FILTER
  const columnFiltered = searchFiltered.filter((row) =>
    Object.entries(filterConfig).every(([col, sel]) => {
      if (!sel || sel.length === 0) return true;
      const v = row[col];
      const s = (v == null || String(v).trim() === "") ? "-" : String(v).trim();
      return sel.includes(s);
    })
  );

  // ─── SORT
  const sorted = [...columnFiltered].sort((a, b) => {
    if (!sortConfig.key) return 0;
    const va = a[sortConfig.key] ?? "";
    const vb = b[sortConfig.key] ?? "";
    const numA = parseFloat(String(va).replace(/,/g, ""));
    const numB = parseFloat(String(vb).replace(/,/g, ""));
    if (!isNaN(numA) && !isNaN(numB))
      return sortConfig.direction === "asc" ? numA - numB : numB - numA;
    const sa = String(va).toLowerCase(), sb = String(vb).toLowerCase();
    if (sa < sb) return sortConfig.direction === "asc" ? -1 : 1;
    if (sa > sb) return sortConfig.direction === "asc" ? 1 : -1;
    return 0;
  });

  const fmtNum = (n) =>
    n == null ? "-" : Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const totalStockValue = sorted.reduce((sum, r) => sum + Number(r.totalValue || 0), 0);

  const COLS = [
    { key: "ccCode", label: "Code" },
    { key: "ccName", label: "CC Name" },
    { key: "totalValue", label: "Stock Amount" },
  ];

  const renderFilterDropdown = () => {
    if (!activeFilterCol) return null;
    const unique = getUniqueValues(activeFilterCol);
    const selected = filterConfig[activeFilterCol] || [];
    const visible = filterSearch.trim()
      ? unique.filter((v) => v.toLowerCase().includes(filterSearch.toLowerCase()))
      : unique;
    const allChecked = selected.length === 0 || selected.length === unique.length;
    const someChecked = selected.length > 0 && selected.length < unique.length;

    return (
      <div
        ref={dropdownRef}
        style={{ position: "fixed", top: dropdownPos.top, left: dropdownPos.left, zIndex: 9999 }}
        className="w-[200px] bg-white border border-gray-200 rounded-lg shadow-xl overflow-hidden select-none"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="px-2 py-2 border-b border-gray-100">
          <div className="relative">
            <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              autoFocus
              value={filterSearch}
              onChange={(e) => setFilterSearch(e.target.value)}
              placeholder="Search..."
              className="w-full pl-6 pr-2 py-1 text-xs border border-gray-200 rounded outline-none focus:border-blue-400"
            />
          </div>
        </div>
        <div
          onClick={() => toggleSelectAll(activeFilterCol)}
          className="flex items-center gap-2 px-3 py-1.5 hover:bg-gray-50 cursor-pointer border-b border-gray-100"
        >
          <input
            type="checkbox"
            readOnly
            checked={allChecked}
            ref={(el) => { if (el) el.indeterminate = someChecked; }}
            className="cursor-pointer accent-blue-500"
          />
          <span className="text-xs font-semibold text-gray-600">Select All</span>
          {isFilterActive(activeFilterCol) && (
            <button
              onClick={(e) => { e.stopPropagation(); clearFilter(activeFilterCol); }}
              className="ml-auto text-[10px] text-blue-500 hover:text-blue-700 font-medium"
            >
              Clear
            </button>
          )}
        </div>
        <div className="max-h-[200px] overflow-y-auto">
          {visible.length === 0 ? (
            <div className="px-3 py-3 text-xs text-gray-400 text-center">No results</div>
          ) : (
            visible.map((val) => (
              <div
                key={val}
                onClick={() => toggleFilterValue(activeFilterCol, val)}
                className="flex items-center gap-2 px-3 py-1.5 hover:bg-blue-50 cursor-pointer"
              >
                <input
                  type="checkbox"
                  readOnly
                  checked={selected.length === 0 ? false : selected.includes(val)}
                  className="cursor-pointer accent-blue-500 shrink-0"
                />
                <span className="text-xs text-gray-700 truncate">{val}</span>
              </div>
            ))
          )}
        </div>
      </div>
    );
  };

  if (loading) {
    return <div className="flex justify-center items-center h-[300px]"><EdoxMark size={32} /></div>;
  }

  return (
    <div className="space-y-3">
      {/* Controls row */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <span className="px-2.5 py-0.5 bg-[#b4b4d9] border border-[#6a6aa8] text-xs rounded-sm">As of</span>
          <input type="date" value={asOfDate} onChange={(e) => setAsOfDate(e.target.value)}
            className="h-6.5 w-34 border border-[#8f8f8f] px-2 text-xs rounded-sm outline-none" />
        </div>
        <div className="flex items-center gap-1.5 border border-[#8f8f8f] rounded-sm px-2 py-0.5 bg-white focus-within:border-[#4d8ea3]">
          <Search size={12} className="text-gray-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") setSearch(""); }}
            placeholder="Search item, batch / lot, location or CC..."
            className="text-xs outline-none w-64" />
          {search && (
            <button onClick={() => setSearch("")} title="Clear (Esc)"
              className="text-gray-400 hover:text-gray-600 cursor-pointer">
              <X size={12} />
            </button>
          )}
        </div>
        {term && (
          <span className="text-[11px] text-gray-500">
            {matchCount} item{matchCount === 1 ? "" : "s"} in {searchFiltered.length} group{searchFiltered.length === 1 ? "" : "s"}
          </span>
        )}
        <button onClick={() => downloadClosingExcel({ groups: sorted, title: "STOCK LEDGER SUMMARY", file: "Stock_Ledger_Summary", lines: [[`Project: ${projectCode}`, `As of: ${asOfDate || "today"}`].join("   |   ")] })}
          className="flex items-center gap-1 px-2 py-0.5 border border-[#4d8ea3] rounded-sm bg-white hover:bg-[#eef6fa] text-[#4d8ea3] transition text-xs cursor-pointer">
          <FileDown size={13} /> Excel
        </button>
      </div>

      {/* Table — same pattern as StockTable */}
      {sorted.length === 0 ? (
        <div className="text-center py-12 text-sm text-gray-400">
          {term ? <>No item matches “{term}”</> : "No stock ledger data found"}
        </div>
      ) : (
        <div className="xl:max-w-5xl xl:mx-auto border border-[#9e9e9e] overflow-x-auto relative">
          <div className="max-h-[608px] overflow-y-auto">
            <table ref={tableRef} className="w-full min-w-max border-collapse text-sm">
              <thead className="bg-[#144664] sticky top-0 z-10 text-white">
                <tr>
                  <th className="border border-[#9e9e9e] px-2 py-1 font-semibold whitespace-nowrap w-[65px]">
                    Sl. no
                  </th>
                  {COLS.map((col) => (
                    <SortFilterHeader
                      key={col.key}
                      colKey={col.key}
                      label={col.label}
                      sortConfig={sortConfig}
                      onSort={handleSort}
                      filterConfig={filterConfig}
                      onOpenFilter={openFilter}
                      isFilterActive={isFilterActive}
                    />
                  ))}
                </tr>
              </thead>
              <tbody>
                {sorted.map((row, idx) => {
                  const key = groupKey(row);
                  const isExpanded = !!term || expandedRows.has(key);
                  const isEven = idx % 2 === 0;

                  return (
                    <React.Fragment key={`group-${key}`}>
                      <tr
                        onClick={() => toggleRow(key)}
                        className={`cursor-pointer ${isEven ? "bg-[#f2f2f2]" : "bg-white"} hover:bg-[#e6e6e6]`}
                      >
                        <td className="border border-[#e6e4e4] px-2 py-1 text-center">
                          <div className="flex items-center justify-center gap-1">
                            {isExpanded
                              ? <ChevronDown size={14} className="text-gray-500 shrink-0" />
                              : <ChevronRight size={14} className="text-gray-500 shrink-0" />}
                            <span className="font-semibold">{row.slNo || idx + 1}</span>
                          </div>
                        </td>
                        <td className="border border-[#e6e4e4] px-2 py-1 font-semibold">
                          <Highlight text={row.ccCode} term={term} />
                        </td>
                        <td className="border border-[#e6e4e4] px-2 py-1 font-semibold">
                          <Highlight text={row.ccName || "-"} term={term} />
                        </td>
                        <td className="border border-[#e6e4e4] px-2 py-1 text-right font-semibold">
                          {fmtNum(row.totalValue)}
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr>
                          <td colSpan={4} className="p-0 border border-[#e6e4e4]">
                            <ChildTable
                              items={row.items || []}
                              highlight={term}
                              onItemClick={(item) => setSelectedItem({ itemCode: item.itemCode, locationId: item.locationId })}
                            />
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}

                {/* TOTAL ROW */}
                <tr className="bg-[#cfe0f5] font-semibold sticky bottom-0">
                  <td className="border border-[#9e9e9e] px-2 py-1" colSpan={3}>
                    {term ? "TOTAL (matching items)" : "TOTAL STOCK VALUE"}
                  </td>
                  <td className="border border-[#9e9e9e] px-2 py-1 text-right">
                    {fmtNum(totalStockValue)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {renderFilterDropdown()}
        </div>
      )}

      {selectedItem && (
        <MovementsModal
          projectCode={projectCode}
          itemCode={selectedItem.itemCode}
          locationId={selectedItem.locationId}
          onClose={() => setSelectedItem(null)}
        />
      )}
    </div>
  );
}
