"use client";

import React, { useState, useEffect } from "react";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { toast } from "sonner";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { useColumnResize } from "@/hooks/useColumnResize";
import { Eye, Trash2, CheckCircle, FileDown, ChevronDown, ChevronRight } from "lucide-react";

// ── Detail Modal ────────────────────────────────────────────────
function ClosingStockDetailModal({ closingStockId, onClose }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState({});
  const { tableRef } = useColumnResize();

  useEffect(() => {
    (async () => {
      try {
        const res = await apiRequest({
          url: `${API_ENDPOINTS.RESOURCE.MATERIAL_MANAGEMENT.STOCK.CLOSING_STOCK_DETAIL}/${closingStockId}`,
          method: "GET",
        });
        setData(res.data);
      } catch (err) {
        toast.error(err?.message || "Failed to fetch closing stock detail");
      } finally {
        setLoading(false);
      }
    })();
  }, [closingStockId]);

  const fmtNum = (n) =>
    n == null ? "-" : Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const toggleGroup = (key) =>
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));

  const downloadExcel = () => {
    if (!data?.groups) return;
    import("xlsx").then((XLSX) => {
      const rows = [
        ["CC Code", "CC Name", "Item Code", "Item Name", "Unit", "Location",
         "Closing Qty", "WAC Rate (₹)", "Closing Value (₹)"],
      ];
      for (const g of data.groups) {
        for (const item of g.items) {
          rows.push([
            g.ccCode, g.ccName, item.itemCode, item.itemName, item.unit,
            item.locationId || "-", item.closingQty, item.wacRate, item.closingValue,
          ]);
        }
        rows.push(["", "", "", "", "", "", "", "Sub-Total:", g.totalValue]);
      }
      rows.push(["", "", "", "", "", "", "", "Grand Total:", data.totalValue]);

      const ws = XLSX.utils.aoa_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Closing Stock");
      XLSX.writeFile(wb, `Closing_Stock_${data.fyCode || ""}_${data.closingDate || ""}.xlsx`);
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
         onClick={onClose}>
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden"
           onClick={(e) => e.stopPropagation()}>

        <div className="flex items-center justify-between px-5 py-3 bg-gradient-to-b from-[#f4f4f4] to-[#e3e3e3] border-b border-[#c4d1df]">
          <div>
            <h2 className="text-sm font-semibold text-gray-800">Closing Stock Detail</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {data?.fyCode || ""} — {data?.closingDate || ""}
              {data?.status && (
                <span className={`ml-2 px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                  data.status === "Finalized" ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"
                }`}>{data.status}</span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={downloadExcel}
              className="flex items-center gap-1 px-2 py-0.5 border border-[#4d8ea3] rounded-sm bg-white hover:bg-[#eef6fa] text-[#4d8ea3] transition text-xs cursor-pointer">
              <FileDown size={13} /> Excel
            </button>
            <button onClick={onClose} className="text-gray-500 hover:text-gray-700 transition text-lg">✕</button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {loading ? (
            <div className="flex justify-center py-12"><EdoxMark size={32} /></div>
          ) : !data ? (
            <div className="text-center py-12 text-sm text-gray-400">Not found</div>
          ) : (
            <>
              {/* Summary cards */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-blue-50 border border-blue-200 rounded px-3 py-2">
                  <div className="text-xs text-blue-500">Total Items</div>
                  <div className="text-lg font-bold text-blue-800">{data.totalItems}</div>
                </div>
                <div className="bg-green-50 border border-green-200 rounded px-3 py-2">
                  <div className="text-xs text-green-500">Total Value</div>
                  <div className="text-lg font-bold text-green-800">₹ {fmtNum(data.totalValue)}</div>
                </div>
                <div className="bg-gray-50 border border-gray-200 rounded px-3 py-2">
                  <div className="text-xs text-gray-500">{data.description || "—"}</div>
                  <div className="text-sm font-medium text-gray-700 mt-0.5">FY: {data.fyCode}</div>
                </div>
              </div>

              {/* Items table */}
              <div className="border border-[#9e9e9e] overflow-x-auto">
                <table ref={tableRef} className="w-full min-w-max border-collapse text-xs">
                  <thead className="bg-[#7fc3d4] sticky top-0 z-10">
                    <tr>
                      {["#", "Item Code", "Item Name", "Unit", "Location",
                        "Closing Qty", "WAC Rate (₹)", "Closing Value (₹)"].map((h) => (
                        <th key={h} className="border border-[#5aafc2] px-2 py-1.5 text-left font-semibold whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(data.groups || []).map((g) => {
                      const isOpen = expanded[g.slNo] !== false;
                      return (
                        <React.Fragment key={g.slNo}>
                          <tr className="bg-[#dce7ec] cursor-pointer hover:bg-[#c8dbe3]"
                              onClick={() => toggleGroup(g.slNo)}>
                            <td colSpan={5} className="border border-[#b0c4ce] px-2 py-1.5 font-semibold text-gray-800">
                              <span className="inline-flex items-center gap-1">
                                {isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                                {g.ccCode} — {g.ccName || "Uncategorized"}
                                <span className="text-gray-500 font-normal ml-2">({g.items.length} items)</span>
                              </span>
                            </td>
                            <td className="border border-[#b0c4ce] px-2 py-1.5 text-right font-semibold" colSpan={2}>Sub-Total:</td>
                            <td className="border border-[#b0c4ce] px-2 py-1.5 text-right font-bold text-blue-800">₹ {fmtNum(g.totalValue)}</td>
                          </tr>
                          {isOpen && g.items.map((item) => (
                            <tr key={item.slNo} className="hover:bg-[#eef6fa]">
                              <td className="border border-[#e6e4e4] px-2 py-1 text-center text-gray-500">{item.slNo}</td>
                              <td className="border border-[#e6e4e4] px-2 py-1 text-blue-600 font-medium">{item.itemCode}</td>
                              <td className="border border-[#e6e4e4] px-2 py-1 truncate max-w-[200px]">{item.itemName || "-"}</td>
                              <td className="border border-[#e6e4e4] px-2 py-1 text-center text-gray-600">{item.unit || "-"}</td>
                              <td className="border border-[#e6e4e4] px-2 py-1 text-gray-600">{item.locationId || "-"}</td>
                              <td className="border border-[#e6e4e4] px-2 py-1 text-right font-medium">{fmtNum(item.closingQty)}</td>
                              <td className="border border-[#e6e4e4] px-2 py-1 text-right">{fmtNum(item.wacRate)}</td>
                              <td className="border border-[#e6e4e4] px-2 py-1 text-right font-semibold">{fmtNum(item.closingValue)}</td>
                            </tr>
                          ))}
                        </React.Fragment>
                      );
                    })}
                    <tr className="bg-[#b7cfa5] font-bold">
                      <td colSpan={7} className="border border-[#9e9e9e] px-2 py-1.5 text-right">Grand Total:</td>
                      <td className="border border-[#9e9e9e] px-2 py-1.5 text-right text-blue-900">₹ {fmtNum(data.totalValue)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}


// ── Main List Component ─────────────────────────────────────────
export default function ClosingStockList({ projectCode }) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewId, setViewId] = useState(null);
  const { tableRef } = useColumnResize();

  const fetchList = async () => {
    setLoading(true);
    try {
      const res = await apiRequest({
        url: `${API_ENDPOINTS.RESOURCE.MATERIAL_MANAGEMENT.STOCK.CLOSING_STOCK_LIST}?project_code=${projectCode}`,
        method: "GET",
      });
      setRecords(res.data || []);
    } catch (err) {
      toast.error(err?.message || "Failed to fetch closing stock list");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!projectCode) return;
    fetchList();
  }, [projectCode]); // eslint-disable-line

  const fmtNum = (n) =>
    n == null ? "-" : Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const handleFinalize = async (id) => {
    if (!confirm("Are you sure you want to finalize this closing stock? This cannot be undone.")) return;
    try {
      await apiRequest({
        url: `${API_ENDPOINTS.RESOURCE.MATERIAL_MANAGEMENT.STOCK.CLOSING_STOCK_FINALIZE}/${id}/finalize`,
        method: "POST",
      });
      toast.success("Closing stock finalized");
      fetchList();
    } catch (err) {
      toast.error(err?.message || "Failed to finalize");
    }
  };

  const handleDelete = async (id) => {
    if (!confirm("Are you sure you want to delete this closing stock?")) return;
    try {
      await apiRequest({
        url: `${API_ENDPOINTS.RESOURCE.MATERIAL_MANAGEMENT.STOCK.CLOSING_STOCK_DELETE}/${id}`,
        method: "DELETE",
      });
      toast.success("Closing stock deleted");
      fetchList();
    } catch (err) {
      toast.error(err?.message || "Failed to delete");
    }
  };

  if (loading) {
    return <div className="flex justify-center py-12"><EdoxMark size={32} /></div>;
  }

  if (records.length === 0) {
    return (
      <div className="text-center py-16 text-sm text-gray-400">
        <p>No closing stock records found.</p>
        <p className="mt-1 text-xs">Use "+ Create Closing Stock" to generate one.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="border border-[#9e9e9e] overflow-x-auto">
        <table ref={tableRef} className="w-full min-w-max border-collapse text-xs">
          <thead className="bg-[#7fc3d4] sticky top-0 z-10">
            <tr>
              {["#", "FY", "Closing Date", "Description", "Items", "Total Value (₹)", "Status", "Created", "Actions"].map((h) => (
                <th key={h} className="border border-[#5aafc2] px-2 py-1.5 text-left font-semibold whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {records.map((r, i) => (
              <tr key={r.id} className={`hover:bg-[#eef6fa] ${i % 2 === 0 ? "bg-[#f2f2f2]" : "bg-white"}`}>
                <td className="border border-[#e6e4e4] px-2 py-1.5 text-center text-gray-500">{i + 1}</td>
                <td className="border border-[#e6e4e4] px-2 py-1.5 font-medium">{r.fyCode}</td>
                <td className="border border-[#e6e4e4] px-2 py-1.5 whitespace-nowrap">{r.closingDate}</td>
                <td className="border border-[#e6e4e4] px-2 py-1.5 text-gray-600 max-w-[200px] truncate">{r.description || "-"}</td>
                <td className="border border-[#e6e4e4] px-2 py-1.5 text-center">{r.totalItems}</td>
                <td className="border border-[#e6e4e4] px-2 py-1.5 text-right font-semibold">{fmtNum(r.totalValue)}</td>
                <td className="border border-[#e6e4e4] px-2 py-1.5 text-center">
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                    r.status === "Finalized" ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"
                  }`}>{r.status}</span>
                </td>
                <td className="border border-[#e6e4e4] px-2 py-1.5 text-gray-500 whitespace-nowrap">{r.createdAt}</td>
                <td className="border border-[#e6e4e4] px-2 py-1.5">
                  <div className="flex items-center gap-1.5">
                    <button onClick={() => setViewId(r.id)} title="View"
                      className="p-1 rounded hover:bg-blue-50 text-blue-600"><Eye size={14} /></button>
                    {r.status === "Draft" && (
                      <>
                        <button onClick={() => handleFinalize(r.id)} title="Finalize"
                          className="p-1 rounded hover:bg-green-50 text-green-600"><CheckCircle size={14} /></button>
                        <button onClick={() => handleDelete(r.id)} title="Delete"
                          className="p-1 rounded hover:bg-red-50 text-red-600"><Trash2 size={14} /></button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {viewId && (
        <ClosingStockDetailModal
          closingStockId={viewId}
          onClose={() => setViewId(null)}
        />
      )}
    </div>
  );
}
