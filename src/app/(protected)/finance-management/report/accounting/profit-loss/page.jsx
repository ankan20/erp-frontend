"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {  Search } from "lucide-react";
import { EdoxMark } from "@/components/common/EdoxLoader";

import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { getPageAccess } from "@/helper/getPageAccess";
import { usePageActions } from "@/components/common/PageActionButtons";
import { API_ENDPOINTS } from "@/config/api.config";
import { formatAmount } from "@/helper/numberFormatter";

import AccountingFilterBar from "@/components/finance/report/accounting/AccountingFilterBar";
import useAccountingFetch from "@/components/finance/report/accounting/useAccountingFetch";
import ProfitLossCombinedTable from "@/components/finance/report/accounting/ProfitLossCombinedTable";
import ProfitLossBudgetTable, {
  BUDGET_COLS, buildBudgetRows, pctOf, variance, usedPct,
} from "@/components/finance/report/accounting/ProfitLossBudgetTable";
import AccountingTreeTable from "@/components/finance/report/accounting/AccountingTreeTable";
import ReconciliationModal from "@/components/finance/report/accounting/ReconciliationModal";
import { exportPDF, exportExcel } from "@/components/finance/report/accounting/exportAccounting";
import HideZeroToggle from "@/components/finance/report/accounting/HideZeroToggle";
import ReportSearchBar from "@/components/finance/report/accounting/ReportSearchBar";

import { pruneZeroGroups } from "@/components/finance/report/accounting/pruneZeroRows";
import { pdfReport } from "@/lib/printPreview";

export default function AccountingProfitLossPage() {
  const access = getPageAccess({ pageCode: "accounting_profit_loss", pageType: "LIST" });
  const router = useRouter();
  const {
    projectCode, setProjectCode, fromDate, setFromDate, toDate, setToDate,
    data: rawData, loading, fetched, projectList, handleFetch, handleReset, setExtraParams,
  } = useAccountingFetch(API_ENDPOINTS.FINANCE.ACCOUNTING.PROFIT_LOSS);

  const [reconcile, setReconcile] = useState(null);
  const [viewMode, setViewMode] = useState("combined"); // "combined" | "sideBySide" | "budget"
  const [hideZero, setHideZero] = useState(false);

  // The Budget / Work Done / Billed columns are only computed for the
  // Budget vs Actual view (extra queries). Switching to it after a normal
  // fetch loads them once; other views never ask for them.
  useEffect(() => {
    setExtraParams(viewMode === "budget" ? { analysis: 1 } : {});
  }, [viewMode, setExtraParams]);
  useEffect(() => {
    if (viewMode === "budget" && fetched && rawData && !rawData.analysis) handleFetch({ analysis: 1 });
  }, [viewMode, fetched, rawData, handleFetch]);
  // Find a CC in the report (code or name) — highlights, opens groups, flashes
  const [searchTerm, setSearchTerm] = useState("");
  const reportRef = useRef(null);
  const data = useMemo(
    () => (hideZero && rawData ? { ...rawData, income: pruneZeroGroups(rawData.income), expense: pruneZeroGroups(rawData.expense) } : rawData),
    [rawData, hideZero],
  );

  const onReconcile = useCallback((accountType, accountId, accountName) => {
    setReconcile({ accountType, accountId, accountName });
  }, []);

  const period = fromDate && toDate ? `${fromDate} to ${toDate}` : "";

  // Budget vs Actual export — same rows as the screen (buildBudgetRows)
  const budgetExport = useCallback((kind) => {
    const { rows, base } = buildBudgetRows(data?.income || [], data?.expense || []);
    const head = ["Code", "Particulars",
      ...BUDGET_COLS.flatMap((c) => [c.label, "%"]), "Variance", "% of Budget"];
    const body = rows.map((r) => {
      const indent = r.type === "section" ? "" : "  ".repeat((r.depth || 0) + 1);
      const amounts = BUDGET_COLS.flatMap((c) => {
        const v = r.vals[c.key] || 0;
        const p = pctOf(v, base[c.key]);
        return kind === "pdf"
          ? [v ? formatAmount(v) : "", p == null ? "" : `${p.toFixed(2)}%`]
          : [v || "", p == null ? "" : Number(p.toFixed(2))];
      });
      const va = variance(r.vals);
      const up = usedPct(r.vals);
      const tail = kind === "pdf"
        ? [va == null ? "" : formatAmount(va), up == null ? "" : `${up.toFixed(1)}%`]
        : [va == null ? "" : va, up == null ? "" : Number(up.toFixed(1))];
      return [r.type === "acc" ? r.code : "", `${indent}${r.label}`, ...amounts, ...tail];
    });
    const title = "Profit & Loss — Budget vs Actual";
    if (kind === "pdf") {
      const amountColumns = head.map((_, i) => i).filter((i) => i >= 2);
      exportPDF({
        title, period, project: projectCode || "All", filename: "profit_loss_budget_vs_actual",
        head: [head], body,
        columnStyles: Object.fromEntries(amountColumns.map((i) => [i, { halign: "right" }])),
        amountColumns,
      });
    } else {
      exportExcel({
        title, period, project: projectCode || "All", filename: "profit_loss_budget_vs_actual",
        sheetName: "Budget vs Actual", headers: head, rows: body,
        colWidths: [8, 42, ...BUDGET_COLS.flatMap(() => [16, 8]), 16, 11],
      });
    }
  }, [data, period, projectCode]);

  const onPDF = useCallback(() => {
    if (!data) return;
    if (viewMode === "budget") { budgetExport("pdf"); return; }
    const bodyRows = [];
    const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    let sectionIdx = 0;
    const flattenSection = (label, groups, total) => {
      const sLetter = LETTERS[sectionIdx++] || String(sectionIdx);
      bodyRows.push([`${sLetter}. ${label}`, "", "", ""]);
      let grpIdx = 0;
      (groups || []).forEach((grp) => {
        grpIdx++;
        const grpNum = `${sLetter}.${grpIdx}`;
        bodyRows.push([`  ${grpNum}  ${grp.groupName}`, "", "", formatAmount(grp.total || 0)]);
        let accIdx = 0;
        (grp.accounts || []).forEach((acc) => {
          accIdx++;
          bodyRows.push([`      ${grpNum}.${accIdx}  ${acc.ccCode} - ${acc.ccName}`, formatAmount(acc.debit || 0), formatAmount(acc.credit || 0), formatAmount(acc.net || 0)]);
        });
        let sgIdx = 0;
        (grp.subGroups || []).forEach((sg) => {
          sgIdx++;
          const sgNum = `${grpNum}.${accIdx + sgIdx}`;
          bodyRows.push([`    ${sgNum}  ${sg.subGroupName}`, "", "", formatAmount(sg.total || 0)]);
          let sgAccIdx = 0;
          (sg.accounts || []).forEach((acc) => {
            sgAccIdx++;
            bodyRows.push([`        ${sgNum}.${sgAccIdx}  ${acc.ccCode} - ${acc.ccName}`, formatAmount(acc.debit || 0), formatAmount(acc.credit || 0), formatAmount(acc.net || 0)]);
          });
        });
      });
      bodyRows.push([`  Total ${label}`, "", "", formatAmount(total)]);
    };
    flattenSection("Income / Revenue", data.income, data.totalIncome || 0);
    bodyRows.push(["", "", "", ""]);
    flattenSection("Expenses", data.expense, data.totalExpense || 0);
    const net = (data.totalIncome || 0) - (data.totalExpense || 0);
    bodyRows.push(["", "", "", ""]);
    bodyRows.push([net >= 0 ? "Net Profit" : "Net Loss", "", "", formatAmount(Math.abs(net))]);
    exportPDF({
      title: "Profit & Loss Statement",
      period, project: projectCode || "All",
      filename: "profit_loss",
      head: [["Particulars", "Debit", "Credit", "Amount"]],
      body: bodyRows,
      columnStyles: { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" } },
      amountColumns: [1, 2, 3],
    });
  }, [data, period, projectCode, viewMode, budgetExport]);

  const onExcel = useCallback(() => {
    if (!data) return;
    if (viewMode === "budget") { budgetExport("excel"); return; }
    const excelRows = [];
    const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    let sectionIdx = 0;
    const flattenSection = (label, groups, total) => {
      const sLetter = LETTERS[sectionIdx++] || String(sectionIdx);
      excelRows.push([`${sLetter}. ${label}`, "", "", ""]);
      let grpIdx = 0;
      (groups || []).forEach((grp) => {
        grpIdx++;
        const grpNum = `${sLetter}.${grpIdx}`;
        excelRows.push([`  ${grpNum}  ${grp.groupName}`, "", "", grp.total || 0]);
        let accIdx = 0;
        (grp.accounts || []).forEach((acc) => {
          accIdx++;
          excelRows.push([`    ${grpNum}.${accIdx}  ${acc.ccCode} - ${acc.ccName}`, acc.debit || 0, acc.credit || 0, acc.net || 0]);
        });
        let sgIdx = 0;
        (grp.subGroups || []).forEach((sg) => {
          sgIdx++;
          const sgNum = `${grpNum}.${accIdx + sgIdx}`;
          excelRows.push([`    ${sgNum}  ${sg.subGroupName}`, "", "", sg.total || 0]);
          let sgAccIdx = 0;
          (sg.accounts || []).forEach((acc) => {
            sgAccIdx++;
            excelRows.push([`      ${sgNum}.${sgAccIdx}  ${acc.ccCode} - ${acc.ccName}`, acc.debit || 0, acc.credit || 0, acc.net || 0]);
          });
        });
      });
      excelRows.push([`  Total ${label}`, "", "", total]);
    };
    flattenSection("Income / Revenue", data.income, data.totalIncome || 0);
    excelRows.push(["", "", "", ""]);
    flattenSection("Expenses", data.expense, data.totalExpense || 0);
    const net = (data.totalIncome || 0) - (data.totalExpense || 0);
    excelRows.push(["", "", "", ""]);
    excelRows.push([net >= 0 ? "Net Profit" : "Net Loss", "", "", Math.abs(net)]);
    exportExcel({
      title: "Profit & Loss Statement",
      period, project: projectCode || "All",
      filename: "profit_loss",
      sheetName: "P&L",
      headers: ["Particulars", "Debit", "Credit", "Amount"],
      rows: excelRows,
      colWidths: [45, 18, 18, 18],
    });
  }, [data, period, projectCode, viewMode, budgetExport]);

  const actions = usePageActions({
    router,
    onDownload: data ? pdfReport({ title: "Profit & Loss", pdf: onPDF, excel: onExcel }) : undefined,
  });

  const totalIncome = data?.totalIncome || 0;
  const totalExpense = data?.totalExpense || 0;
  const netResult = data?.netProfit || 0;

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
          <div className="flex flex-col items-center justify-center h-[280px] text-[#9ca3af] text-[12px] gap-1">
            <Search size={20} className="opacity-40" />
            Choose filters and press Fetch to view Profit &amp; Loss
          </div>
        ) : (
          <>
            {/* Net Result summary + view toggle */}
            <div className="flex items-start gap-3 flex-wrap">
              <div className={`flex-1 min-w-0 border px-4 py-3 ${
                netResult >= 0
                  ? "border-[#bbf7d0] bg-[#f0fdf4]"
                  : "border-[#fecaca] bg-[#fef2f2]"
              }`}>
                <div className="flex items-center gap-2 mb-1">
                  <span className={`inline-block w-2 h-2 rounded-full ${
                    netResult >= 0 ? "bg-[#16a34a]" : "bg-[#dc2626]"
                  }`} />
                  <span className="text-[12px] font-semibold text-[#1e293b]">
                    {netResult >= 0 ? "Net Profit" : "Net Loss"}: {formatAmount(Math.abs(netResult))}
                  </span>
                </div>
                <div className="text-[11px] text-[#64748b] leading-relaxed pl-4">
                  Total Income ({formatAmount(totalIncome)}) − Total Expenses ({formatAmount(totalExpense)})
                </div>
              </div>

              <ReportSearchBar containerRef={reportRef} term={searchTerm} onTermChange={setSearchTerm} refreshKey={`${viewMode}|${hideZero}`} />

              <HideZeroToggle checked={hideZero} onChange={setHideZero} />

              {/* View toggle */}
              <div className="flex items-center gap-0 border border-[#d1d5db] rounded overflow-hidden shrink-0 self-start mt-0.5">
                <button
                  onClick={() => setViewMode("combined")}
                  className={`px-3 py-1.5 text-[11px] font-medium transition-colors ${
                    viewMode === "combined"
                      ? "bg-[#1c3a5e] text-white"
                      : "bg-white text-[#374151] hover:bg-[#f3f4f6]"
                  }`}
                >
                  Combined
                </button>
                <button
                  onClick={() => setViewMode("sideBySide")}
                  className={`px-3 py-1.5 text-[11px] font-medium border-l border-[#d1d5db] transition-colors ${
                    viewMode === "sideBySide"
                      ? "bg-[#1c3a5e] text-white"
                      : "bg-white text-[#374151] hover:bg-[#f3f4f6]"
                  }`}
                >
                  Side by Side
                </button>
                <button
                  onClick={() => setViewMode("budget")}
                  className={`px-3 py-1.5 text-[11px] font-medium border-l border-[#d1d5db] transition-colors ${
                    viewMode === "budget"
                      ? "bg-[#1c3a5e] text-white"
                      : "bg-white text-[#374151] hover:bg-[#f3f4f6]"
                  }`}
                >
                  Budget vs Actual
                </button>
              </div>
            </div>

            <div ref={reportRef}>
            {viewMode === "budget" ? (
              <ProfitLossBudgetTable
                searchTerm={searchTerm}
                incomeGroups={data?.income || []}
                expenseGroups={data?.expense || []}
                analysis={data?.analysis}
                onReconcile={onReconcile}
              />
            ) : viewMode === "combined" ? (
              <ProfitLossCombinedTable
                searchTerm={searchTerm}
                incomeGroups={data?.income || []}
                expenseGroups={data?.expense || []}
                totalIncome={totalIncome}
                totalExpense={totalExpense}
                onReconcile={onReconcile}
                showPercent
              />
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <AccountingTreeTable
                  searchTerm={searchTerm}
                  groups={data?.expense || []}
                  title="Expenses"
                  headerBg="#7f1d1d"
                  grandTotal={totalExpense}
                  grandTotalLabel="Total Expenses"
                  onReconcile={onReconcile}
                  showPercent
                />
                <AccountingTreeTable
                  searchTerm={searchTerm}
                  groups={data?.income || []}
                  title="Income / Revenue"
                  headerBg="#14532d"
                  grandTotal={totalIncome}
                  grandTotalLabel="Total Income"
                  onReconcile={onReconcile}
                  showPercent
                />
              </div>
            )}
            </div>
          </>
        )}
      </div>

      <ReconciliationModal
        open={!!reconcile}
        onClose={() => setReconcile(null)}
        accountType={reconcile?.accountType}
        accountId={reconcile?.accountId}
        accountName={reconcile?.accountName}
        fromDate={fromDate}
        toDate={toDate}
        projectCode={projectCode}
      />
    </HeaderWrapper>
  );
}
