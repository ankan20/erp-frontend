"use client";

// List page for an approval-path plan (L1 Schedule / Monthly Plan) with
// search, "+ New", row open and bulk approve/reback/reject.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { EdoxMark } from "@/components/common/EdoxLoader";
import SearchSection from "@/components/common/SearchSection";
import BulkWorkflowTable from "@/components/common/BulkWorkflowTable";
import PageHeader from "@/components/layout/PageHeader";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { getPageActions } from "@/components/common/PageActionButtons";
import { getPageAccess } from "@/helper/getPageAccess";
import { apiRequest } from "@/lib/apiClient";
import { useProjectCode } from "@/lib/planning";

export default function PlanList({ pageCode, bulkModule, listUrl, basePath, newLabel, columns, toRow, searchKeys }) {
  const router = useRouter();
  const access = getPageAccess({ pageCode, pageType: "LIST" });
  const projectCode = useProjectCode();
  const [data, setData] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!projectCode || !access.allowed) return;
    apiRequest({ url: `${listUrl}?projectCode=${projectCode}` })
      .then((r) => {
        const rows = (r.data || []).map((x, i) => ({ _id: x.id, sl: i + 1, createdTs: x.createdTs, ...toRow(x) }));
        setData(rows);
        setFiltered(rows);
      })
      .catch(() => toast.error("Failed to fetch the list"))
      .finally(() => setLoading(false));
  }, [projectCode]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSearch = ({ search }) => {
    if (!search) return setFiltered(data);
    const q = search.toLowerCase();
    setFiltered(data.filter((r) => searchKeys.some((k) => String(r[k] || "").toLowerCase().includes(q))));
  };

  if (!access.allowed) return <PageNotAvailable />;
  if (loading && projectCode) return <div className="flex h-[300px] items-center justify-center"><EdoxMark size={32} /></div>;

  return (
    <HeaderWrapper header={<PageHeader actions={getPageActions({ router })} />}>
      <div className="space-y-3 p-3">
        <SearchSection
          onSearch={onSearch}
          actions={access.canAdd ? [{ label: newLabel, onClick: () => router.push(`${basePath}/new`) }] : []}
        />
        <BulkWorkflowTable
          module={bulkModule} canAct={access.canApprove} rowId="_id" statusKey="workflowStatus"
          columns={[{ header: "Sl. no", accessor: "sl", width: "60px" }, ...columns]}
          data={filtered}
          onRowClick={(row) => router.push(`${basePath}/${row._id}`)}
        />
      </div>
    </HeaderWrapper>
  );
}
