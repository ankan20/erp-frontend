"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { toast } from "sonner";

import BulkWorkflowTable from "@/components/common/BulkWorkflowTable";
import SearchSection from "@/components/common/SearchSection";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { formatPickDate } from "@/lib/copyRecord";

const columns = [
  { header: "Sl. No",        accessor: "sl" },
  { header: "DLR No",        accessor: "dlrNo" },
  { header: "DLR Date",      accessor: "dlrDateDisplay" },
  { header: "Supplier Name", accessor: "supplierDisplay" },
  { header: "Report By",     accessor: "reportBy" },
  { header: "Status",        accessor: "status" },
];

export default function DLRListPage({ canAdd = false, canApprove = false }) {
  const router = useRouter();
  const [data,     setData]     = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading,  setLoading]  = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res  = await apiRequest({ url: API_ENDPOINTS.RESOURCE.MANPOWER.DLR.LIST, method: "GET" });
        const list = Array.isArray(res?.data) ? res.data : [];
        const formatted = list.map((w, i) => ({
          createdTs: w.createdTs,
          ...w,
          sl:             i + 1,
          dlrDateDisplay: formatPickDate(w.dlrDate) || "—",
          supplierDisplay: w.supplierName
            ? `${w.supplierName} (${w.supplierCode || ""})`
            : (w.vendorName || "—"),
          reportBy:   w.reportBy  || "—",
          status:     w.workflowStatus || "—",
        }));
        setData(formatted);
        setFiltered(formatted);
      } catch (err) {
        toast.error(err?.message || "Failed to load DLR list");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleSearch = ({ search, from, to }) => {
    let result = data;

    if (search) {
      const q = search.toLowerCase();
      result = result.filter((r) =>
        [r.dlrNo, r.supplierDisplay, r.reportBy, r.status]
          .some((v) => String(v || "").toLowerCase().includes(q))
      );
    }

    if (from || to) {
      result = result.filter((r) => {
        const d = r.dlrDate && r.dlrDate !== "—" ? r.dlrDate : null;
        if (!d) return false;
        if (from && d < from) return false;
        if (to   && d > to)   return false;
        return true;
      });
    }

    setFiltered(result);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-[300px]">
        <EdoxMark size={32} />
      </div>
    );
  }

  return (
    <div className="p-3">
      <SearchSection
        onSearch={handleSearch}
        showDateRange
        actions={[
          ...(canAdd
            ? [{ label: "+ Add DLR", onClick: () => router.push("/resource-management/services/manpower/dlr/new") }]
            : []),
          { label: "Report", onClick: () => router.push("/resource-management/services/manpower/dlr/report") },
        ]}
      />
      <BulkWorkflowTable
        module="dlr"
        canAct={canApprove}
        rowId="id"
        statusKey="status"
        columns={columns}
        data={filtered}
        onRowClick={(row) => router.push(`/resource-management/services/manpower/dlr/${row.id}`)}
      />
    </div>
  );
}
