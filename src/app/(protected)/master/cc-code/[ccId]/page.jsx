"use client";

import { useParams, useRouter } from "next/navigation";
import CCForm from "@/components/master/cc-code/CCForm";
import { API_ENDPOINTS } from "@/config/api.config";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/apiClient";
import { getPageActions } from "@/components/common/PageActionButtons";
import PageHeader from "@/components/layout/PageHeader";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import { isMasterEditable } from "@/helper/getMasterAccess";

export default function Page() {
  const { ccId } = useParams();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const router = useRouter();
  const canEdit = isMasterEditable();

  const actions = getPageActions({
    router,
  });

  useEffect(() => {
    if (!ccId) return;
    if (ccId) {
      const fetchData = async () => {
        try {
          const res = await apiRequest({
            url: `${API_ENDPOINTS.MASTER.GET_CC_CODE_BY_ID}/${ccId}`,
          });

          const d = res.data[0];

          let respdata = {
            ccCode: d.ccCode,
            ccName: d.ccName,
            groupId: String(d.ccGroupId),
            categoryId: String(d.ccCategoryId),
            subGroupId: d.ccSubGroupId ? String(d.ccSubGroupId) : "",
            subGroupPath: (d.ccSubGroupLevels || []).map((l) => l.subGroupId),
            headUnder: d.headUnder ?? null,
            isNonLedger: d.isNonLedger !== undefined ? d.isNonLedger : null,
            isSystem: !!d.isSystem,
            gstAccountType: d.gstAccountType || "",
            adjustWith: d.adjustWith || "",
            journalAdjust: d.journalAdjust || "",
            plLinked: !!d.plLinked,
            plGroupId: d.plGroupId ? String(d.plGroupId) : "",
            plSubGroupPath: (d.plSubGroupLevels || []).map((l) => l.subGroupId),
          };
          setData(respdata);
        } catch (err) {
          toast.error(err?.message || "Failed to fetch");
        } finally {
          setLoading(false);
        }
      };

      fetchData();
    }
  }, [ccId]);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-[300px]">
        <EdoxMark size={32} />
      </div>
    );
  }

  return (
    <>
      <HeaderWrapper header={<PageHeader actions={actions} />}>
        <CCForm
          mode={canEdit ? "edit" : "view"}
          disabled={!canEdit}
          ccId={ccId}
          data={data}
        />
      </HeaderWrapper>
    </>
  );
}
