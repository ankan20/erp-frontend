"use client";

import PlanList from "@/components/project-management/planning/PlanList";
import { AM, AM_PATHS, qty } from "@/lib/assetMgmt";

const TYPE = { SCRAP: "Scrap", SALE: "Sale", WRITE_OFF: "Write-off" };
const money = (v) => (v === null || v === undefined ? "" : Number(v).toLocaleString("en-IN", { maximumFractionDigits: 2 }));

export default function Page() {
  return (
    <PlanList
      pageCode="am_depreciation_disposal"
      bulkModule="asset_disposal"
      listUrl={AM.DISPOSAL.LIST}
      basePath={AM_PATHS.DISPOSAL}
      newLabel="+ New Disposal"
      searchKeys={["disposalNo", "type", "assets", "reason", "source", "workflowStatus"]}
      toRow={(x) => ({
        disposalNo: x.disposalNo,
        disposalDate: x.disposalDate,
        type: TYPE[x.disposalType] || x.disposalType,
        assets: x.assets,
        totalQty: qty(x.totalQty),
        bookValue: money(x.bookValue),
        reason: x.reason || "",
        source: x.sourceIncidentNo ? `Loan write-off ${x.sourceIncidentNo}` : "",
        workflowStatus: x.workflowStatus,
      })}
      columns={[
        { header: "Disposal No", accessor: "disposalNo", width: "110px" },
        { header: "Date", accessor: "disposalDate", width: "105px" },
        { header: "Type", accessor: "type", width: "90px" },
        { header: "Assets", accessor: "assets", width: "240px" },
        { header: "Qty", accessor: "totalQty", width: "60px", align: "right" },
        { header: "Book value", accessor: "bookValue", width: "110px", align: "right" },
        { header: "Reason", accessor: "reason" },
        { header: "From", accessor: "source", width: "150px" },
        { header: "Status", accessor: "workflowStatus", width: "120px" },
      ]}
    />
  );
}
