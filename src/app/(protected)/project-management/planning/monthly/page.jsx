"use client";

import PlanList from "@/components/project-management/planning/PlanList";
import { PLAN, PLAN_PATHS } from "@/lib/planning";

export default function Page() {
  return (
    <PlanList
      pageCode="monthly_planning"
      bulkModule="monthly_plan"
      listUrl={PLAN.MONTHLY.LIST}
      basePath={PLAN_PATHS.MONTHLY}
      newLabel="+ New Monthly Plan"
      searchKeys={["monthlyNo", "month", "workflowStatus"]}
      toRow={(x) => ({
        monthlyNo: x.revisionNo ? `${x.monthlyNo} (R${x.revisionNo})` : x.monthlyNo,
        month: x.monthLabel,
        items: String(x.itemCount),
        live: x.isCurrent ? "Live" : x.status === "Superseded" ? "Superseded" : "",
        createdBy: x.createdBy || "",
        workflowStatus: x.workflowStatus,
      })}
      columns={[
        { header: "Plan No", accessor: "monthlyNo", width: "140px" },
        { header: "Month", accessor: "month", width: "120px" },
        { header: "Activities", accessor: "items", width: "100px", align: "right" },
        { header: "Live", accessor: "live", width: "100px" },
        { header: "Created By", accessor: "createdBy" },
        { header: "Status", accessor: "workflowStatus", width: "120px" },
      ]}
    />
  );
}
