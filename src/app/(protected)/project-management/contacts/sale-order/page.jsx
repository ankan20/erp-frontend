"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { toast } from "sonner";

import SearchSection   from "@/components/common/SearchSection";
import BulkWorkflowTable from "@/components/common/BulkWorkflowTable";
import { useDeletePendingIds } from "@/hooks/useDeletePendingIds";
import PageHeader      from "@/components/layout/PageHeader";
import HeaderWrapper   from "@/components/layout/HeaderWrapper";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { getPageActions } from "@/components/common/PageActionButtons";
import { getPageAccess }  from "@/helper/getPageAccess";
import { apiRequest }     from "@/lib/apiClient";
import { API_ENDPOINTS }  from "@/config/api.config";
import { getLocalStorage } from "@/lib/localStorage";
import { getfmtDisplaydate } from "@/helper/getfmtDisplayDate";

const fmtNum = (val) => {
  const n = Number(val);
  if (!n || isNaN(n)) return "0.00";
  return n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export default function Page() {
  const router  = useRouter();
  const access  = getPageAccess({ pageCode: "sale_order", pageType: "LIST" });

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
          url:    `${API_ENDPOINTS.PROJECT.OG_SALE_ORDER.LIST}?projectCode=${projectCode}`,
          method: "GET",
        });

        const list = (res.data || []).map((r, i) => ({
          createdTs: r.createdTs,
          id:             r.id,
          sl:             i + 1,
          orderNo:        r.orderNo        || "",
          date:           getfmtDisplaydate(r.ogSaleOrderDate) || "",
          orderTitle:     r.orderTitle           || "",
          totalAmount:    fmtNum(r.totalAmount),
          gstAmount:      fmtNum(r.gstAmount),
          basicAmount:    fmtNum(r.basicAmount),
          billed:         fmtNum(r.billed),
          jobBalance:     fmtNum(r.jobBalance),
          workflowStatus: r.workflowStatus       || "",
          amendments:     [r.amendmentCount ? `${r.amendmentCount} approved` : "", r.openAmendment || ""]
                            .filter(Boolean).join(" · "),
        }));

        setData(list);
        setFilteredData(list);
      } catch (err) {
        toast.error(err?.message || "Failed to fetch Sale Order list");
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
    { header: "Sl. no",                  accessor: "sl",             width: "65px"  },
    { header: "Order No",                accessor: "orderNo",        width: "120px" },
    { header: "Date",                    accessor: "date",           width: "110px" },
    { header: "Order Short Description", accessor: "orderTitle"                     },
    { header: "Total Amount",            accessor: "totalAmount",    width: "130px", align: "right" },
    { header: "GST",                     accessor: "gstAmount",      width: "110px", align: "right" },
    { header: "Basic",                   accessor: "basicAmount",    width: "110px", align: "right" },
    { header: "Billed",                  accessor: "billed",         width: "110px", align: "right" },
    { header: "Job Balance",             accessor: "jobBalance",     width: "120px", align: "right" },
    { header: "Status",                  accessor: "workflowStatus", width: "120px" },
    { header: "Amendments",              accessor: "amendments",     width: "150px" },
  ];

  const actions = getPageActions({ router });

  const pendingDeleteIds = useDeletePendingIds("OG_SALE_ORDER", access.allowed);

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
                  { label: "+ New Sale Order", onClick: () => router.push("/project-management/contacts/sale-order/new") },
                  { label: "Bulk Upload",      onClick: () => router.push("/project-management/contacts/sale-order/bulk-upload") },
                ]
              : []
          }
        />
        <BulkWorkflowTable module="og_sale_order" canAct={access.canApprove} rowId="id" statusKey="workflowStatus"
          columns={columns}
          data={filteredData}
          onRowClick={(row) => {
            if (access.canOpenDetails) router.push(`/project-management/contacts/sale-order/${row.id}`);
          }}
        pendingDeleteIds={pendingDeleteIds}
        />
      </div>
    </HeaderWrapper>
  );
}
