"use client";

import DateField from "@/components/common/DateField";
import { useState, useEffect } from "react";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export default function CreateClosingStockModal({ projectCode, onClose, onCreated }) {
  const [fyList, setFyList] = useState([]);
  const [fyId, setFyId] = useState("");
  const [closingDate, setClosingDate] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [fyLoading, setFyLoading] = useState(true);

  // Fetch financial years
  useEffect(() => {
    (async () => {
      try {
        const res = await apiRequest({
          url: API_ENDPOINTS.FINANCE.ACCOUNTING.FINANCIAL_YEAR,
          method: "GET",
        });
        const list = res.data || [];
        setFyList(list);
        // Auto-select current FY
        const current = list.find((f) => f.isCurrent || f.is_current);
        if (current) {
          setFyId(String(current.id));
          // Default closing date to FY end date
          if (current.endDate || current.end_date) {
            setClosingDate(current.endDate || current.end_date);
          }
        }
      } catch (err) {
        toast.error(err?.message || "Failed to fetch financial years");
      } finally {
        setFyLoading(false);
      }
    })();
  }, []);

  // Auto-set closing date when FY changes
  useEffect(() => {
    if (!fyId) return;
    const fy = fyList.find((f) => String(f.id) === fyId);
    if (fy) {
      const endDate = fy.endDate || fy.end_date;
      if (endDate) setClosingDate(endDate);
    }
  }, [fyId, fyList]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!fyId || !closingDate) {
      toast.error("Financial Year and Closing Date are required");
      return;
    }
    setLoading(true);
    try {
      const res = await apiRequest({
        url: API_ENDPOINTS.RESOURCE.MATERIAL_MANAGEMENT.STOCK.CLOSING_STOCK_CREATE,
        method: "POST",
        data: {
          project_code: projectCode,
          financial_year_id: parseInt(fyId, 10),
          closing_date: closingDate,
          description,
        },
      });
      toast.success(`Closing stock created — ${res.data?.totalItems || 0} items, ₹${Number(res.data?.totalValue || 0).toLocaleString("en-IN")}`);
      onCreated?.();
      onClose();
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || "Failed to create closing stock";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
         onClick={onClose}>
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-md overflow-hidden"
           onClick={(e) => e.stopPropagation()}>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 bg-gradient-to-b from-[#f4f4f4] to-[#e3e3e3] border-b border-[#c4d1df]">
          <h2 className="text-sm font-semibold text-gray-800">Create Closing Stock</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700 transition text-lg">✕</button>
        </div>

        <form onSubmit={handleSubmit} className="px-5 py-4 space-y-4">
          {/* Info box */}
          <div className="bg-blue-50 border border-blue-200 rounded px-3 py-2 text-xs text-blue-700">
            This will snapshot the current stock position (from Stock Ledger) as of the closing date.
            Stock is valued batch by batch: what is left of each receipt, at its own rate.
          </div>

          {/* Financial Year */}
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Financial Year *</label>
            {fyLoading ? (
              <div className="flex items-center gap-2 text-xs text-gray-400">
                <Loader2 size={14} className="animate-spin" /> Loading...
              </div>
            ) : (
              <select value={fyId} onChange={(e) => setFyId(e.target.value)}
                className="w-full border border-[#8f8f8f] rounded-sm px-2 py-1.5 text-xs outline-none focus:border-[#4d8ea3]">
                <option value="">Select FY</option>
                {fyList.map((fy) => (
                  <option key={fy.id} value={fy.id}>
                    {fy.fyCode || fy.fy_code}
                    {(fy.isCurrent || fy.is_current) ? " (Current)" : ""}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Closing Date */}
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Closing Date *</label>
            <DateField value={closingDate} onChange={(e) => setClosingDate(e.target.value)}
              className="w-full border border-[#8f8f8f] rounded-sm px-2 py-1.5 text-xs outline-none focus:border-[#4d8ea3]" />
            <p className="text-[10px] text-gray-400 mt-0.5">Usually the FY end date (31 Mar). Stock values are computed as of this date.</p>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Description</label>
            <input type="text" value={description} onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Closing Stock FY 2026-27"
              className="w-full border border-[#8f8f8f] rounded-sm px-2 py-1.5 text-xs outline-none focus:border-[#4d8ea3]" />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-200">
            <button type="button" onClick={onClose}
              className="px-3 py-1.5 text-xs border border-gray-300 rounded-sm hover:bg-gray-50 transition">
              Cancel
            </button>
            <button type="submit" disabled={loading || !fyId || !closingDate}
              className="px-4 py-1.5 text-xs bg-[#4d8ea3] text-white rounded-sm hover:bg-[#3d7e93] disabled:opacity-50 transition flex items-center gap-1.5">
              {loading && <Loader2 size={12} className="animate-spin" />}
              Create Closing Stock
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
