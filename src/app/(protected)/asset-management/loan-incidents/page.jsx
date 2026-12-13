"use client";

import PlanList from "@/components/project-management/planning/PlanList";
import { AM, AM_PATHS, qty } from "@/lib/assetMgmt";

const WHAT = { DAMAGED: "Damaged", WRITE_OFF: "Lost — write off", REPLACE: "Lost — replace" };

export default function Page() {
  return (
    <PlanList
      pageCode="am_loan_incident"
      bulkModule="asset_loan_incident"
      listUrl={AM.LOAN_INCIDENT.LIST}
      basePath={AM_PATHS.INCIDENTS}
      newLabel="+ Report Damage / Loss"
      searchKeys={["incidentNo", "loanNo", "asset", "what", "remarks", "workflowStatus"]}
      toRow={(x) => ({
        incidentNo: x.incidentNo,
        incidentDate: x.incidentDate,
        loanNo: x.loanNo,
        parties: `${x.borrowerProjectCode} ← ${x.lenderProjectCode}`,
        asset: `${x.assetCode} · ${x.unitTag || x.batchNo || ""}`,
        what: x.kind === "DAMAGED" ? WHAT.DAMAGED : WHAT[x.resolution],
        qty: qty(x.qty),
        remarks: x.remarks || "",
        workflowStatus: x.workflowStatus,
      })}
      columns={[
        { header: "Incident No", accessor: "incidentNo", width: "110px" },
        { header: "Date", accessor: "incidentDate", width: "105px" },
        { header: "Loan", accessor: "loanNo", width: "100px" },
        { header: "Borrower ← Lender", accessor: "parties", width: "150px" },
        { header: "Asset", accessor: "asset", width: "190px" },
        { header: "What", accessor: "what", width: "140px" },
        { header: "Qty", accessor: "qty", width: "60px", align: "right" },
        { header: "Remarks", accessor: "remarks" },
        { header: "Status", accessor: "workflowStatus", width: "120px" },
      ]}
    />
  );
}
