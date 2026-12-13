"use client";

import { useParams } from "next/navigation";
import PlanDocShell from "@/components/project-management/planning/PlanDocShell";
import LoanIncidentForm from "@/components/assetmanagement/loans/LoanIncidentForm";
import { AM } from "@/lib/assetMgmt";

export default function Page() {
  const { id } = useParams();
  return (
    <PlanDocShell id={id} pageCode="am_loan_incident" api={AM.LOAN_INCIDENT} label="Loan Incident">
      {(p) => <LoanIncidentForm key={`${id}-${p.key}`} id={id} mode={p.mode} canEdit={p.canEdit} onChanged={p.onChanged} />}
    </PlanDocShell>
  );
}
