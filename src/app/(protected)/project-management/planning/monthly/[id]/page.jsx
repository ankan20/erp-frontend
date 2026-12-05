"use client";

import { useParams } from "next/navigation";
import PlanDocShell from "@/components/project-management/planning/PlanDocShell";
import MonthlyForm from "@/components/project-management/planning/MonthlyForm";
import { PLAN } from "@/lib/planning";

export default function Page() {
  const { id } = useParams();
  return (
    <PlanDocShell id={id} pageCode="monthly_planning" api={PLAN.MONTHLY} label="Monthly Plan">
      {(p) => <MonthlyForm key={`${id}-${p.key}`} id={id} mode={p.mode} canEdit={p.canEdit} onChanged={p.onChanged} />}
    </PlanDocShell>
  );
}
