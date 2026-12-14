"use client";

import PlanDocShell from "@/components/project-management/planning/PlanDocShell";
import DisposalForm from "@/components/assetmanagement/lifecycle/DisposalForm";
import { AM } from "@/lib/assetMgmt";

export default function Page() {
  return (
    <PlanDocShell pageCode="am_depreciation_disposal" api={AM.DISPOSAL} label="Asset Disposal">
      {(p) => <DisposalForm mode={p.mode} canEdit={p.canEdit} onChanged={p.onChanged} />}
    </PlanDocShell>
  );
}
