"use client";

// Items-table frame in the Project Management look (OGSaleOrderForm):
// light-blue title bar, blue header row, zebra lines, light-blue Sl No column.
// The table inside stays the page's own <table> — business logic untouched —
// and gets: Excel-style keys (components/erp-grid), drag-to-resize columns
// (hooks/useColumnResize: drag a header edge), sticky header, scroll.
//
//   <ErpTableShell title="Items" extra={…}>
//     <table ref={tableRef} className={ERP_TABLE} style={{ minWidth: 1000 }}>
//       <thead className={ERP_THEAD}><tr className={ERP_HEAD_ROW}><th className={ERP_TH}>…
//       <tbody><tr className={erpRowClass(i)}><td className={ERP_TD_SL}>…</td><td className={ERP_TD}>…
//   </ErpTableShell>

import { forwardRef } from "react";
import { cn } from "@/lib/utils";

export const ERP_TABLE = "erp-skin w-full border-collapse text-sm";
export const ERP_THEAD = "sticky top-0 z-20";
export const ERP_HEAD_ROW = "bg-[#3b6ea5] text-white";
export const ERP_TH = "border border-[#2a5080] px-2 py-1.5 text-[13px] font-semibold text-left";
export const ERP_TH_C = "border border-[#2a5080] px-2 py-1.5 text-[13px] font-semibold text-center";
export const ERP_TH_R = "border border-[#2a5080] px-2 py-1.5 text-[13px] font-semibold text-right";
export const ERP_TD = "border border-[#ccc] p-0 align-middle text-[13px]";
export const ERP_TD_PAD = "border border-[#ccc] px-2 py-[2px] align-middle text-[13px]";
export const ERP_TD_SL = "border border-[#ccc] text-center bg-[#edf4fb] text-[13px] font-medium align-middle select-none cursor-default";
export const ERP_TD_RO = "border border-[#ccc] px-2 py-[2px] align-middle text-[13px] bg-[#edf8ed]"; // read-only value
export const ERP_FOOT_ROW = "bg-[#d6e4f5] font-semibold text-[#1c3a5e]";
export const ERP_TD_FOOT = "border border-[#b5b5b5] px-2 py-1 text-[13px]";
export const erpRowClass = (i) => cn(i % 2 === 0 ? "bg-white" : "bg-[#f5f8fc]", "transition-colors");

const ErpTableShell = forwardRef(function ErpTableShell(
  { title, extra, children, maxHeight = "lg:max-h-[calc(100vh-300px)]", className = "" },
  scrollRef,
) {
  return (
    <div className={cn("border border-[#b5b5b5] bg-white", className)}>
      {(title || extra) && (
        <div className="bg-[#d6e4f5] px-3 py-1.5 border-b border-[#b5b5b5] font-bold text-[15px] text-[#1c3a5e] flex flex-wrap items-center gap-2">
          {title}
          {extra && <div className="ml-auto font-normal text-[12px]">{extra}</div>}
        </div>
      )}
      <div ref={scrollRef} className={cn("overflow-auto max-h-[70vh]", maxHeight)}>
        {children}
      </div>
    </div>
  );
});

export default ErpTableShell;
