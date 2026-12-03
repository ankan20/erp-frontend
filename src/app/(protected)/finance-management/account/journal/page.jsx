"use client";

import { useEffect, useState } from "react";
import { useRouter }           from "next/navigation";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { toast }               from "sonner";

import SearchSection from "@/components/common/SearchSection";
import BulkWorkflowTable from "@/components/common/BulkWorkflowTable";
import { useDeletePendingIds } from "@/hooks/useDeletePendingIds";
import PageHeader       from "@/components/layout/PageHeader";
import HeaderWrapper    from "@/components/layout/HeaderWrapper";
import PageNotAvailable from "@/components/common/PageNotAvailable";
import { getPageActions }    from "@/components/common/PageActionButtons";
import { getPageAccess }     from "@/helper/getPageAccess";
import { apiRequest }        from "@/lib/apiClient";
import { API_ENDPOINTS }     from "@/config/api.config";
import { getLocalStorage }   from "@/lib/localStorage";
import { getfmtDisplaydate } from "@/helper/getfmtDisplayDate";
import { formatAmount }      from "@/helper/numberFormatter";
import { Repeat }            from "lucide-react";
import RecurringRunsModal    from "@/components/finance/account/journal/RecurringRunsModal";

const RECURRING_FILTERS = [
  { value: "",          label: "All Vouchers" },
  { value: "all",       label: "Recurring (all)" },
  { value: "template",  label: "Recurring – Source" },
  { value: "generated", label: "Recurring – Auto-created" },
];

const matchesRecurring = (row, f) => {
  const r = row._raw || {};
  if (f === "all")       return r.isRecurring || !!r.recurringSourceId;
  if (f === "template")  return !!r.isRecurring;
  if (f === "generated") return !!r.recurringSourceId;
  return true;
};

function applyFilters(rows, { search, from, to }, rec) {
  let filtered = rows.filter((r) => matchesRecurring(r, rec));
  if (search) {
    const q = search.toLowerCase();
    filtered = filtered.filter((item) =>
      ["voucherNo", "workflowStatus", "crName", "mode"].some(
        (k) => String(item[k]).toLowerCase().includes(q),
      ),
    );
  }
  if (from || to) {
    filtered = filtered.filter((item) => {
      if (!item.date) return false;
      const d = new Date(item.date);
      d.setHours(0, 0, 0, 0);
      if (from) { const f = new Date(from); f.setHours(0, 0, 0, 0); if (d < f) return false; }
      if (to)   { const t = new Date(to);   t.setHours(0, 0, 0, 0); if (d > t) return false; }
      return true;
    });
  }
  return filtered;
}

export default function Page() {
  const router = useRouter();
  const access = getPageAccess({ pageCode: "journal", pageType: "LIST" });

  const [data,         setData]         = useState([]);
  const [filteredData, setFilteredData] = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [lastSearch,   setLastSearch]   = useState({ search: "", from: "", to: "" });
  const [recFilter,    setRecFilter]    = useState("");
  const [runsFor,      setRunsFor]      = useState(null);   // entry id whose recurring popup is open
  const [reloadKey,    setReloadKey]    = useState(0);

  const projectCode = getLocalStorage("projectInfo")?.projectCode || "";

  useEffect(() => {
    if (!projectCode || !access.allowed) return;

    apiRequest({
      url:    `${API_ENDPOINTS.FINANCE.JOURNAL_ENTRY.LIST}?projectCode=${projectCode}`,
      method: "GET",
    })
      .then((res) => {
        const modeLabel = { new_voucher: "New Voucher", bulk_docket: "Bulk Docket", adjustment: "Adjustment" };
        const rows = (res.data?.list || []).map((r, i) => ({
          createdTs: r.createdTs,
          sl:             i + 1,
          _id:            r.id,
          voucherNo:      r.voucherNo      || "",
          date:           getfmtDisplaydate(r.entryDate) || "",
          mode:           modeLabel[r.entryMode] || r.entryMode || "New Voucher",
          crName:         r.crName || "-",
          amount:         formatAmount(r.totalCredit  || 0),
          workflowStatus: r.workflowStatus || "",
          recurring:      r.isRecurring ? `Monthly (${r.recurringDay})` : r.recurringSourceId ? "Auto" : "",
          _raw:           r,
        }));
        setData(rows);
        setFilteredData(applyFilters(rows, lastSearch, recFilter));
      })
      .catch(() => toast.error("Failed to fetch Journal Entry list"))
      .finally(() => setLoading(false));
  }, [projectCode, access.allowed, reloadKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSearch = (q) => {
    setLastSearch(q);
    setFilteredData(applyFilters(data, q, recFilter));
  };

  const handleRecFilter = (f) => {
    setRecFilter(f);
    setFilteredData(applyFilters(data, lastSearch, f));
  };


  const columns = [
    { header: "Sl. no",     accessor: "sl",             width: "60px"  },
    { header: "Voucher No", accessor: "voucherNo",      width: "130px" },
    { header: "Date",       accessor: "date",           width: "110px" },
    { header: "Mode",       accessor: "mode",           width: "120px" },
    { header: "Name",       accessor: "crName",         width: "200px" },
    { header: "Amount",     accessor: "amount",         width: "120px", align: "right" },
    { header: "Status",     accessor: "workflowStatus", width: "120px" },
    {
      header: "Recurring", accessor: "recurring", width: "120px", align: "center",
      render: (row) => (row._raw?.isRecurring || row._raw?.recurringSourceId) ? (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); setRunsFor(row._id); }}
          title={row._raw?.isRecurring ? "Recurring source — see vouchers created from it" : "Auto-created — see all vouchers of this recurring rule"}
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11.5px] transition ${
            row._raw?.isRecurring
              ? "border-[#25507a] text-[#25507a] hover:bg-[#25507a] hover:text-white"
              : "border-amber-400 text-amber-700 hover:bg-amber-50"
          }`}
        >
          <Repeat size={12} /> {row.recurring}
        </button>
      ) : "-",
    },
  ];

  const actions = getPageActions({ router });

  const pendingDeleteIds = useDeletePendingIds("JOURNAL_ENTRY", access.allowed);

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
      <div className="p-3 space-y-3">

        <SearchSection
          onSearch={handleSearch}
          showDateRange
          actions={[
            { label: "Bulk Docket", onClick: () => router.push("/finance-management/account/journal/vouchering") },
            ...(access.canAdd ? [{ label: "Bulk Upload", onClick: () => router.push("/finance-management/account/journal/bulk-upload") }] : []),
            ...(access.canAdd ? [{ label: "+ Journal Voucher", onClick: () => router.push("/finance-management/account/journal/new") }] : []),
          ]}
        />

        <div className="flex items-center gap-2 text-[12.5px]">
          <Repeat size={14} className="text-gray-500" />
          <span className="text-gray-600 font-semibold">Recurring:</span>
          <select
            value={recFilter}
            onChange={(e) => handleRecFilter(e.target.value)}
            className="h-[28px] border border-gray-300 rounded px-2 bg-white text-[12.5px]"
          >
            {RECURRING_FILTERS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
          </select>
        </div>

        <BulkWorkflowTable module="journal_entry" canAct={access.canApprove} rowId="_id" statusKey="workflowStatus"
          columns={columns}
          data={filteredData}
          onRowClick={(row) => {
            if (!access.canOpenDetails) return;
            router.push(`/finance-management/account/journal/${row._id}`);
          }}
        pendingDeleteIds={pendingDeleteIds}
        summaryRow={{ amount: { align: "right" } }}
        />

        <RecurringRunsModal
          entryId={runsFor}
          open={!!runsFor}
          onClose={() => setRunsFor(null)}
          canEdit={access.canAdd || access.canEdit}
          onChanged={() => setReloadKey((k) => k + 1)}
        />

      </div>
    </HeaderWrapper>
  );
}
