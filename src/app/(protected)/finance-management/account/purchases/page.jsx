"use client";

import { useEffect, useState } from "react";
import { useRouter }           from "next/navigation";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { toast }               from "sonner";

import SearchSection    from "@/components/common/SearchSection";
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
import InvoiceReport from "@/components/finance/account/invoice/report/InvoiceReport";
import useReportTab from "@/components/finance/account/invoice/report/useReportTab";
import { useColumnResize } from "@/hooks/useColumnResize";

const fmtNum = (val) => {
  const n = Number(val);
  if (!n || isNaN(n)) return "0.00";
  return n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

export default function Page() {
  const { tableRef } = useColumnResize();
  const router = useRouter();
  const access = getPageAccess({ pageCode: "purchases", pageType: "LIST" });
  const { onReport, tabs } = useReportTab("purchase");

  const [data,         setData]         = useState([]);
  const [filteredData, setFilteredData] = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [projectCode,  setProjectCode]  = useState("");

  useEffect(() => {
    const info = getLocalStorage("projectInfo") || {};
    setProjectCode(info?.projectCode || "");
  }, []);

  useEffect(() => {
    if (!projectCode || !access.allowed || onReport) return;

    const fetchList = async () => {
      try {
        const billRes = await apiRequest({ url: `${API_ENDPOINTS.FINANCE.PURCHASE_BILL.LIST}?projectCode=${projectCode}`, method: "GET" });

        const merged = (billRes.data || []).map((r, i) => ({
          createdTs: r.createdTs,
          sl:            i + 1,
          _id:           r.id,
          _type:         "bill",
          voucherNo:     r.purchaseBillNo || "",
          date:          getfmtDisplaydate(r.processingDate) || "",
          partyName:     r.vendorName || "",
          type:          "Bill",
          amount:        fmtNum(r.totalInvoiceAmount),
          paid:          r.paidAmount != null ? fmtNum(r.paidAmount) : "-",
          balance:       r.balance    != null ? fmtNum(r.balance)    : "-",
          workflowStatus: r.workflowStatus || "",
          _raw:          r,
        }));

        setData(merged);
        setFilteredData(merged);
      } catch (err) {
        toast.error(err?.message || "Failed to fetch Purchases list");
      } finally {
        setLoading(false);
      }
    };

    fetchList();
  }, [projectCode, access.allowed, onReport]);

  const handleSearch = ({ search, from, to }) => {
    let filtered = [...data];
    if (search) {
      filtered = filtered.filter((item) =>
        Object.values(item).some((v) => String(v).toLowerCase().includes(search.toLowerCase())),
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

  // Summary totals
  const bookedRows  = filteredData.filter((r) => r.workflowStatus === "Approved" || r.workflowStatus === "Booked");
  const bookedAmt   = bookedRows.reduce((s, r)  => s + Number(r._raw?.totalInvoiceAmount || 0), 0);
  const paidAmt     = filteredData.reduce((s, r) => s + Number(r._raw?.paidAmount || 0), 0);
  const liability   = filteredData.reduce((s, r) => s + Number(r._raw?.balance || 0), 0);   // notes, TDS and advances are off it too

  const columns = [
    { header: "Sl. no",     accessor: "sl",            width: "60px"  },
    { header: "Voucher No", accessor: "voucherNo",     width: "130px" },
    { header: "Date",       accessor: "date",          width: "110px" },
    { header: "Party Name", accessor: "partyName",     width: "180px" },
    { header: "Amount",     accessor: "amount",        width: "130px", align: "right" },
    { header: "Paid",       accessor: "paid",          width: "110px", align: "right" },
    { header: "Balance",    accessor: "balance",       width: "110px", align: "right" },
    { header: "Status",     accessor: "workflowStatus",width: "120px" },
  ];

  const actions = getPageActions({ router });

  const pendingDeleteIds = useDeletePendingIds("PURCHASE_BILL", access.allowed);

  if (!access.allowed) return <PageNotAvailable />;

  if (onReport) return <InvoiceReport kind="purchase" projectCode={projectCode} tabs={tabs} />;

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
        {tabs}
        <SearchSection
          onSearch={handleSearch}
          showDateRange
          actions={
            access.canAdd
              ? [{ label: "+ Bill Processing", onClick: () => router.push("/finance-management/account/purchases/bill/new") }]
              : []
          }
        />

        <BulkWorkflowTable module="purchase_bill" canAct={access.canApprove} rowId="_id" statusKey="workflowStatus"
          columns={columns}
          data={filteredData}
          onRowClick={(row) => {
            if (!access.canOpenDetails) return;
            router.push(`/finance-management/account/purchases/bill/${row._id}`);
          }}
        pendingDeleteIds={pendingDeleteIds}
        />

        {/* Summary totals */}
        <div className="pt-1 overflow-x-auto">
          <div className="inline-block rounded-md overflow-hidden border border-gray-300">
            <table ref={tableRef} className="text-[13px] border-separate border-spacing-0">
              <tbody>
                {[
                  ["Booked Amount", bookedAmt],
                  ["Paid Amount",   paidAmt],
                  ["Liability",     liability],
                ].map(([label, val]) => (
                  <tr key={label} className="border-t border-gray-300 first:border-t-0">
                    <td className="px-3 py-1.5 bg-[#e8eee4] font-semibold text-gray-800 border-r border-b border-gray-300 whitespace-nowrap min-w-[120px] sm:min-w-[160px]">{label}</td>
                    <td className="px-3 py-1.5 bg-[#dce8f0] font-semibold text-right border-b border-gray-300 whitespace-nowrap last:border-b-0">{fmtNum(val)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </HeaderWrapper>
  );
}
