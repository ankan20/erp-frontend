"use client";

import PlanList from "@/components/project-management/planning/PlanList";
import { PLAN, PLAN_PATHS } from "@/lib/planning";

export default function Page() {
  return (
    <PlanList
      pageCode="l1_schedule"
      bulkModule="l1_schedule"
      listUrl={PLAN.L1.LIST}
      basePath={PLAN_PATHS.L1}
      newLabel="+ New L1 Schedule"
      searchKeys={["l1No", "title", "saleOrderNo", "workflowStatus"]}
      toRow={(x) => ({
        l1No: x.revisionNo ? `${x.l1No} (R${x.revisionNo})` : x.l1No,
        saleOrderNo: x.saleOrderNo || "",
        title: x.title || x.saleOrderTitle || "",
        window: x.startDate ? `${x.startDate} → ${x.finishDate || ""}` : "",
        activities: String(x.activityCount),
        live: x.isCurrent ? "Live" : x.status === "Superseded" ? "Superseded" : "",
        workflowStatus: x.workflowStatus,
      })}
      columns={[
        { header: "L1 No", accessor: "l1No", width: "140px" },
        { header: "Sale Order", accessor: "saleOrderNo", width: "130px" },
        { header: "Title", accessor: "title" },
        { header: "Planned Window", accessor: "window", width: "200px" },
        { header: "Activities", accessor: "activities", width: "90px", align: "right" },
        { header: "Live", accessor: "live", width: "100px" },
        { header: "Status", accessor: "workflowStatus", width: "120px" },
      ]}
    />
  );
}
