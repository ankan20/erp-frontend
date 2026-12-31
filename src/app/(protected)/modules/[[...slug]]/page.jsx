"use client";

// One page for all modules and groups of the side menu, see lib/moduleHub.js for the addresses.

import { usePathname, useRouter } from "next/navigation";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import ModuleHub from "@/components/modules/ModuleHub";
import { usePageActions } from "@/components/common/PageActionButtons";

export default function ModulesPage() {
  const pathname = usePathname();
  const router = useRouter();
  const actions = usePageActions({ router });
  return (
    <HeaderWrapper header={<PageHeader actions={actions} />}>
      <ModuleHub path={pathname} />
    </HeaderWrapper>
  );
}
