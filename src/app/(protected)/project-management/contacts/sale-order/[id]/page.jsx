"use client";

import { useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import HeaderWrapper    from "@/components/layout/HeaderWrapper";
import PageHeader       from "@/components/layout/PageHeader";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import ApprovalActionModal   from "@/components/common/ApprovalActionModal";
import HistoryTimelineSheet  from "@/components/common/HistoryTimelineSheet";
import { getPageActions }    from "@/components/common/PageActionButtons";
import { getPageAccess }     from "@/helper/getPageAccess";
import { API_ENDPOINTS }     from "@/config/api.config";
import { useMyApprovalStatus } from "@/hooks/useMyApprovalStatus";
import { useDeletePending } from "@/hooks/useDeletePending";
import OGSaleOrderForm from "@/components/project-management/contacts/sale-order/OGSaleOrderForm";
import SaleOrderAmendments from "@/components/project-management/contacts/sale-order/SaleOrderAmendments";
import { printPage } from "@/lib/printPreview";

export default function Page() {
  const router    = useRouter();
  const { id }    = useParams();

  const [openApproval, setOpenApproval] = useState(false);
  const [openTimeline, setOpenTimeline] = useState(false);
  const [uuid,         setUuid]         = useState(null);
  const [formKey,      setFormKey]      = useState(0);   // reload the order after an amendment is approved

  const rowAction = useRef(null);                        // set by SaleOrderAmendments: opens the Amend form from a table row

  const access = getPageAccess({ pageCode: "sale_order", pageType: "EDIT" });
  const { isPendingForMe, myLevel, refresh, dismiss } = useMyApprovalStatus(
    `${API_ENDPOINTS.PROJECT.OG_SALE_ORDER.MY_APPROVAL_STATUS}`,
    id,
    access.canApprove,
  );


  const { isPendingDeletion, pendingInfo, dismissDeletion } = useDeletePending("OG_SALE_ORDER", id, access.allowed);
  if (!access.allowed) return <PageNotAvailable />;

  const actions = getPageActions({
    router,
    onTimeLine:  () => setOpenTimeline(true),
    onApprove:   access.canApprove ? () => setOpenApproval(true) : undefined,
    onDownload:  uuid ? printPage(`/print/og-sale-order/${uuid}`) : undefined,
    isPendingApproval: isPendingForMe,
  });

  return (
    <HeaderWrapper
      header={<PageHeader actions={actions} />}
      pendingApproval={
        isPendingForMe
          ? `Your approval is required at Level ${myLevel} for this Sale Order.`
          : null
      }
      onDismissApproval={isPendingForMe ? dismiss : undefined}
      pendingDeletion={isPendingDeletion ? pendingInfo : null}
      onDismissDeletion={dismissDeletion}
    >
      <OGSaleOrderForm
        mode={access.mode} saleOrderId={id} onAfterSubmit={refresh} onUuid={setUuid}
        reloadKey={formKey}
        onAmendRow={access.mode === "edit" ? (row, action) => rowAction.current?.(row, action) : undefined}
        itemsHeaderExtra={<SaleOrderAmendments saleOrderId={id} onOrderChanged={() => setFormKey((k) => k + 1)} rowActionRef={rowAction} />}
      />

      <ApprovalActionModal
        open={openApproval}
        onClose={() => setOpenApproval(false)}
        payload={{ id }}
        pendingInfo={{ isPendingForMe, myLevel }}
        actions={[
          { type: "approve", api: `${API_ENDPOINTS.PROJECT.OG_SALE_ORDER.APPROVE}` },
          { type: "reback",  api: `${API_ENDPOINTS.PROJECT.OG_SALE_ORDER.REBACK}`   },
          { type: "reject",  api: `${API_ENDPOINTS.PROJECT.OG_SALE_ORDER.REJECT}`   },
        ]}
        onSuccess={() => {
          setOpenApproval(false);
          refresh();
          router.refresh();
        }}
      />

      <HistoryTimelineSheet
        open={openTimeline}
        onClose={() => setOpenTimeline(false)}
        title="Sale Order Approve History"
        api={`${API_ENDPOINTS.PROJECT.OG_SALE_ORDER.HISTORY}`}
        entityId={id}
      />
    </HeaderWrapper>
  );
}
