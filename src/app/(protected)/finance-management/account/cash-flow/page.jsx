"use client";

import { useRouter }         from "next/navigation";
import HeaderWrapper         from "@/components/layout/HeaderWrapper";
import PageHeader            from "@/components/layout/PageHeader";
import PageNotAvailable      from "@/components/common/PageNotAvailable";
import { getPageActions }    from "@/components/common/PageActionButtons";
import { getPageAccess }     from "@/helper/getPageAccess";
import { getCookie }         from "@/lib/cookies";
import { ROLE }              from "@/config/role.config";
import CashFlowPage          from "@/components/finance/account/cash-flow/CashFlowPage";

export default function Page() {
  const router = useRouter();
  const role = getCookie("role");
  const isAdmin = role === ROLE.ADMIN || role === ROLE.SUPER_ADMIN;
  const access = getPageAccess({ pageCode: "cash_flow", pageType: "LIST" });
  if (!access.allowed && !isAdmin) return <PageNotAvailable />;

  return (
    <HeaderWrapper header={<PageHeader actions={getPageActions({ router })} />}>
      <CashFlowPage isAdmin={isAdmin} />
    </HeaderWrapper>
  );
}
