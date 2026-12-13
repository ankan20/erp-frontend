"use client";

import PlanDocShell from "@/components/project-management/planning/PlanDocShell";
import LoanIncidentForm from "@/components/assetmanagement/loans/LoanIncidentForm";
import { AM } from "@/lib/assetMgmt";

export default function Page() {
  return (
    <PlanDocShell pageCode="am_loan_incident" api={AM.LOAN_INCIDENT} label="Loan Incident">
      {(p) => <LoanIncidentForm mode={p.mode} canEdit={p.canEdit} onChanged={p.onChanged} />}
    </PlanDocShell>
  );
}
