"use client";

import { useRouter }        from "next/navigation";
import HeaderWrapper        from "@/components/layout/HeaderWrapper";
import PageHeader           from "@/components/layout/PageHeader";
import PageNotAvailable     from "@/components/common/PageNotAvailable";
import { getPageActions }   from "@/components/common/PageActionButtons";
import { getPageAccess }    from "@/helper/getPageAccess";
import GrnBulkUpload        from "@/components/resource/grn/bulk/GrnBulkUpload";

export default function Page() {
  const router = useRouter();
  const access = getPageAccess({ pageCode: "goods_received_note", pageType: "ADD" });
  if (!access.allowed) return <PageNotAvailable />;

  return (
    <HeaderWrapper header={<PageHeader actions={getPageActions({ router })} />}>
      <GrnBulkUpload />
    </HeaderWrapper>
  );
}
