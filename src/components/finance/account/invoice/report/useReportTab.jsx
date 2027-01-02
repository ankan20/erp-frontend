"use client";

import { useRouter, useSearchParams } from "next/navigation";
import StepTabs from "@/components/common/StepTabs";
import { KINDS } from "./words";

/** The List | Report tabs on top of Sale and Purchases; the open tab is in the address (?tab=report). */
export default function useReportTab(kind) {
  const router = useRouter();
  const onReport = useSearchParams().get("tab") === "report";
  const { list, listTab } = KINDS[kind];
  const tabs = (
    <StepTabs label={listTab} value={onReport ? "report" : "list"} className="mb-3" tabs={[{ value: "list", label: listTab }, { value: "report", label: "Report" }]}
      onChange={(v) => router.replace(v === "report" ? `${list}?tab=report` : list, { scroll: false })} />
  );
  return { onReport, tabs };
}
