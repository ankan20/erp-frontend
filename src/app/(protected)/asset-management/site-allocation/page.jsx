import { redirect } from "next/navigation";

// Site allocation is a long-term Custody slip now (ASSET_MANAGEMENT_PLAN.md §11 P3 Q1).
export default function Page() {
  redirect("/asset-management/daily-issue-return");
}
