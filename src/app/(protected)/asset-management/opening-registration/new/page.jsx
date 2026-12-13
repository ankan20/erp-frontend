"use client";

import PlanDocShell from "@/components/project-management/planning/PlanDocShell";
import OpeningForm from "@/components/assetmanagement/opening/OpeningForm";
import { AM } from "@/lib/assetMgmt";

export default function Page() {
  return (
    <PlanDocShell pageCode="am_opening_registration" api={AM.OPENING} label="Opening Registration">
      {(p) => <OpeningForm mode={p.mode} canEdit={p.canEdit} onChanged={p.onChanged} />}
    </PlanDocShell>
  );
}
