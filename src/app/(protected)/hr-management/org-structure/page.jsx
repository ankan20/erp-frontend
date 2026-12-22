"use client";

import { useRouter } from "next/navigation";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import { getPageActions } from "@/components/common/PageActionButtons";
import OrgStructure from "@/components/hr/org/OrgStructure";

export default function OrgStructurePage() {
  const router = useRouter();
  return (
    <HeaderWrapper header={<PageHeader actions={getPageActions({ router })} />}>
      <OrgStructure />
    </HeaderWrapper>
  );
}
