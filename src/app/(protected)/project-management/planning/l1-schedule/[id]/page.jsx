"use client";

import { useParams } from "next/navigation";
import PlanDocShell from "@/components/project-management/planning/PlanDocShell";
import L1Form from "@/components/project-management/planning/L1Form";
import { PLAN } from "@/lib/planning";

export default function Page() {
  const { id } = useParams();
  return (
    <PlanDocShell id={id} pageCode="l1_schedule" api={PLAN.L1} label="L1 Schedule">
      {(p) => <L1Form key={`${id}-${p.key}`} id={id} mode={p.mode} canEdit={p.canEdit} onChanged={p.onChanged} />}
    </PlanDocShell>
  );
}
