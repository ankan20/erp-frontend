"use client";

import PlanDocShell from "@/components/project-management/planning/PlanDocShell";
import L1Form from "@/components/project-management/planning/L1Form";
import { PLAN } from "@/lib/planning";

export default function Page() {
  return (
    <PlanDocShell pageCode="l1_schedule" api={PLAN.L1} label="L1 Schedule">
      {(p) => <L1Form key={p.key} mode={p.mode} canEdit={p.canEdit} onChanged={p.onChanged} />}
    </PlanDocShell>
  );
}
