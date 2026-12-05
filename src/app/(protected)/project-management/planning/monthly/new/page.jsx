"use client";

import PlanDocShell from "@/components/project-management/planning/PlanDocShell";
import MonthlyForm from "@/components/project-management/planning/MonthlyForm";
import { PLAN } from "@/lib/planning";

export default function Page() {
  return (
    <PlanDocShell pageCode="monthly_planning" api={PLAN.MONTHLY} label="Monthly Plan">
      {(p) => <MonthlyForm key={p.key} mode={p.mode} canEdit={p.canEdit} onChanged={p.onChanged} />}
    </PlanDocShell>
  );
}
