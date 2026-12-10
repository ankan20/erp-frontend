"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { toast } from "sonner";

import SearchSection from "@/components/common/SearchSection";
import BulkWorkflowTable from "@/components/common/BulkWorkflowTable";
import { useDeletePendingIds } from "@/hooks/useDeletePendingIds";
import PageHeader from "@/components/layout/PageHeader";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { getPageActions } from "@/components/common/PageActionButtons";
import { getPageAccess } from "@/helper/getPageAccess";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { getLocalStorage } from "@/lib/localStorage";
import { getFormatCategoryName } from "@/helper/getFormatCategoryName";

export default function Page() {
  const router = useRouter();
  const access = getPageAccess({ pageCode: "goods_issue_note", pageType: "LIST" });

  const [data,         setData]         = useState([]);
  const [filteredData, setFilteredData] = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [projectCode,  setProjectCode]  = useState("");

  useEffect(() => {
    const projectInfo = getLocalStorage("projectInfo") || {};
    setProjectCode(projectInfo?.projectCode || "");
  }, []);

  useEffect(() => {
    if (!projectCode || !access.allowed) return;

    const fetchList = async () => {
      try {
        const res = await apiRequest({
          url: `${API_ENDPOINTS.RESOURCE.MATERIAL_MANAGEMENT.GIN.GET_ALL_GIN}?projectCode=${projectCode}`,
          method: "GET",
        });

        const list = res.data || [];

        const formatted = list.map((r, index) => ({
          createdTs: r.createdTs,
          id:             r.id,
          sl:             index + 1,
          ginNo:          r.ginNo          || "",
          ginDate:        r.ginDate        || "",
          orderNo:        r.orderNo        || "",
          partyName:      r.partyName      || "",
          issueCategory:  getFormatCategoryName( r.issueCategory ) || "",
          costHead:      getFormatCategoryName(  r.costHead    )   || "",
          costFactor:     r.costFactor     || "",
          workflowStatus: r.workflowStatus || "",
        }));

        setData(formatted);
        setFilteredData(formatted);
      } catch (err) {
        toast.error(err?.message || "Failed to fetch GIN list");
      } finally {
        setLoading(false);
      }
    };

    fetchList();
  }, [projectCode]);

  const handleSearch = ({ search, from, to }) => {
    let filtered = [...data];

    if (search) {
      filtered = filtered.filter((item) =>
        Object.values(item).some((val) =>
          String(val).toLowerCase().includes(search.toLowerCase()),
        ),
      );
    }

    if (from || to) {
      filtered = filtered.filter((item) => {
        if (!item.ginDate) return false;
        const d = new Date(item.ginDate);
        d.setHours(0, 0, 0, 0);
        if (from) {
          const f = new Date(from);
          f.setHours(0, 0, 0, 0);
          if (d < f) return false;
        }
        if (to) {
          const t = new Date(to);
          t.setHours(0, 0, 0, 0);
          if (d > t) return false;
        }
        return true;
      });
    }

    setFilteredData(filtered);
  };

  const columns = [
    { header: "Sl. No",         accessor: "sl"             },
    { header: "GIN No",         accessor: "ginNo"          },
    { header: "Date",           accessor: "ginDate"        },
    { header: "Order No",       accessor: "orderNo"        },
    { header: "Party Name",     accessor: "partyName"      },
    { header: "Issue Category", accessor: "issueCategory"  },
    { header: "Cost Head",      accessor: "costHead"       },
    { header: "Cost Factor",    accessor: "costFactor"     },
    { header: "Status",         accessor: "workflowStatus" },
  ];

  const actions = getPageActions({ router });

  const pendingDeleteIds = useDeletePendingIds("GIN", access.allowed);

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
          showDateRange={true}
          actions={
            access.canAdd
              ? [
                  {
                    label: "+ New GIN",
                    onClick: () =>
                      router.push("/resource-management/material/gin/new"),
                  },
                ]
              : []
          }
        />

        <BulkWorkflowTable module="gin" canAct={access.canApprove} rowId="id" statusKey="workflowStatus"
          columns={columns}
          data={filteredData}
          onRowClick={(row) => {
            if (access.canOpenDetails) {
              router.push(`/resource-management/material/gin/${row.id}`);
            }
          }}
        pendingDeleteIds={pendingDeleteIds}
        />
      </div>
    </HeaderWrapper>
  );
}
