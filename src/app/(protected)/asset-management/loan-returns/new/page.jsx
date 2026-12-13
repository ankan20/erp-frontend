"use client";

import PlanDocShell from "@/components/project-management/planning/PlanDocShell";
import LoanReturnForm from "@/components/assetmanagement/loans/LoanReturnForm";
import { AM } from "@/lib/assetMgmt";

export default function Page() {
  return (
    <PlanDocShell pageCode="am_loan_return" api={AM.LOAN_RETURN} label="Loan Return">
      {(p) => <LoanReturnForm mode={p.mode} canEdit={p.canEdit} onChanged={p.onChanged} />}
    </PlanDocShell>
  );
}
