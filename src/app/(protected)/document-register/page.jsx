"use client";

import { useRouter }      from "next/navigation";
import HeaderWrapper      from "@/components/layout/HeaderWrapper";
import PageHeader         from "@/components/layout/PageHeader";
import { getPageActions } from "@/components/common/PageActionButtons";
import RegisterList       from "@/components/document-register/RegisterList";

// Access comes from each page's own list in Edox Drive (not role permissions)
export default function Page() {
  const actions = getPageActions({ router: useRouter() });
  return (
    <HeaderWrapper header={<PageHeader actions={actions} />}>
      <RegisterList />
    </HeaderWrapper>
  );
}
