"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { getLocalStorage } from "@/lib/localStorage";
import { toast } from "sonner";
import { EdoxMark } from "@/components/common/EdoxLoader";
import SearchSection from "@/components/common/SearchSection";
import PageHeader from "@/components/layout/PageHeader";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import { getPageActions } from "@/components/common/PageActionButtons";
import StockTable from "@/components/resource/stock/StockTable";
import StockItemDetailModal from "@/components/resource/stock/StockItemDetailModal";
import StockLedgerSummary from "@/components/resource/stock/StockLedgerSummary";
import ClosingStockList from "@/components/resource/stock/ClosingStockList";
import CreateClosingStockModal from "@/components/resource/stock/CreateClosingStockModal";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { getPageAccess } from "@/helper/getPageAccess";
import { FileDown, Info, Search, X } from "lucide-react";
import { downloadReceiptIssueExcel } from "@/components/resource/stock/stockExcel";

const PAGE_LIMIT = 10;
const ALL_GROUPS = 1000;   // CC groups per project are few — load them all

const TABS = [
  { key: "ledger",  label: "Stock Ledger" },
  { key: "closing", label: "Closing Stock" },
  { key: "receipt", label: "Material Receipt vs Issue" },
];

export default function StockReportPage() {
  const router = useRouter();
  const access = getPageAccess({ pageCode: "stock_report", pageType: "LIST" });

  const [projectCode, setProjectCode] = useState("");
  const [activeTab, setActiveTab] = useState("ledger");
  const [rawData, setRawData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [tableLoading, setTableLoading] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [showCreateClosing, setShowCreateClosing] = useState(false);
  const [closingListKey, setClosingListKey] = useState(0);
  const [showInfo, setShowInfo] = useState(false);

  const [receiptSearch, setReceiptSearch] = useState("");
  const [asOfDate, setAsOfDate] = useState("");      // blank = stock today

  useEffect(() => {
    const projectInfo = getLocalStorage("projectInfo") || {};
    setProjectCode(projectInfo?.projectCode || "");
  }, []);

  useEffect(() => {
    if (!projectCode || !access.allowed || activeTab !== "receipt") return;
    const fetchStock = async () => {
      if (rawData.length === 0) setLoading(true);
      else setTableLoading(true);
      try {
        // all CC groups at once, so search covers everything (paged in the table)
        const res = await apiRequest({
          url: `${API_ENDPOINTS.RESOURCE.MATERIAL_MANAGEMENT.STOCK.LIST}?project_code=${projectCode}&item_category=MAT_001&page=1&limit=${ALL_GROUPS}${asOfDate ? `&as_of_date=${asOfDate}` : ""}`,
          method: "GET",
        });
        setRawData(res.data?.data || []);
      } catch (err) {
        toast.error(err?.message || "Failed to fetch stock data");
      } finally {
        setLoading(false);
        setTableLoading(false);
      }
    };
    fetchStock();
  }, [projectCode, activeTab, asOfDate]); // eslint-disable-line react-hooks/exhaustive-deps

  // Live search: item code / name / unit or CC — only matching items stay,
  // group totals follow them (a CC match keeps the whole group)
  const receiptTerm = receiptSearch.trim();
  const filteredData = useMemo(() => {
    if (!receiptTerm) return rawData;
    const lower = receiptTerm.toLowerCase();
    const hit = (v) => v != null && String(v).toLowerCase().includes(lower);
    const out = [];
    for (const group of rawData) {
      if (hit(group.ccCode) || hit(group.ccName)) { out.push(group); continue; }
      const items = (group.items || []).filter((it) => hit(it.itemCode) || hit(it.itemName) || hit(it.unit));
      if (items.length) {
        out.push({ ...group, items, totalStockAmount: items.reduce((t, it) => t + Number(it.stockAmount || 0), 0) });
      }
    }
    return out;
  }, [rawData, receiptTerm]);
  const receiptMatches = useMemo(
    () => filteredData.reduce((n, g) => n + (g.items || []).length, 0),
    [filteredData]
  );

  const headerActions = getPageActions({ router });

  if (!access.allowed) return <PageNotAvailable />;

  if (loading && activeTab === "receipt") {
    return (
      <div className="flex justify-center items-center h-[300px]">
        <EdoxMark size={32} />
      </div>
    );
  }

  const closingActions = activeTab === "closing" ? [
    {
      label: "+ Create Closing Stock",
      onClick: () => setShowCreateClosing(true),
    },
  ] : [];

  return (
    <HeaderWrapper header={<PageHeader actions={headerActions} />}>
      <div className="px-3 py-3">
        {/* Tab Bar */}
        <div className="step-tabs flex-wrap mb-3" role="tablist">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              role="tab" aria-selected={activeTab === tab.key} className="step-tab"
            >
              {tab.label}
            </button>
          ))}
          <button
            onClick={() => setShowInfo((v) => !v)}
            className={`ml-auto flex items-center gap-1 px-2 py-1 text-xs rounded-t transition cursor-pointer ${
              showInfo ? "text-[#2c6e80] bg-[#eef6fa]" : "text-gray-400 hover:text-gray-600"
            }`}
            title="Module guide"
          >
            <Info size={13} /> Guide
          </button>
        </div>

        {/* Dismissible Info Panel */}
        {showInfo && (
          <div className="mb-3 border border-[#b0d4e3] bg-[#f4fafe] rounded-md px-4 py-3 text-xs text-gray-700 relative">
            <button onClick={() => setShowInfo(false)} className="absolute top-2 right-2 text-gray-400 hover:text-gray-600 cursor-pointer"><X size={14} /></button>
            <h3 className="font-semibold text-sm text-[#2c6e80] mb-2">Inventory Module Guide</h3>
            <div className="space-y-2">
              <div>
                <span className="font-semibold text-[#2c6e80]">1. Stock Ledger</span> — The financially accurate stock position, kept{" "}
                <span className="font-semibold">batch by batch</span>: every GRN receipt keeps its own rate, per storage location.
                An issue takes the batch chosen on the GIN, else the oldest first. Stock from before batches began is one lot at its average rate. The rate shown = Total Stock Value / Total Stock Quantity.
                This is exactly the <span className="font-semibold">Closing Stock</span> shown in the Balance Sheet (and deducted from material cost in the P&amp;L) for the same project and date.
                Fixed-asset items (tools, plant &amp; machinery, electrical) are not stock — they are fixed assets, see P&amp;M Inventory. <em>Similar to SAP MM — MB5B / MR21.</em>
              </div>
              <div>
                <span className="font-semibold text-[#2c6e80]">2. Closing Stock</span> — Period-end snapshot of stock values taken from the Stock Ledger.
                Used for financial year-end reporting. Create a snapshot, review, then finalize. Once finalized it cannot be changed.
              </div>
              <div>
                <span className="font-semibold text-[#2c6e80]">3. Material Receipt vs Issue</span> — Procurement view per item: GRN receipts at their Purchase Order rates
                (customer-supplied material at 0) and GIN issues at the value they actually took out of stock (the rate of the batches issued).
                The <span className="font-semibold">WAP Rate (Weighted Average Purchase Rate)</span> column is the average PO rate received
                (Total PO Amount / Total Received Qty). Stock Amount therefore equals the Stock Ledger value of the same item; the tab totals can still differ
                because this tab lists material-category receipts only, while the Stock Ledger covers every stock item except fixed assets.
                <em> Similar to SAP MM — MB52 / MMBE.</em>
              </div>
              <div className="border-t border-[#b0d4e3] pt-2 mt-2 text-gray-500">
                <span className="font-semibold">Key terms:</span>{" "}
                <span className="font-semibold">GRN</span> = Goods Received Note (material in) ·{" "}
                <span className="font-semibold">GIN</span> = Goods Issue Note (material out) ·{" "}
                
                <span className="font-semibold">WAP</span> = Weighted Average Purchase Rate ·{" "}
                <span className="font-semibold">CC</span> = Cost Centre
              </div>
            </div>
          </div>
        )}

        {/* Stock Ledger Tab — primary */}
        {activeTab === "ledger" && (
          <StockLedgerSummary projectCode={projectCode} />
        )}

        {/* Closing Stock Tab */}
        {activeTab === "closing" && (
          <>
            <SearchSection
              onSearch={() => {}}
              actions={closingActions}
            />
            <ClosingStockList key={closingListKey} projectCode={projectCode} />
          </>
        )}

        {/* Material Receipt vs Issue Tab (old Current Stock) */}
        {activeTab === "receipt" && (
          <>
            <div className="flex flex-wrap items-center gap-3 mb-2">
              <div className="flex items-center gap-1.5 border border-[#8f8f8f] rounded-sm px-2 py-0.5 bg-white focus-within:border-[#4d8ea3]">
                <Search size={12} className="text-gray-400" />
                <input
                  value={receiptSearch}
                  onChange={(e) => setReceiptSearch(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Escape") setReceiptSearch(""); }}
                  placeholder="Search item code, name, unit or CC..."
                  className="text-xs outline-none w-64"
                />
                {receiptSearch && (
                  <button onClick={() => setReceiptSearch("")} title="Clear (Esc)"
                    className="text-gray-400 hover:text-gray-600 cursor-pointer">
                    <X size={12} />
                  </button>
                )}
              </div>
              <label className="flex items-center gap-1.5 text-xs text-gray-600">
                As on
                <input type="date" value={asOfDate} onChange={(e) => setAsOfDate(e.target.value)}
                  title="Stock as on this date — leave blank for today"
                  className="border border-[#8f8f8f] rounded-sm px-2 py-0.5 text-xs outline-none bg-white" />
              </label>
              {receiptTerm && (
                <span className="text-[11px] text-gray-500">
                  {receiptMatches} item{receiptMatches === 1 ? "" : "s"} in {filteredData.length} group{filteredData.length === 1 ? "" : "s"}
                </span>
              )}
              <button
                onClick={() => downloadReceiptIssueExcel(filteredData, [`Project: ${projectCode}`, ...(asOfDate ? [`As on: ${asOfDate}`] : [])])}
                className="flex items-center gap-1 px-2 py-0.5 border border-[#4d8ea3] rounded-sm bg-white hover:bg-[#eef6fa] text-[#4d8ea3] transition text-xs cursor-pointer"
              >
                <FileDown size={13} /> Excel
              </button>
            </div>
            <p className="text-[11px] text-gray-400 mb-1">* Rate = WAP (Weighted Average Purchase) Rate — weighted average across all PO rates for the item</p>
            <StockTable
              data={filteredData}
              onItemClick={(item) => setSelectedItem(item)}
              tableLoading={tableLoading}
              highlight={receiptTerm}
              pageSize={PAGE_LIMIT}
            />
            {selectedItem && (
              <StockItemDetailModal
                item={selectedItem}
                projectCode={projectCode}
                onClose={() => setSelectedItem(null)}
              />
            )}
          </>
        )}

        {/* Create Closing Stock Modal */}
        {showCreateClosing && (
          <CreateClosingStockModal
            projectCode={projectCode}
            onClose={() => setShowCreateClosing(false)}
            onCreated={() => setClosingListKey((k) => k + 1)}
          />
        )}
      </div>
    </HeaderWrapper>
  );
}
