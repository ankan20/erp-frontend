"use client";

// Detail-page shell for an approval-path plan (L1 Schedule, Monthly Plan):
// header actions, "your approval is needed" banner, approve/reback/reject
// modal and the approval history sheet. The form is the render-prop child.

import { useState } from "react";
import { useRouter } from "next/navigation";

import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import ApprovalActionModal from "@/components/common/ApprovalActionModal";
import HistoryTimelineSheet from "@/components/common/HistoryTimelineSheet";
import { getPageActions } from "@/components/common/PageActionButtons";
import { getPageAccess } from "@/helper/getPageAccess";
import { useMyApprovalStatus } from "@/hooks/useMyApprovalStatus";

export default function PlanDocShell({ id, pageCode, api, label, children }) {
  const router = useRouter();
  const access = getPageAccess({ pageCode, pageType: id ? "EDIT" : "ADD" });
  const [openApproval, setOpenApproval] = useState(false);
  const [openTimeline, setOpenTimeline] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const { isPendingForMe, myLevel, refresh, dismiss } = useMyApprovalStatus(
    api.MY_APPROVAL_STATUS,
    id,
    !!id && access.canApprove,
  );

  if (!access.allowed) return <PageNotAvailable />;

  const actions = getPageActions({
    router,
    onTimeLine: id ? () => setOpenTimeline(true) : undefined,
    onApprove: id && access.canApprove ? () => setOpenApproval(true) : undefined,
    isPendingApproval: isPendingForMe,
  });

  return (
    <HeaderWrapper
      header={<PageHeader actions={actions} />}
      pendingApproval={isPendingForMe ? `Your approval is required at Level ${myLevel} for this ${label}.` : null}
      onDismissApproval={isPendingForMe ? dismiss : undefined}
    >
      {children({
        key: refreshKey,
        mode: access.mode,
        canEdit: access.mode === "create" || access.mode === "edit",
        onChanged: () => { refresh(); },
      })}

      {id && (
        <>
          <ApprovalActionModal
            open={openApproval}
            onClose={() => setOpenApproval(false)}
            payload={{ id }}
            pendingInfo={{ isPendingForMe, myLevel }}
            actions={[
              { type: "approve", api: api.APPROVE },
              { type: "reback", api: api.REBACK },
              { type: "reject", api: api.REJECT },
            ]}
            onSuccess={() => { setOpenApproval(false); refresh(); setRefreshKey((k) => k + 1); }}
          />
          <HistoryTimelineSheet
            open={openTimeline}
            onClose={() => setOpenTimeline(false)}
            title={`${label} Approve History`}
            api={api.HISTORY}
            entityId={id}
          />
        </>
      )}
    </HeaderWrapper>
  );
}
