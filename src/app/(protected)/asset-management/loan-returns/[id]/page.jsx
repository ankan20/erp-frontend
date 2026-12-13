"use client";

import { useParams } from "next/navigation";
import PlanDocShell from "@/components/project-management/planning/PlanDocShell";
import LoanReturnForm from "@/components/assetmanagement/loans/LoanReturnForm";
import { AM } from "@/lib/assetMgmt";

export default function Page() {
  const { id } = useParams();
  return (
    <PlanDocShell id={id} pageCode="am_loan_return" api={AM.LOAN_RETURN} label="Loan Return">
      {(p) => <LoanReturnForm key={`${id}-${p.key}`} id={id} mode={p.mode} canEdit={p.canEdit} onChanged={p.onChanged} />}
    </PlanDocShell>
  );
}
