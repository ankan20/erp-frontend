"use client";

import { useRouter } from "next/navigation";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import { getPageActions } from "@/components/common/PageActionButtons";
import TaskDashboardView from "@/components/mis/TaskDashboardView";

export default function TaskDashboardPage() {
  const router = useRouter();
  const actions = getPageActions({ router });
  return (
    <HeaderWrapper>
      <PageHeader actions={actions} />
      <div className="p-4">
        <TaskDashboardView />
      </div>
    </HeaderWrapper>
  );
}
