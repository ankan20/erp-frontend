"use client";

import { useParams } from "next/navigation";
import PlanDocShell from "@/components/project-management/planning/PlanDocShell";
import OpeningForm from "@/components/assetmanagement/opening/OpeningForm";
import { AM } from "@/lib/assetMgmt";

export default function Page() {
  const { id } = useParams();
  return (
    <PlanDocShell id={id} pageCode="am_opening_registration" api={AM.OPENING} label="Opening Registration">
      {(p) => <OpeningForm key={`${id}-${p.key}`} id={id} mode={p.mode} canEdit={p.canEdit} onChanged={p.onChanged} />}
    </PlanDocShell>
  );
}
