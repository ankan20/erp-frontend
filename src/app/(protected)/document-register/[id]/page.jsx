"use client";

import { useParams, useRouter } from "next/navigation";
import HeaderWrapper            from "@/components/layout/HeaderWrapper";
import PageHeader               from "@/components/layout/PageHeader";
import { getPageActions }       from "@/components/common/PageActionButtons";
import RegisterPage             from "@/components/document-register/RegisterPage";

export default function Page() {
  const { id } = useParams();
  const actions = getPageActions({ router: useRouter() });
  return (
    <HeaderWrapper header={<PageHeader actions={actions} />}>
      <RegisterPage key={id} pageId={id} />
    </HeaderWrapper>
  );
}
