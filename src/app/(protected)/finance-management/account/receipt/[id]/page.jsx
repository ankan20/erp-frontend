"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter }             from "next/navigation";
import { Loader2 }                          from "lucide-react";
import { toast }                            from "sonner";

import HeaderWrapper     from "@/components/layout/HeaderWrapper";
import PageHeader        from "@/components/layout/PageHeader";
import PageNotAvailable  from "@/components/common/PageNotAvailable";
import DataTable         from "@/components/common/DataTable";
import { getPageActions }   from "@/components/common/PageActionButtons";
import { getPageAccess }    from "@/helper/getPageAccess";
import { apiRequest }       from "@/lib/apiClient";
import { API_ENDPOINTS }    from "@/config/api.config";
import { getLocalStorage }  from "@/lib/localStorage";
import { getfmtDisplaydate } from "@/helper/getfmtDisplayDate";
import { formatAmount }     from "@/helper/numberFormatter";
import SaleReceiptParentForm from "@/components/finance/account/sale/SaleReceiptParentForm";
import ReceiptBillingSummary from "@/components/finance/account/sale/ReceiptBillingSummary";
import MapInvoicesDialog     from "@/components/finance/account/sale/MapInvoicesDialog";

import { useDeletePending } from "@/hooks/useDeletePending";

export default function Page() {
  const router = useRouter();
  const { id } = useParams();
  const access = getPageAccess({ pageCode: "receipt", pageType: "EDIT" });


  const { isPendingDeletion, pendingInfo, dismissDeletion } = useDeletePending("SALE_RECEIPT", id, access.allowed);
  const [billings,        setBillings]        = useState([]);
  const [receipt,         setReceipt]         = useState({});     // { total, no, date }
  const [mapLeft,         setMapLeft]         = useState(null);   // set = the tick window is open
  const [billingsLoading, setBillingsLoading] = useState(true);
  const [loadError,       setLoadError]       = useState("");
  const projectCode = getLocalStorage("projectInfo")?.projectCode || "";

  const mapBillings = (list) =>
    (list || []).map((b, i) => ({
      sl:              i + 1,
      _id:             b.id,
      srbNo:           b.srbNo               || "—",
      certifiedBillNo: b.certifiedBillNo     || b.billAbstractNo || "—",
      invoiceNo:       b.invoiceNo           || "—",
      invoiceDate:     b.invoiceDate ? getfmtDisplaydate(b.invoiceDate) : "—",
      basicAmount:     b.basicAmount         != null ? formatAmount(b.basicAmount)         : "—",
      gstAmount:       b.gstAmount           != null ? formatAmount(b.gstAmount)           : "—",
      totalAmount:     b.totalInvoiceAmount  != null ? formatAmount(b.totalInvoiceAmount)  : "—",
      workflowStatus:  b.workflowStatus      || "Draft",
      _raw: b,
    }));

  const fetchBillings = useCallback(async () => {
    if (!id || !projectCode) return;
    setBillingsLoading(true);
    setLoadError("");
    try {
      const res = await apiRequest({
        url: `${API_ENDPOINTS.FINANCE.SALE_RECEIPT.GET_BY_ID}${id}`,
        method: "GET",
      });
      setBillings(mapBillings(res.data?.billings));
      setReceipt({ total: Number(res.data?.totalAmount || 0), no: res.data?.receiptNo || "", date: res.data?.entryDate || "" });
    } catch (err) {
      setLoadError(err?.message || "Failed to load billings");
      toast.error(err?.message || "Failed to load billings");
    } finally {
      setBillingsLoading(false);
    }
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { fetchBillings(); }, [fetchBillings]);

  if (!access.allowed) return <PageNotAvailable />;

  const billingColumns = [
    { header: "Sl.",            accessor: "sl",              width: "45px"  },
    { header: "SRB No",         accessor: "srbNo",           width: "130px" },
    { header: "Certified Bill", accessor: "certifiedBillNo", width: "140px" },
    { header: "Invoice No",     accessor: "invoiceNo",       width: "120px" },
    { header: "Invoice Date",   accessor: "invoiceDate",     width: "105px" },
    { header: "Basic Amt",      accessor: "basicAmount",     width: "105px", align: "right" },
    { header: "GST Amt",        accessor: "gstAmount",       width: "100px", align: "right" },
    { header: "Total Amt",      accessor: "totalAmount",     width: "105px", align: "right" },
    { header: "Status", accessor: "workflowStatus", width: "110px" },
  ];

  return (
    <HeaderWrapper
      header={<PageHeader actions={getPageActions({ router })} />}
      pendingDeletion={isPendingDeletion ? pendingInfo : null}
      onDismissDeletion={dismissDeletion}
    >
      <div className="p-4 space-y-5">

        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,546px)_minmax(0,1fr)] gap-5 items-start">
          {/* Parent Receipt Form */}
          <div className="border border-gray-200 rounded-sm">
            <div className="bg-[#f0f4fa] px-3 py-2 border-b border-gray-200">
              <h2 className="text-[13px] font-semibold text-[#3b6ea5]">Receipt Details</h2>
            </div>
            <div className="p-3 max-w-[520px]">
              <SaleReceiptParentForm mode="edit" receiptId={id} onSaved={fetchBillings} />
            </div>
          </div>

          {/* How much of the receipt is matched to invoices */}
          <div className="border border-gray-200 rounded-sm">
            <div className="bg-[#f0f4fa] px-3 py-2 border-b border-gray-200">
              <h2 className="text-[13px] font-semibold text-[#3b6ea5]">Billing Mapped</h2>
            </div>
            <div className="p-3">
              {billingsLoading ? (
                <div className="flex justify-center items-center py-8">
                  <Loader2 className="animate-spin w-5 h-5 text-gray-400" />
                </div>
              ) : loadError ? (
                <p className="py-4 text-[13px] text-red-600">{loadError}</p>
              ) : (
                <ReceiptBillingSummary
                  total={receipt.total || 0}
                  billings={billings.map((b) => b._raw)}
                  onAdd={access.disabled ? undefined : setMapLeft}
                />
              )}
            </div>
          </div>
        </div>

        {/* Child Billings Table */}
        <div className="border border-gray-200 rounded-sm">
          <div className="bg-[#f0f4fa] px-3 py-2 border-b border-gray-200">
            <h2 className="text-[13px] font-semibold text-[#3b6ea5]">
              Sale Receipt Billings
              {billings.length > 0 && (
                <span className="ml-2 text-[11px] font-normal text-gray-500">({billings.length})</span>
              )}
            </h2>
          </div>
          <div className="p-2">
            {billingsLoading ? (
              <div className="flex justify-center items-center py-8">
                <Loader2 className="animate-spin w-5 h-5 text-gray-400" />
              </div>
            ) : loadError ? (
              <p className="p-2 text-[13px] text-red-600">Billings could not be loaded. {loadError}</p>
            ) : (
              <DataTable
                columns={billingColumns}
                data={billings}
                onRowClick={(row) => router.push(`/finance-management/account/receipt-billing/${row._id}`)}
              />
            )}
          </div>
        </div>

      </div>

      {mapLeft !== null && (
        <MapInvoicesDialog
          receiptId={id}
          receiptNo={receipt.no}
          receiptDate={receipt.date}
          left={mapLeft}
          projectCode={projectCode}
          onClose={() => setMapLeft(null)}
          onSaved={() => { setMapLeft(null); fetchBillings(); }}
          onSingle={() => router.push(`/finance-management/account/receipt-billing/new?receiptId=${id}`)}
        />
      )}
    </HeaderWrapper>
  );
}
