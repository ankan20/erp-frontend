"use client";

import { useRouter }         from "next/navigation";
import HeaderWrapper         from "@/components/layout/HeaderWrapper";
import PageHeader            from "@/components/layout/PageHeader";
import PageNotAvailable      from "@/components/common/PageNotAvailable";
import { getPageActions }    from "@/components/common/PageActionButtons";
import { getPageAccess }     from "@/helper/getPageAccess";
import BankPayoutsPage       from "@/components/finance/account/bank-payout/BankPayoutsPage";

export default function Page() {
  const router = useRouter();
  const access = getPageAccess({ pageCode: "bank_payout", pageType: "LIST" });
  if (!access.allowed) return <PageNotAvailable />;

  return (
    <HeaderWrapper header={<PageHeader actions={getPageActions({ router })} />}>
      <BankPayoutsPage canEdit={!!access.canAdd} />
    </HeaderWrapper>
  );
}
