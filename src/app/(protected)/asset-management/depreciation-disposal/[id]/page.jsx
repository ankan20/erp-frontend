"use client";

import { useParams } from "next/navigation";
import PlanDocShell from "@/components/project-management/planning/PlanDocShell";
import DisposalForm from "@/components/assetmanagement/lifecycle/DisposalForm";
import { AM } from "@/lib/assetMgmt";

export default function Page() {
  const { id } = useParams();
  return (
    <PlanDocShell id={id} pageCode="am_depreciation_disposal" api={AM.DISPOSAL} label="Asset Disposal">
      {(p) => <DisposalForm key={`${id}-${p.key}`} id={id} mode={p.mode} canEdit={p.canEdit} onChanged={p.onChanged} />}
    </PlanDocShell>
  );
}
