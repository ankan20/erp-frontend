"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { toast } from "sonner";

import SearchSection    from "@/components/common/SearchSection";
import BulkWorkflowTable from "@/components/common/BulkWorkflowTable";
import { useDeletePendingIds } from "@/hooks/useDeletePendingIds";
import PageHeader       from "@/components/layout/PageHeader";
import HeaderWrapper    from "@/components/layout/HeaderWrapper";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { getPageActions }  from "@/components/common/PageActionButtons";
import { getPageAccess }   from "@/helper/getPageAccess";
import { apiRequest }      from "@/lib/apiClient";
import { API_ENDPOINTS }   from "@/config/api.config";
import { getLocalStorage } from "@/lib/localStorage";
import { getfmtDisplaydate } from "@/helper/getfmtDisplayDate";

const fmtNum = (val) => {
  const n = Number(val);
  if (!n || isNaN(n)) return "0.00";
  return n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export default function Page() {
  const router = useRouter();
  const access = getPageAccess({ pageCode: "sale_certified_bill", pageType: "LIST" });

  const [data,         setData]         = useState([]);
  const [filteredData, setFilteredData] = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [projectCode,  setProjectCode]  = useState("");

  useEffect(() => {
    const info = getLocalStorage("projectInfo") || {};
    setProjectCode(info?.projectCode || "");
  }, []);

  useEffect(() => {
    if (!projectCode || !access.allowed) return;

    const fetchList = async () => {
      try {
        const res = await apiRequest({
          url:    `${API_ENDPOINTS.PROJECT.SALE_CERTIFIED_BILL.LIST}?projectCode=${projectCode}&mode=sale_certified_bill`,
          method: "GET",
        });

        const list = (res.data || []).map((r, i) => ({
          createdTs: r.createdTs,
          id:             r.id,
          sl:             i + 1,
          billingNo:      [r.billingNo, r.erpNo].filter(Boolean).join(" - ") || "",
          date:           getfmtDisplaydate(r.billingDate) || "",
          orderNo:        r.ogSaleOrderNo  || "",
          note:           r.note            || "",
          thisBillAmount: fmtNum(r.thisBillClaim),
          gstAmount:      fmtNum(r.gstAmount),
          totalBill:      fmtNum(Number(r.thisBillClaim || 0) + Number(r.gstAmount || 0)),
          cumulative:     r.cumulativeAmount == null ? "—" : fmtNum(r.cumulativeAmount),
          workflowStatus: r.workflowStatus  || "",
        }));

        setData(list);
        setFilteredData(list);
      } catch (err) {
        toast.error(err?.message || "Failed to fetch Certified Bill list");
      } finally {
        setLoading(false);
      }
    };

    fetchList();
  }, [projectCode, access.allowed]);

  const handleSearch = ({ search, from, to }) => {
    let filtered = [...data];

    if (search) {
      filtered = filtered.filter((item) =>
        Object.values(item).some((v) =>
          String(v).toLowerCase().includes(search.toLowerCase()),
        ),
      );
    }

    if (from || to) {
      filtered = filtered.filter((item) => {
        if (!item.date) return false;
        const d = new Date(item.date);
        d.setHours(0, 0, 0, 0);
        if (from) { const f = new Date(from); f.setHours(0,0,0,0); if (d < f) return false; }
        if (to)   { const t = new Date(to);   t.setHours(0,0,0,0); if (d > t) return false; }
        return true;
      });
    }

    setFilteredData(filtered);
  };

  const columns = [
    { header: "Sl. no",          accessor: "sl",             width: "65px"  },
    { header: "Bill No",         accessor: "billingNo",      width: "120px" },
    { header: "Bill Date",       accessor: "date",           width: "110px" },
    { header: "Order No",        accessor: "orderNo",        width: "120px" },
    { header: "Note",            accessor: "note"                           },
    { header: "Certified Amount",accessor: "thisBillAmount", width: "140px", align: "right" },
    { header: "GST Amount",      accessor: "gstAmount",      width: "120px", align: "right" },
    { header: "Total Bill",      accessor: "totalBill",      width: "120px", align: "right" },
    { header: "Cumulative (Basic)", accessor: "cumulative", width: "140px", align: "right" },
    { header: "Status",          accessor: "workflowStatus", width: "110px" },
  ];

  const actions = getPageActions({ router });

  const pendingDeleteIds = useDeletePendingIds("BILLING", access.allowed);

  if (!access.allowed) return <PageNotAvailable />;

  if (loading) {
    return (
      <div className="flex justify-center items-center h-[300px]">
        <EdoxMark size={32} />
      </div>
    );
  }

  return (
    <HeaderWrapper header={<PageHeader actions={actions} />}>
      <div className="p-3">
        <SearchSection
          onSearch={handleSearch}
          showDateRange
          actions={
            access.canAdd
              ? [
                  { label: "+ New Sale Bill",   onClick: () => router.push("/project-management/customer-billing/sale-bill-certified/new") },
                  { label: "Bulk Upload",       onClick: () => router.push("/project-management/customer-billing/sale-bill-certified/bulk-upload") },
                ]
              : []
          }
        />
        <BulkWorkflowTable module="project_billing" canAct={access.canApprove} rowId="id" statusKey="workflowStatus"
          columns={columns}
          data={filteredData}
          onRowClick={(row) => {
            if (access.canOpenDetails) router.push(`/project-management/customer-billing/sale-bill-certified/${row.id}`);
          }}
          pendingDeleteIds={pendingDeleteIds}
        />
      </div>
    </HeaderWrapper>
  );
}
