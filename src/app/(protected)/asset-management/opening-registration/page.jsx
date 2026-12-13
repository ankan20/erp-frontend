"use client";

import PlanList from "@/components/project-management/planning/PlanList";
import { AM, AM_PATHS, qty } from "@/lib/assetMgmt";

export default function Page() {
  return (
    <PlanList
      pageCode="am_opening_registration"
      bulkModule="asset_opening"
      listUrl={AM.OPENING.LIST}
      basePath={AM_PATHS.OPENING}
      newLabel="+ New Opening Registration"
      searchKeys={["regNo", "remarks", "workflowStatus", "createdBy"]}
      toRow={(x) => ({
        regNo: x.regNo,
        regDate: x.regDate,
        remarks: x.remarks || "",
        lines: String(x.lineCount),
        totalQty: qty(x.totalQty),
        createdBy: x.createdBy || "",
        workflowStatus: x.workflowStatus,
      })}
      columns={[
        { header: "Reg No", accessor: "regNo", width: "130px" },
        { header: "Date", accessor: "regDate", width: "110px" },
        { header: "Remarks", accessor: "remarks" },
        { header: "Lines", accessor: "lines", width: "70px", align: "right" },
        { header: "Total Qty", accessor: "totalQty", width: "90px", align: "right" },
        { header: "Created By", accessor: "createdBy", width: "140px" },
        { header: "Status", accessor: "workflowStatus", width: "120px" },
      ]}
    />
  );
}
