"use client";

import { useState }    from "react";
import { useParams, useRouter } from "next/navigation";

import HeaderWrapper    from "@/components/layout/HeaderWrapper";
import PageHeader       from "@/components/layout/PageHeader";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import ApprovalActionModal  from "@/components/common/ApprovalActionModal";
import HistoryTimelineSheet from "@/components/common/HistoryTimelineSheet";
import { getPageActions }   from "@/components/common/PageActionButtons";
import { getPageAccess }    from "@/helper/getPageAccess";
import { API_ENDPOINTS }    from "@/config/api.config";
import { useMyApprovalStatus } from "@/hooks/useMyApprovalStatus";
import UncertainAllocationForm from "@/components/project-management/customer-billing/uncertain-allocation/UncertainAllocationForm";
import HeldWorkPanel from "@/components/project-management/customer-billing/uncertain-allocation/HeldWorkPanel";
import { printPage } from "@/lib/printPreview";

export default function Page() {
  const router = useRouter();
  const { id } = useParams();

  const [openApproval, setOpenApproval] = useState(false);
  const [openTimeline, setOpenTimeline] = useState(false);
  const [uuid,         setUuid]         = useState(null);
  const [version,      setVersion]      = useState(0);      // grows when the statement is approved here

  const access = getPageAccess({ pageCode: "uncertified_statement", pageType: "EDIT" });
  const { isPendingForMe, myLevel, refresh, dismiss } = useMyApprovalStatus(
    `${API_ENDPOINTS.PROJECT.UNCERTAIN_ALLOCATION.MY_APPROVAL_STATUS}`,
    id,
    access.canApprove,
  );

  if (!access.allowed) return <PageNotAvailable />;

  const actions = getPageActions({
    router,
    onTimeLine:  () => setOpenTimeline(true),
    onApprove:   access.canApprove ? () => setOpenApproval(true) : undefined,
    onDownload:  uuid ? printPage(`/print/uncertified-statement/${uuid}`) : undefined,
    isPendingApproval: isPendingForMe,
  });

  return (
    <HeaderWrapper
      header={<PageHeader actions={actions} />}
      pendingApproval={
        isPendingForMe
          ? `Your approval is required at Level ${myLevel} for this Uncertified Statement.`
          : null
      }
      onDismissApproval={isPendingForMe ? dismiss : undefined}
    >
      <UncertainAllocationForm mode={access.mode} uaId={id} onAfterSubmit={() => { setVersion((v) => v + 1); refresh(); }} onUuid={setUuid} />

      {/* Approved statement: claim held work again → draft Claim Bill */}
      <HeldWorkPanel uaId={id} status={version} />

      <ApprovalActionModal
        open={openApproval}
        onClose={() => setOpenApproval(false)}
        payload={{ id }}
        pendingInfo={{ isPendingForMe, myLevel }}
        actions={[
          { type: "approve", api: `${API_ENDPOINTS.PROJECT.UNCERTAIN_ALLOCATION.APPROVE}` },
          { type: "reback",  api: `${API_ENDPOINTS.PROJECT.UNCERTAIN_ALLOCATION.REBACK}`  },
          { type: "reject",  api: `${API_ENDPOINTS.PROJECT.UNCERTAIN_ALLOCATION.REJECT}`  },
        ]}
        onSuccess={() => {
          setOpenApproval(false);
          setVersion((v) => v + 1);
          refresh();
          router.refresh();
        }}
      />

      <HistoryTimelineSheet
        open={openTimeline}
        onClose={() => setOpenTimeline(false)}
        title="Uncertified Statement Approve History"
        api={`${API_ENDPOINTS.PROJECT.UNCERTAIN_ALLOCATION.HISTORY}`}
        entityId={id}
      />
    </HeaderWrapper>
  );
}
