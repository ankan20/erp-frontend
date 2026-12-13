"use client";

import { useRouter } from "next/navigation";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import { getPageActions } from "@/components/common/PageActionButtons";
import ConnectTodo from "@/components/mis/ConnectTodo";

// Personal list for every user — no permission needed (own items only).
export default function ConnectTodoPage() {
  const router = useRouter();
  const actions = getPageActions({ router });

  return (
    <HeaderWrapper header={<PageHeader actions={actions} />}>
      <ConnectTodo />
    </HeaderWrapper>
  );
}
