"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileSearch, Search } from "lucide-react";
import { EdoxMark } from "@/components/common/EdoxLoader";

import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { getPageAccess } from "@/helper/getPageAccess";
import { usePageActions } from "@/components/common/PageActionButtons";
import { API_ENDPOINTS } from "@/config/api.config";
import { formatAmount } from "@/helper/numberFormatter";

import AccountingFilterBar from "@/components/finance/report/accounting/AccountingFilterBar";
import AccountingTable from "@/components/finance/report/accounting/AccountingTable";
import useAccountingFetch from "@/components/finance/report/accounting/useAccountingFetch";
import { exportPDF, exportExcel } from "@/components/finance/report/accounting/exportAccounting";
import ReconciliationModal from "@/components/finance/report/accounting/ReconciliationModal";
import ReportSearchBar from "@/components/finance/report/accounting/ReportSearchBar";
import { pdfReport } from "@/lib/printPreview";

const COLUMNS = [
  { key: "customerCode", label: "Party Code" },
  { key: "customerName", label: "Party Name", className: "min-w-[200px]" },
  { key: "note", label: "Note" },
  { key: "balance", label: "Outstanding", type: "amount", align: "right" },
  { key: "recon", label: "", className: "w-[40px] text-center" },
];

export default function OutstandingReceivablesPage() {
  const access = getPageAccess({ pageCode: "accounting_outstanding_receivables", pageType: "LIST" });
  const router = useRouter();
  const {
    projectCode, setProjectCode, fromDate, setFromDate, toDate, setToDate,
    data, loading, fetched, projectList, handleFetch, handleReset,
  } = useAccountingFetch(API_ENDPOINTS.FINANCE.ACCOUNTING.OUTSTANDING_RECEIVABLES);

  const period = fromDate && toDate ? `${fromDate} to ${toDate}` : "";
  // Reconcile: every posting behind a customer's outstanding balance
  const [reconcile, setReconcile] = useState(null);
  // Find a party (code or name) — highlights, scrolls, flashes
  const [searchTerm, setSearchTerm] = useState("");
  const tableWrapRef = useRef(null);

  const onPDF = useCallback(() => {
    if (!data?.rows) return;
    const bodyRows = data.rows.map((c) => [
      c.ledgerCode || "", c.ledgerName || "", c.note || "", formatAmount(c.outstanding || 0),
    ]);
    bodyRows.push(["", "GRAND TOTAL", "", formatAmount(data.total || 0)]);
    exportPDF({
      title: "Outstanding Receivables",
      period, project: projectCode || "All",
      filename: "outstanding_receivables",
      head: [["Party Code", "Party Name", "Note", "Outstanding"]],
      body: bodyRows,
      columnStyles: { 3: { halign: "right" } },
      amountColumns: [3],
    });
  }, [data, period, projectCode]);

  const onExcel = useCallback(() => {
    if (!data?.rows) return;
    const excelRows = data.rows.map((c) => [
      c.ledgerCode || "", c.ledgerName || "", c.note || "", c.outstanding || 0,
    ]);
    excelRows.push(["", "GRAND TOTAL", "", data.total || 0]);
    exportExcel({
      title: "Outstanding Receivables",
      period, project: projectCode || "All",
      filename: "outstanding_receivables",
      sheetName: "Receivables",
      headers: ["Party Code", "Party Name", "Note", "Outstanding"],
      rows: excelRows,
      colWidths: [15, 35, 30, 18],
    });
  }, [data, period, projectCode]);

  const { rows, footerRow } = useMemo(() => {
    if (!data?.rows) return { rows: [], footerRow: null };
    const rows = data.rows.map((c, i) => {
      const open = () => setReconcile({ accountId: c.vendorId, accountName: `${c.ledgerCode || ""} - ${c.ledgerName || ""}` });
      return {
        _key: i,
        customerCode: c.ledgerCode || "",
        customerName: c.ledgerName || "",
        note: c.note || "",
        balance: c.outstanding,
        _onClick: open,
        _title: "Click to reconcile — every posting behind this balance",
        recon: (
          <button type="button" title="Reconcile" className="text-[#64748b] hover:text-[#1c3a5e]"
                  onClick={(e) => { e.stopPropagation(); open(); }}>
            <FileSearch size={13} />
          </button>
        ),
      };
    });
    const footerRow = data.total != null ? {
      customerCode: "", customerName: "GRAND TOTAL", balance: data.total,
    } : null;
    return { rows, footerRow };
  }, [data]);

  const actions = usePageActions({
    router,
    onDownload: data?.rows ? pdfReport({ title: "Outstanding Receivables", pdf: onPDF, excel: onExcel }) : undefined,
  });


  if (!access.allowed) return <PageNotAvailable />;
  return (
    <HeaderWrapper header={<PageHeader actions={actions} />}>
      <div className="p-3 space-y-3">
        <AccountingFilterBar
          projectList={projectList}
          projectCode={projectCode}
          setProjectCode={setProjectCode}
          fromDate={fromDate}
          setFromDate={setFromDate}
          toDate={toDate}
          setToDate={setToDate}
          loading={loading}
          fetched={fetched}
          onFetch={handleFetch}
          onReset={handleReset}
          onPDF={onPDF}
          onExcel={onExcel}
        />

        {loading ? (
          <div className="flex justify-center items-center h-[300px]">
            <EdoxMark size={32} />
          </div>
        ) : !fetched ? (
          <div className="flex flex-col items-center justify-center h-[280px] text-gray-400 text-[13px] gap-1">
            <Search size={22} className="opacity-40" />
            Press Fetch to view Outstanding Receivables
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-3 flex-wrap">
            {data?.total != null && (
              <div className="flex gap-3 text-[12px]">
                <span className="px-3 py-1 bg-[#e8f4e8] rounded border border-[#b0d4b0] font-semibold">
                  Total Receivable: {formatAmount(Math.abs(data.total))}
                </span>
              </div>
            )}
              <ReportSearchBar containerRef={tableWrapRef} term={searchTerm} onTermChange={setSearchTerm}
                               placeholder="Find code or name…"
                               what="party" example="customer code, Techno" />
            </div>
            <div ref={tableWrapRef}>
              <AccountingTable columns={COLUMNS} rows={rows} searchTerm={searchTerm} searchKeys={["customerCode", "customerName"]} footerRow={footerRow} emptyMessage="No outstanding receivables" />
            </div>
          </>
        )}
      </div>

      {/* Outstanding is a balance as of the To date, so the drill-down is
          cumulative (no From date) — its net equals the outstanding shown. */}
      <ReconciliationModal
        open={!!reconcile}
        onClose={() => setReconcile(null)}
        accountType="Vendor"
        accountId={reconcile?.accountId}
        accountName={reconcile?.accountName}
        fromDate=""
        toDate={toDate}
        projectCode={projectCode}
      />
    </HeaderWrapper>
  );
}
