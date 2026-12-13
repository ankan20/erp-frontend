"use client";

import PlanList from "@/components/project-management/planning/PlanList";
import { AM, AM_PATHS, qty } from "@/lib/assetMgmt";

export default function Page() {
  return (
    <PlanList
      pageCode="am_loan_return"
      bulkModule="asset_loan_return"
      listUrl={AM.LOAN_RETURN.LIST}
      basePath={AM_PATHS.RETURNS}
      newLabel="+ New Loan Return"
      searchKeys={["returnNo", "loanNo", "lender", "remarks", "workflowStatus", "createdBy"]}
      toRow={(x) => ({
        returnNo: x.returnNo,
        returnDate: x.returnDate,
        loanNo: x.loanNo,
        lender: `${x.borrowerProjectCode} → ${x.lenderProjectCode}`,
        remarks: x.remarks || (x.sourceGrnId ? "From GRN earmark" : ""),
        totalQty: qty(x.totalQty),
        receivedQty: x.receivedQty ? qty(x.receivedQty) : "",
        createdBy: x.createdBy || "",
        workflowStatus: x.workflowStatus,
      })}
      columns={[
        { header: "Return No", accessor: "returnNo", width: "110px" },
        { header: "Date", accessor: "returnDate", width: "105px" },
        { header: "Loan", accessor: "loanNo", width: "100px" },
        { header: "From → To", accessor: "lender", width: "150px" },
        { header: "Remarks", accessor: "remarks" },
        { header: "Qty", accessor: "totalQty", width: "70px", align: "right" },
        { header: "Received", accessor: "receivedQty", width: "80px", align: "right" },
        { header: "Created By", accessor: "createdBy", width: "130px" },
        { header: "Status", accessor: "workflowStatus", width: "120px" },
      ]}
    />
  );
}
