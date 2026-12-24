"use client";

import { useState }             from "react";
import { useParams, useRouter } from "next/navigation";

import HeaderWrapper        from "@/components/layout/HeaderWrapper";
import PageHeader           from "@/components/layout/PageHeader";
import PageNotAvailable     from "@/components/common/PageNotAvailable";
import ApprovalActionModal  from "@/components/common/ApprovalActionModal";
import HistoryTimelineSheet from "@/components/common/HistoryTimelineSheet";
import { getPageActions }   from "@/components/common/PageActionButtons";
import { getPageAccess }    from "@/helper/getPageAccess";
import { API_ENDPOINTS }    from "@/config/api.config";
import { useMyApprovalStatus } from "@/hooks/useMyApprovalStatus";
import { useDeletePending } from "@/hooks/useDeletePending";
import JournalVoucherForm   from "@/components/finance/account/journal/JournalVoucherForm";
import { printPage } from "@/lib/printPreview";

const BASE = API_ENDPOINTS.FINANCE.JOURNAL_VOUCHERING.BASE;

export default function Page() {
  const router = useRouter();
  const { id } = useParams();
  const access = getPageAccess({ pageCode: "journal", pageType: "EDIT" });

  const [openApproval, setOpenApproval] = useState(false);
  const [openTimeline, setOpenTimeline] = useState(false);
  const [uuid,         setUuid]         = useState(null);
  const [refreshKey,   setRefreshKey]   = useState(0);

  const { isPendingForMe, myLevel, refresh, dismiss } = useMyApprovalStatus(
    API_ENDPOINTS.FINANCE.JOURNAL_VOUCHERING.MY_APPROVAL_STATUS,
    id,
    access.canApprove,
  );
  const { isPendingDeletion, pendingInfo, dismissDeletion } = useDeletePending("JOURNAL_VOUCHER", id, access.allowed);

  if (!access.allowed) return <PageNotAvailable />;

  const actions = getPageActions({
    router,
    onTimeLine:        () => setOpenTimeline(true),
    onApprove:         access.canApprove ? () => setOpenApproval(true) : undefined,
    onDownload:        uuid ? printPage(`/print/journal-voucher/${uuid}`) : undefined,
    isPendingApproval: isPendingForMe,
  });

  return (
    <HeaderWrapper
      header={<PageHeader actions={actions} />}
      pendingApproval={
        isPendingForMe
          ? `Your approval is required at Level ${myLevel} for this Bulk Docket.`
          : null
      }
      onDismissApproval={isPendingForMe ? dismiss : undefined}
      pendingDeletion={isPendingDeletion ? pendingInfo : null}
      onDismissDeletion={dismissDeletion}
    >
      <JournalVoucherForm
        key={refreshKey}
        mode={access.mode}
        voucherId={id}
        onUuid={setUuid}
        onAfterSubmit={refresh}
      />

      <ApprovalActionModal
        open={openApproval}
        onClose={() => setOpenApproval(false)}
        payload={{ id }}
        pendingInfo={{ isPendingForMe, myLevel }}
        actions={[
          { type: "approve", api: API_ENDPOINTS.FINANCE.JOURNAL_VOUCHERING.APPROVE },
          { type: "reback",  api: API_ENDPOINTS.FINANCE.JOURNAL_VOUCHERING.REBACK  },
          { type: "reject",  api: API_ENDPOINTS.FINANCE.JOURNAL_VOUCHERING.REJECT  },
        ]}
        onSuccess={() => { setOpenApproval(false); refresh(); setRefreshKey((k) => k + 1); }}
      />

      <HistoryTimelineSheet
        open={openTimeline}
        onClose={() => setOpenTimeline(false)}
        title="Bulk Docket History"
        api={API_ENDPOINTS.FINANCE.JOURNAL_VOUCHERING.HISTORY}
        entityId={id}
      />
    </HeaderWrapper>
  );
}
