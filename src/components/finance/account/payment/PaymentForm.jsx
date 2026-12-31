"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import HistorySuggestButton from "@/components/common/history-suggest/HistorySuggestButton";
import { Controller, useFieldArray }         from "react-hook-form";
import { useFormWithToast as useForm }       from "@/hooks/useFormWithToast";
import { z }              from "zod";
import { zodResolver }    from "@hookform/resolvers/zod";
import { toast }          from "sonner";
import { useRouter }      from "next/navigation";
import { goBack } from "@/lib/pageTrail";
import {
  Loader2, PanelLeftClose, PanelLeftOpen,
  FileText, X, Search, ListChecks,
} from "lucide-react";

import SaveButton          from "@/components/common/SaveButton";
import SaveDraftButton     from "@/components/common/SaveDraftButton";
import EditButton          from "@/components/common/EditButton";
import DeleteRequestButton from "@/components/common/DeleteRequestButton";
import SearchableSelect    from "@/components/common/SearchableSelect";
import PMSection           from "@/components/project-management/common/PMSection";
import PMFormRow           from "@/components/project-management/common/PMFormRow";
import PMInput             from "@/components/project-management/common/PMInput";
import PMDateInput         from "@/components/project-management/common/PMDateInput";
import PMTextarea          from "@/components/project-management/common/PMTextarea";
import AccountSummary           from "@/components/finance/account/common/AccountSummary";
import AccountingJournalTable   from "@/components/finance/account/common/AccountingJournalTable";
import PaymentBreakdownTable    from "@/components/finance/account/payment/PaymentBreakdownTable";
import BillPaymentsPopup        from "@/components/finance/account/payment/BillPaymentsPopup";
import AdvanceAdjustModal       from "@/components/finance/account/payment/AdvanceAdjustModal";
import AdvanceAdjustmentsTable  from "@/components/finance/account/payment/AdvanceAdjustmentsTable";
import BankPayoutPanel          from "@/components/finance/account/bank-payout/BankPayoutPanel";

import { apiRequest }      from "@/lib/apiClient";
import { API_ENDPOINTS }   from "@/config/api.config";
import FundHeadPicker from "@/components/finance/account/common/FundHeadPicker";
import BankTxnPicker, { BankTxnChip, txnAvailable, txnOver } from "@/components/finance/account/petty-cash/BankTxnPicker";
import { getLocalStorage } from "@/lib/localStorage";
import { zodDate }         from "@/lib/dateUtils";
import { getfmtDisplaydate } from "@/helper/getfmtDisplayDate";
import { formatAmount }    from "@/helper/numberFormatter";
import { useCopySource, forCopy, copyLoadedToast } from "@/lib/copyRecord";

// ── Schema ────────────────────────────────────────────────────────────────────

const pvItemSchema = z.object({
  pvItemId:        z.number().nullable().optional(),
  pbItemId:        z.number().nullable().optional(),
  jeLineId:        z.number().nullable().optional(),
  purchaseBillId:  z.number().nullable().optional(),
  purchaseBillNo:  z.string().default(""),
  brrNo:           z.string().default(""),
  brrDate:         z.string().default(""),
  orderNo:         z.string().default(""),
  journalEntryId:  z.number().nullable().optional(),
  voucherNo:       z.string().default(""),
  entryDate:       z.string().default(""),
  slNo:            z.number().default(1),
  ccCode:          z.string().default(""),
  ccName:          z.string().default(""),
  description:     z.string().nullable().optional().default(""),
  bookedAmount:    z.coerce.number().default(0),
  paidAmount:      z.coerce.number().default(0),
  advanceAmount:   z.coerce.number().default(0),   // linked advance adjusted on this row
  debitNoteAmount: z.coerce.number().default(0),   // approved debit notes on this row
  balanceAmount:   z.coerce.number().default(0),
  currentAmount:   z.coerce.number().min(0).default(0),
});

const pvGstLineSchema = z.object({
  gstType:        z.string().default(""),
  purchaseBillId: z.number().nullable().optional(),
  purchaseBillNo: z.string().default(""),
  orderNo:        z.string().default(""),
  brrNo:          z.string().default(""),
  brrDate:        z.string().default(""),
  ccCode:         z.string().default(""),
  ccName:         z.string().default(""),
  percent:        z.coerce.number().default(0),
  bookedAmount:   z.coerce.number().default(0),
  paidAmount:     z.coerce.number().default(0),
  advanceAmount:  z.coerce.number().default(0),
  debitNoteAmount: z.coerce.number().default(0),
  balanceAmount:  z.coerce.number().default(0),
  currentAmount:  z.coerce.number().min(0).default(0),
  isSelected:     z.boolean().default(false),
});

const schema = z.object({
  paymentDate:       zodDate(z, "paymentDate", true),
  paymentType:       z.enum(["bill", "voucher", "advance"]).default("bill"),
  paymentRequestId:  z.coerce.number().nullable().optional(),   // advance only
  advanceAmount:     z.coerce.number().min(0).default(0),        // advance only
  purchaseBillId:    z.coerce.number().nullable().optional(),
  purchaseBillIds:   z.array(z.number()).default([]),
  journalEntryId:    z.coerce.number().nullable().optional(),
  journalEntryIds:   z.array(z.number()).default([]),
  vendorId:          z.coerce.number().nullable().optional(),
  paymentMode:       z.enum(["Cash", "Bank"]).default("Bank"),
  cashAcId:          z.coerce.number().nullable().optional().default(null),
  bankAcId:          z.coerce.number().nullable().optional().default(null),
  fundHeadId:        z.coerce.number().nullable().optional().default(null),
  utrVoucherNo:      z.string().optional().default(""),
  paymentRemarks:    z.string().optional().default(""),
  discount:          z.coerce.number().min(0).default(0),
  roundOff:          z.coerce.number().default(0),
  items:             z.array(pvItemSchema).default([]),
  gstLines:          z.array(pvGstLineSchema).default([]),
}).superRefine((val, ctx) => {
  if (val.paymentMode === "Bank" && !val.bankAcId) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Bank account is required", path: ["bankAcId"] });
  }
  if (val.paymentMode === "Cash" && !val.cashAcId) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Cash account is required", path: ["cashAcId"] });
  }
});

// ── Purchase Bill Picker Modal ─────────────────────────────────────────────────

function PurchaseBillPickerModal({ open, onClose, onConfirm, projectCode, vendorId, currentBillIds = [] }) {
  const [historyBillId, setHistoryBillId] = useState(null);
  const [bills,       setBills]       = useState([]);
  const [loading,     setLoading]     = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [search,      setSearch]      = useState("");

  useEffect(() => {
    if (!open || !projectCode) return;
    setLoading(true);
    setSearch("");
    const url = `${API_ENDPOINTS.FINANCE.BILL_PAYMENT.APPROVED_PURCHASE_BILLS}?projectCode=${projectCode}${vendorId ? `&vendorId=${vendorId}` : ""}`;
    apiRequest({ url, method: "GET" })
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : [];
        setBills(list);
        setSelectedIds(new Set(currentBillIds.filter((id) => list.some((b) => b.id === id))));
      })
      .catch(() => toast.error("Failed to load purchase bills"))
      .finally(() => setLoading(false));
  }, [open, projectCode, vendorId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;

  const filtered = search.trim()
    ? bills.filter((b) =>
        (b.purchaseBillNo  || "").toLowerCase().includes(search.toLowerCase()) ||
        (b.orderNo         || "").toLowerCase().includes(search.toLowerCase()) ||
        (b.vendorBillNo    || "").toLowerCase().includes(search.toLowerCase()) ||
        (b.brrNo           || "").toLowerCase().includes(search.toLowerCase())
      )
    : bills;

  const toggle = (id, isDisabled) => {
    if (isDisabled) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const handleConfirm = () => {
    if (selectedIds.size === 0) { toast.error("Select at least one purchase bill"); return; }
    const selected = bills.filter((b) => selectedIds.has(b.id));
    onConfirm(selected);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-sm shadow-xl w-full max-w-5xl mx-3 flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b bg-[#f0f4fa]">
          <div>
            <span className="text-[13px] font-semibold text-[#3b6ea5]">Select Purchase Bill(s)</span>
            {selectedIds.size > 0 && (
              <span className="ml-2 text-[11px] text-blue-600 font-medium">{selectedIds.size} selected</span>
            )}
          </div>
          <button type="button" onClick={onClose} className="p-1 hover:bg-gray-200 rounded">
            <X size={16} />
          </button>
        </div>

        {/* Search */}
        <div className="px-4 py-2 border-b">
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by PR No, vendor bill, BRR no, order no…"
              className="w-full pl-8 pr-3 py-1.5 text-[12px] border border-gray-300 rounded-sm focus:outline-none focus:border-[#3b6ea5]"
            />
          </div>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-10 gap-2 text-gray-400">
              <Loader2 size={16} className="animate-spin" />
              <span className="text-[12px]">Loading bills…</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center text-[12px] text-gray-400 italic">
              {bills.length === 0 ? "No approved purchase bills found" : "No results match your search"}
            </div>
          ) : (
            <table className="w-full border-collapse text-[11px]">
              <thead className="sticky top-0 bg-[#1c3a5e] text-white">
                <tr>
                  <th className="border border-[#2a4e7c] px-2 py-1.5 text-left font-semibold w-[32px]"></th>
                  <th className="border border-[#2a4e7c] px-2 py-1.5 text-left font-semibold w-[100px]">Vendor Bill No</th>
                  <th className="border border-[#2a4e7c] px-2 py-1.5 text-left font-semibold w-[85px]">Bill Date</th>
                  <th className="border border-[#2a4e7c] px-2 py-1.5 text-left font-semibold w-[90px]">BRR Number</th>
                  <th className="border border-[#2a4e7c] px-2 py-1.5 text-left font-semibold w-[85px]">BRR Date</th>
                  <th className="border border-[#2a4e7c] px-2 py-1.5 text-left font-semibold w-[100px]">PR Number</th>
                  <th className="border border-[#2a4e7c] px-2 py-1.5 text-left font-semibold w-[85px]">PR Date</th>
                  <th className="border border-[#2a4e7c] px-2 py-1.5 text-left font-semibold w-[90px]">Order No</th>
                  <th className="border border-[#2a4e7c] px-2 py-1.5 text-right font-semibold w-[80px]">Booked</th>
                  <th className="border border-[#2a4e7c] px-2 py-1.5 text-right font-semibold w-[80px]">Paid</th>
                  <th className="border border-[#2a4e7c] px-2 py-1.5 text-right font-semibold w-[80px]">Advance</th>
                  <th className="border border-[#2a4e7c] px-2 py-1.5 text-right font-semibold w-[80px]">Balance</th>
                  <th className="border border-[#2a4e7c] px-2 py-1.5 text-center font-semibold w-[75px]">Status</th>
                  <th className="border border-[#2a4e7c] px-2 py-1.5 text-center font-semibold w-[36px]" title="Payments made">₹</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((b, i) => {
                  const sel        = selectedIds.has(b.id);
                  const locked     = !!b.isLocked;
                  const booked     = Number(b.bookedAmount ?? b.totalInvoiceAmount ?? 0);
                  const paid       = Number(b.approvedPaidAmount ?? 0);
                  const advance    = Number(b.advanceAdjusted ?? 0);
                  const balance    = Number(b.balanceAmount ?? booked ?? 0);
                  const fullyPaid  = !locked && balance <= 0 && booked > 0;
                  const pStatus    = b.paymentStatus || null;
                  const isDisabled = locked || fullyPaid;
                  return (
                    <tr
                      key={b.id}
                      onClick={() => toggle(b.id, isDisabled)}
                      className={`transition-colors ${
                        isDisabled
                          ? "opacity-50 cursor-not-allowed bg-gray-50"
                          : sel
                          ? "bg-[#dbeafe] cursor-pointer"
                          : i % 2 === 0
                          ? "bg-white hover:bg-[#f0f7ff] cursor-pointer"
                          : "bg-[#f8fafc] hover:bg-[#f0f7ff] cursor-pointer"
                      }`}
                    >
                      <td className="border border-[#dde] px-2 py-1 text-center">
                        <input type="checkbox" readOnly checked={sel} disabled={isDisabled} className="accent-[#3b6ea5]" />
                      </td>
                      <td className="border border-[#dde] px-2 py-1 text-gray-600">{b.vendorBillNo || "—"}</td>
                      <td className="border border-[#dde] px-2 py-1 text-gray-500 whitespace-nowrap">
                        {b.vendorBillDate ? getfmtDisplaydate(b.vendorBillDate) : "—"}
                      </td>
                      <td className="border border-[#dde] px-2 py-1 font-medium text-[#1c3a5e]">{b.brrNo || "—"}</td>
                      <td className="border border-[#dde] px-2 py-1 text-gray-500 whitespace-nowrap">
                        {b.brrDate ? getfmtDisplaydate(b.brrDate) : "—"}
                      </td>
                      <td className="border border-[#dde] px-2 py-1 font-semibold text-[#1c3a5e]">{b.purchaseBillNo || "—"}</td>
                      <td className="border border-[#dde] px-2 py-1 text-gray-500 whitespace-nowrap">
                        {b.processingDate ? getfmtDisplaydate(b.processingDate) : "—"}
                      </td>
                      <td className="border border-[#dde] px-2 py-1 text-gray-700">{b.orderNo || "—"}</td>
                      <td className="border border-[#dde] px-2 py-1 text-right text-gray-700">
                        {booked > 0 ? formatAmount(booked) : "—"}
                      </td>
                      <td className="border border-[#dde] px-2 py-1 text-right text-orange-600 font-medium">
                        {paid > 0 ? formatAmount(paid) : "—"}
                      </td>
                      <td className="border border-[#dde] px-2 py-1 text-right text-purple-700 font-medium">
                        {advance > 0 ? formatAmount(advance) : "—"}
                      </td>
                      <td className={`border border-[#dde] px-2 py-1 text-right font-semibold ${balance <= 0 ? "text-red-500" : "text-[#2a4a2a]"}`}>
                        {booked > 0 ? formatAmount(balance) : "—"}
                      </td>
                      <td className="border border-[#dde] px-2 py-1 text-center">
                        {locked ? (
                          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                            pStatus === "Approved"
                              ? "text-blue-700 bg-blue-50"
                              : pStatus?.startsWith("Pending")
                              ? "text-purple-700 bg-purple-50"
                              : "text-orange-600 bg-orange-50"
                          }`}>
                            {pStatus === "Approved" ? "Approved" : pStatus?.startsWith("Pending") ? "Pending" : "Draft"}
                          </span>
                        ) : fullyPaid ? (
                          <span className="text-[10px] font-semibold text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">Fully Paid</span>
                        ) : (
                          <span className="text-[10px] font-semibold text-green-700 bg-green-50 px-1.5 py-0.5 rounded">Available</span>
                        )}
                      </td>
                      <td className="border border-[#dde] px-1 py-1 text-center">
                        <button type="button" title="Payments made against this bill"
                          onClick={(e) => { e.stopPropagation(); setHistoryBillId(b.id); }}
                          className="p-1 rounded text-[#3b6ea5] hover:bg-[#dbeafe]">
                          <ListChecks size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        <BillPaymentsPopup open={!!historyBillId} onClose={() => setHistoryBillId(null)} purchaseBillId={historyBillId} />

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-3 border-t bg-[#f8fafc]">
          <span className="text-[11px] text-gray-500">
            {selectedIds.size > 0
              ? `${selectedIds.size} bill(s) selected`
              : "Check one or more bills to pay together"}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 text-[12px] border border-gray-300 rounded-sm hover:bg-gray-100 transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={selectedIds.size === 0}
              className="px-4 py-1.5 text-[12px] bg-[#3b6ea5] text-white rounded-sm hover:bg-[#2f5a8e] disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              Confirm Selection
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Journal Voucher Picker Modal ───────────────────────────────────────────────

function JournalVoucherPickerModal({ open, onClose, onConfirm, projectCode, vendorId, currentJeIds = [] }) {
  const [historyJeId, setHistoryJeId] = useState(null);
  const [vouchers,    setVouchers]    = useState([]);
  const [loading,     setLoading]     = useState(false);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [search,      setSearch]      = useState("");

  useEffect(() => {
    if (!open || !projectCode) return;
    setLoading(true);
    setSearch("");
    const url = `${API_ENDPOINTS.FINANCE.BILL_PAYMENT.APPROVED_JOURNAL_VOUCHERS}?projectCode=${projectCode}${vendorId ? `&vendorId=${vendorId}` : ""}`;
    apiRequest({ url, method: "GET" })
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : [];
        setVouchers(list);
        setSelectedIds(new Set(currentJeIds.filter((id) => list.some((v) => v.id === id))));
      })
      .catch(() => toast.error("Failed to load journal vouchers"))
      .finally(() => setLoading(false));
  }, [open, projectCode, vendorId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null;

  const filtered = search.trim()
    ? vouchers.filter((v) =>
        (v.voucherNo  || "").toLowerCase().includes(search.toLowerCase()) ||
        (v.entryDate  || "").toLowerCase().includes(search.toLowerCase())
      )
    : vouchers;

  const toggle = (id, isDisabled) => {
    if (isDisabled) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const handleConfirm = () => {
    if (selectedIds.size === 0) { toast.error("Select at least one journal voucher"); return; }
    const selected = vouchers.filter((v) => selectedIds.has(v.id));
    onConfirm(selected);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-sm shadow-xl w-full max-w-4xl mx-3 flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b bg-[#f0f4fa]">
          <div>
            <span className="text-[13px] font-semibold text-[#3b6ea5]">Select Journal Voucher(s)</span>
            {selectedIds.size > 0 && (
              <span className="ml-2 text-[11px] text-blue-600 font-medium">{selectedIds.size} selected</span>
            )}
          </div>
          <button type="button" onClick={onClose} className="p-1 hover:bg-gray-200 rounded">
            <X size={16} />
          </button>
        </div>

        {/* Search */}
        <div className="px-4 py-2 border-b">
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by voucher no or date…"
              className="w-full pl-8 pr-3 py-1.5 text-[11px] border border-gray-200 rounded-sm outline-none focus:border-[#3b6ea5]"
            />
          </div>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-auto px-2 py-2">
          {loading ? (
            <div className="flex items-center justify-center py-10 text-gray-400 text-[11px]">
              <Loader2 className="animate-spin w-4 h-4 mr-2" />Loading vouchers…
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-10 text-gray-400 text-[11px] italic">
              No approved journal vouchers found{vendorId ? " for this party" : ""}
            </div>
          ) : (
            <table className="w-full border-collapse text-[11px]">
              <thead>
                <tr className="bg-[#f0f4fa]">
                  <th className="border border-[#dde] px-2 py-1.5 text-left font-semibold w-[32px]"></th>
                  <th className="border border-[#dde] px-2 py-1.5 text-left font-semibold">Voucher No</th>
                  <th className="border border-[#dde] px-2 py-1.5 text-left font-semibold w-[90px]">Date</th>
                  <th className="border border-[#dde] px-2 py-1.5 text-left font-semibold w-[80px]">Type</th>
                  <th className="border border-[#dde] px-2 py-1.5 text-right font-semibold w-[90px]">Total Dr</th>
                  <th className="border border-[#dde] px-2 py-1.5 text-right font-semibold w-[90px]">Paid</th>
                  <th className="border border-[#dde] px-2 py-1.5 text-right font-semibold w-[90px]">Advance</th>
                  <th className="border border-[#dde] px-2 py-1.5 text-right font-semibold w-[90px]">Balance</th>
                  <th className="border border-[#dde] px-2 py-1.5 text-center font-semibold w-[70px]">Status</th>
                  <th className="border border-[#dde] px-2 py-1.5 text-center font-semibold w-[36px]" title="Payments made">₹</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((v) => {
                  const locked     = v.isLocked;
                  const fullyPaid  = v.balanceAmount <= 0;
                  const isDisabled = locked || fullyPaid;
                  const checked    = selectedIds.has(v.id);

                  return (
                    <tr
                      key={v.id}
                      onClick={() => toggle(v.id, isDisabled)}
                      className={`cursor-pointer hover:bg-blue-50 transition ${checked ? "bg-blue-50" : ""} ${isDisabled ? "opacity-50 cursor-not-allowed" : ""}`}
                    >
                      <td className="border border-[#dde] px-2 py-1 text-center">
                        <input
                          type="checkbox"
                          checked={checked}
                          readOnly
                          disabled={isDisabled}
                          className="cursor-pointer"
                        />
                      </td>
                      <td className="border border-[#dde] px-2 py-1 font-semibold text-[#1c3a5e]">{v.voucherNo || "—"}</td>
                      <td className="border border-[#dde] px-2 py-1 text-gray-500 whitespace-nowrap">
                        {v.entryDate ? v.entryDate.slice(0, 10) : "—"}
                      </td>
                      <td className="border border-[#dde] px-2 py-1 text-gray-500">
                        {v.entryMode === "bulk_docket" ? "Bulk" : "Single"}
                      </td>
                      <td className="border border-[#dde] px-2 py-1 text-right text-gray-700">
                        {v.totalDebit > 0 ? formatAmount(v.totalDebit) : "—"}
                      </td>
                      <td className="border border-[#dde] px-2 py-1 text-right text-orange-600 font-medium">
                        {v.totalPaid > 0 ? formatAmount(v.totalPaid) : "—"}
                      </td>
                      <td className="border border-[#dde] px-2 py-1 text-right text-purple-700 font-medium">
                        {v.advanceAdjusted > 0 ? formatAmount(v.advanceAdjusted) : "—"}
                      </td>
                      <td className={`border border-[#dde] px-2 py-1 text-right font-semibold ${v.balanceAmount <= 0 ? "text-red-500" : "text-[#2a4a2a]"}`}>
                        {v.totalDebit > 0 ? formatAmount(v.balanceAmount) : "—"}
                      </td>
                      <td className="border border-[#dde] px-2 py-1 text-center">
                        {locked ? (
                          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                            v.paymentStatus === "Approved"
                              ? "text-blue-700 bg-blue-50"
                              : "text-purple-700 bg-purple-50"
                          }`}>
                            {v.paymentStatus?.startsWith("Pending") ? "Pending" : v.paymentStatus || "Draft"}
                          </span>
                        ) : fullyPaid ? (
                          <span className="text-[10px] font-semibold text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">Fully Paid</span>
                        ) : (
                          <span className="text-[10px] font-semibold text-green-700 bg-green-50 px-1.5 py-0.5 rounded">Available</span>
                        )}
                      </td>
                      <td className="border border-[#dde] px-1 py-1 text-center">
                        <button type="button" title="Payments made against this voucher"
                          onClick={(e) => { e.stopPropagation(); setHistoryJeId(v.id); }}
                          className="p-1 rounded text-[#3b6ea5] hover:bg-[#dbeafe]">
                          <ListChecks size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        <BillPaymentsPopup open={!!historyJeId} onClose={() => setHistoryJeId(null)} journalEntryId={historyJeId} />

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-3 border-t bg-[#f8fafc]">
          <span className="text-[11px] text-gray-500">
            {selectedIds.size > 0
              ? `${selectedIds.size} voucher(s) selected`
              : "Check one or more vouchers to pay together"}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 text-[12px] border border-gray-300 rounded-sm hover:bg-gray-100 transition"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={selectedIds.size === 0}
              className="px-4 py-1.5 text-[12px] bg-[#3b6ea5] text-white rounded-sm hover:bg-[#2f5a8e] disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              Confirm Selection
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function PaymentForm({
  mode = "create",
  paymentId,
  onAfterSubmit,
  onUuid,
}) {
  // Copy: /new?copy=<id> pre-fills this create form from that record.
  const copyFromId = useCopySource();
  const isCopy = mode === "create" && !!copyFromId;

  const router      = useRouter();
  const isViewMode  = mode === "view" || mode === "approver";
  const projectCode = getLocalStorage("projectInfo")?.projectCode || "";
  const [fundHeadLabel, setFundHeadLabel] = useState("");
  const [fundSplit,     setFundSplit]     = useState([]);   // [{headId, path, amount}] — 2+ rows = split

  const [isEditing,          setIsEditing]          = useState(mode === "create");
  const [isSubmitted,        setIsSubmitted]        = useState(false);
  const [linkedTxn,          setLinkedTxn]          = useState(null);   // bank statement DR line
  const [initialTxn,         setInitialTxn]         = useState(null);
  const [bankPickerOpen,     setBankPickerOpen]     = useState(false);
  const [allowSubmit,        setAllowSubmit]        = useState(mode === "edit");
  const [sidebarOpen,        setSidebarOpen]        = useState(true);
  const [erpPaymentNo,       setErpPaymentNo]       = useState("");
  const [vendorName,         setVendorName]         = useState("");
  const [paymentAcName,      setPaymentAcName]      = useState("");
  const [paymentAcCode,      setPaymentAcCode]      = useState("");
  const [pickerOpen,         setPickerOpen]         = useState(false);
  const [voucherPickerOpen,  setVoucherPickerOpen]  = useState(false);
  const [itemsLoading,       setItemsLoading]       = useState(false);
  const [bankCashOpts,       setBankCashOpts]       = useState([]);
  const [vendorList,         setVendorList]         = useState([]);

  // Bill snapshot fields (read-only display) — derived from selected bills
  const [selectedBills,  setSelectedBills]  = useState([]); // array of bill meta objects
  const [brrDate,        setBrrDate]        = useState("");  // from first selected bill
  const [vendorBillNo,   setVendorBillNo]   = useState("");
  const [vendorBillDate, setVendorBillDate] = useState("");

  // Voucher snapshot — derived from selected journal entries
  const [selectedVouchers, setSelectedVouchers] = useState([]);

  // Advance — approved ADVANCE payment requests with something left to pay
  const [advanceOpts,  setAdvanceOpts]  = useState([]);
  const [advanceInfo,  setAdvanceInfo]  = useState(null);
  // { prNo, netPayable, paidOther, balance, workflowStatus, adjusted, outstanding, adjustType, adjustments }
  const [adjustOpen,   setAdjustOpen]   = useState(false);   // advance → adjust against a bill
  const [billNotice,   setBillNotice]   = useState(null);    // bill payment: vendor's outstanding advance
  const [billAdjustOpen, setBillAdjustOpen] = useState(false);
  const [reloadKey,    setReloadKey]    = useState(0);
  const [noticeKey,    setNoticeKey]    = useState(0);
  const [advBreakdownType, setAdvBreakdownType] = useState(null);  // "bill" | "voucher" — adjusted bills view

  const skipClearOnVendorChange = useRef(false);

  const {
    register, control, handleSubmit, reset, setValue, watch, getValues,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: {
    paymentDate:       new Date().toISOString().split("T")[0],
    paymentType:       "bill",
    paymentRequestId:  null,
    advanceAmount:     0,
    purchaseBillId:    null,
    purchaseBillIds:   [],
    journalEntryId:    null,
    journalEntryIds:   [],
    vendorId:          null,
    paymentMode:       "Bank",
    cashAcId:          null,
    bankAcId:          null,
    fundHeadId:        null,
    utrVoucherNo:      "",
    paymentRemarks:    "",
    discount:          0,
    roundOff:          0,
    items:             [],
    gstLines:          [],
  }});

  const { fields: itemFields, replace: replaceItems }       = useFieldArray({ control, name: "items" });
  const { fields: gstFields,  replace: replaceGst }         = useFieldArray({ control, name: "gstLines" });

  const disabled        = isViewMode || !isEditing || isSubmitting || isSubmitted;
  const paymentMode     = watch("paymentMode");
  const paymentType     = watch("paymentType") || "bill";
  const isVoucher       = paymentType === "voucher";
  const isAdvance       = paymentType === "advance";
  const paymentRequestId = watch("paymentRequestId");
  const advanceAmount   = Number(watch("advanceAmount") || 0);
  const watchedItems    = watch("items")            || [];
  const watchedGst      = watch("gstLines")         || [];
  const purchaseBillId  = watch("purchaseBillId");
  const purchaseBillIds = watch("purchaseBillIds")  || [];
  const journalEntryIds = watch("journalEntryIds")  || [];
  const vendorId        = watch("vendorId");

  // Totals
  const basicTotal   = watchedItems.reduce((s, it) => s + Number(it?.currentAmount || 0), 0);
  const gstTotal     = watchedGst.filter((l) => l.isSelected).reduce((s, l) => s + Number(l.currentAmount || 0), 0);
  // an advance is an amount only — it reaches bills through Advance Adjustments
  const totalInvoice = isAdvance
    ? advanceAmount
    : basicTotal + gstTotal - Number(watch("discount") || 0) + Number(watch("roundOff") || 0);
  const advanceExceeds = isAdvance && advanceInfo && totalInvoice > Number(advanceInfo.balance || 0);
  // the picked bank line only counts while the payment is Bank mode on that same account
  const watchBankAcId  = watch("bankAcId");
  const activeTxn      = linkedTxn && paymentMode === "Bank" &&
    (!watchBankAcId || Number(watchBankAcId) === Number(linkedTxn.bankAccountId)) ? linkedTxn : null;
  const txnMismatch    = txnOver(totalInvoice, activeTxn);
  // Bills that carry an adjusted advance: what is left after the advance
  const billAdvance = selectedBills.reduce((s, b) => s + Number(b.advanceAdjusted || 0), 0);
  const billAfterAdvance = selectedBills.reduce((s, b) => s + Number(b.balanceAfterAdvance || 0), 0);

  // Auto round-off
  useEffect(() => {
    const raw = basicTotal + gstTotal - Number(watch("discount") || 0);
    const computed = parseFloat((Math.round(raw) - raw).toFixed(2));
    if (computed !== Number(watch("roundOff") || 0)) setValue("roundOff", computed, { shouldDirty: false });
  }, [basicTotal, gstTotal]); // eslint-disable-line react-hooks/exhaustive-deps

  // Bank/Cash options
  const bankOpts = bankCashOpts
    .filter((a) => a.type === "BANK")
    .map((a) => ({
      ...a,
      displayLabel: [a.bankName, a.bankAcNumber].filter(Boolean).join(" — ") || a.bankHolderName || a.bankCode,
    }));
  const cashOpts = bankCashOpts
    .filter((a) => a.type === "CASH")
    .map((a) => ({ ...a, displayLabel: [a.bankHolderName, a.bankCode].filter(Boolean).join(" — ") }));

  // ── Load initial data ──────────────────────────────────────────────
  useEffect(() => {
    if (projectCode) {
      apiRequest({ url: `${API_ENDPOINTS.MASTER.BANK_CASH.LIST}?projectCode=${projectCode}`, method: "GET" })
        .then((res) => setBankCashOpts(res.data || []))
        .catch(() => {});
    }
    apiRequest({ url: `${API_ENDPOINTS.MASTER.GET_ALL_LEDGER}?type=creditor`, method: "GET" })
      .then((res) => setVendorList((res.data || []).sort((a, b) => (a.ledgerName || "").localeCompare(b.ledgerName || ""))))
      .catch(() => {});
  }, [projectCode]);

  // Opened from a Payment Request: /new?type=advance&prId=<id>
  useEffect(() => {
    if (mode !== "create" || isCopy) return;
    const q = new URLSearchParams(window.location.search);
    if (q.get("type") !== "advance") return;
    setValue("paymentType", "advance");
    if (q.get("prId")) setValue("paymentRequestId", Number(q.get("prId")));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Advance: load payable advance requests ─────────────────────────
  useEffect(() => {
    if (!isAdvance || !projectCode || isViewMode) return;
    const params = new URLSearchParams({ projectCode });
    if (paymentRequestId) params.set("includeId", String(paymentRequestId));
    apiRequest({ url: `${API_ENDPOINTS.RESOURCE.PAYMENT_REQUEST.PAYABLE_ADVANCES}?${params}`, method: "GET" })
      .then((res) => {
        const list = (res.data || []).map((p) => ({
          ...p,
          label: [p.prNo, p.partyName || "-", `Net ₹${formatAmount(p.netPayable)}`, `Bal ₹${formatAmount(p.advanceBalance)}`].join(" · "),
        }));
        setAdvanceOpts(list);
        // preset from ?prId= (opened from the Payment Request page)
        if (mode === "create" && paymentRequestId && !advanceInfo) {
          const hit = list.find((p) => p.id === Number(paymentRequestId));
          if (hit) applyAdvance(hit);
          else toast.error("This advance request is not approved or is already fully paid");
        }
      })
      .catch(() => toast.error("Failed to load advance requests"));
  }, [isAdvance, projectCode]); // eslint-disable-line react-hooks/exhaustive-deps

  const applyAdvance = (p) => {
    setValue("paymentRequestId", p ? p.id : null, { shouldDirty: true });
    if (!p) { setAdvanceInfo(null); setVendorName(""); return; }
    skipClearOnVendorChange.current = true;
    setValue("vendorId", p.vendorId, { shouldDirty: false });
    setVendorName(p.partyName || "");
    setValue("advanceAmount", Number(p.advanceBalance || 0), { shouldDirty: true });
    if (p.paymentMode) setValue("paymentMode", p.paymentMode);
    setAdvanceInfo({
      prNo:       p.prNo,
      netPayable: Number(p.netPayable || 0),
      paidOther:  Number(p.advancePaid || 0) + Number(p.advanceInProgress || 0),
      balance:    Number(p.advanceBalance || 0),
    });
    replaceItems([]);
    replaceGst([]);
  };

  // ── Bill payment: does the vendor have an outstanding advance for this bill? ──
  const noticeBillId = !isAdvance && !isVoucher && selectedBills.length === 1 ? selectedBills[0]?.id : null;
  useEffect(() => {
    if (!noticeBillId) return;
    let alive = true;
    apiRequest({
      url: `${API_ENDPOINTS.FINANCE.ADVANCE_ADJUSTMENT.BILL_ADVANCES}?purchaseBillId=${noticeBillId}`,
      method: "GET",
    })
      .then((res) => { if (alive) setBillNotice(res.data || null); })
      .catch(() => { if (alive) setBillNotice(null); });
    return () => { alive = false; };
  }, [noticeBillId, noticeKey]);

  // ── Payment account for journal (derived from form watch) ───────────
  useEffect(() => {
    if (paymentMode === "Bank") {
      const id = watch("bankAcId");
      const opt = bankOpts.find((o) => o.id === id);
      if (opt) {
        const acNo = opt.bankAcNumber;
        setPaymentAcName(acNo ? `${opt.bankHolderName || opt.bankName || "Bank"} (Acc: ${acNo})` : (opt.displayLabel || "BANK"));
        setPaymentAcCode("BANK");
      } else {
        setPaymentAcName(""); setPaymentAcCode(id ? "BANK" : "");
      }
    } else if (paymentMode === "Cash") {
      const id = watch("cashAcId");
      const opt = cashOpts.find((o) => o.id === id);
      if (opt) {
        setPaymentAcName(opt.displayLabel || "CASH");
        setPaymentAcCode("CASH");
      } else {
        setPaymentAcName(""); setPaymentAcCode(id ? "CASH" : "");
      }
    }
  }, [paymentMode, watch("bankAcId"), watch("cashAcId"), bankCashOpts]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Load items when bill(s) selected (create mode) ─────────────────
  const loadBillsItems = useCallback(async (billIds) => {
    if (!billIds || billIds.length === 0 || mode !== "create") return;
    setItemsLoading(true);
    try {
      let d;
      if (billIds.length === 1) {
        const res = await apiRequest({ url: `${API_ENDPOINTS.FINANCE.BILL_PAYMENT.PURCHASE_BILL_ITEMS}${billIds[0]}`, method: "GET" });
        const single = res.data || {};
        // Normalize single-bill response to match multi shape
        d = {
          bills: [{
            id: single.purchaseBillId,
            purchaseBillNo: single.purchaseBillNo,
            brrNo: single.brrNo || "",
            brrDate: single.brrDate || "",
            vendorBillNo: single.vendorBillNo,
            vendorBillDate: single.vendorBillDate,
            orderNo: single.orderNo,
            vendorId: single.vendorId,
            vendorName: single.vendorName,
            advanceAdjusted: single.advanceAdjusted,
            balanceAfterAdvance: single.balanceAfterAdvance,
          }],
          items: (single.items || []).map((it) => ({
            ...it,
            purchaseBillId: single.purchaseBillId,
            purchaseBillNo: single.purchaseBillNo,
            brrNo: single.brrNo || "",
            brrDate: single.brrDate || "",
            orderNo: single.orderNo || "",
          })),
          gstLines: (single.gstLines || []).map((l) => ({
            ...l,
            purchaseBillId: single.purchaseBillId,
            purchaseBillNo: single.purchaseBillNo,
          })),
        };
      } else {
        const params = billIds.map((id) => `billIds=${id}`).join("&");
        const res = await apiRequest({ url: `${API_ENDPOINTS.FINANCE.BILL_PAYMENT.PURCHASE_BILL_ITEMS_MULTI}?${params}`, method: "GET" });
        d = res.data || {};
      }

      const firstBill = (d.bills || [])[0] || {};
      setSelectedBills(d.bills || []);
      setBrrDate(firstBill.brrDate || "");
      setVendorBillNo(firstBill.vendorBillNo || "");
      setVendorBillDate(firstBill.vendorBillDate || "");

      if (firstBill.vendorName) setVendorName(firstBill.vendorName);
      if (firstBill.vendorId) {
        skipClearOnVendorChange.current = true;
        setValue("vendorId", firstBill.vendorId, { shouldDirty: false });
      }

      replaceItems((d.items || []).map((it, i) => ({
        pvItemId:       null,
        pbItemId:       it.pbItemId       ?? null,
        jeLineId:       null,
        journalEntryId: null,
        voucherNo:      "",
        entryDate:      "",
        purchaseBillId: it.purchaseBillId ?? null,
        purchaseBillNo: it.purchaseBillNo || "",
        brrNo:          it.brrNo          || "",
        brrDate:        it.brrDate        || "",
        orderNo:        it.orderNo        || "",
        slNo:           i + 1,
        ccCode:         it.ccCode         || "",
        ccName:         it.ccName         || "",
        description:    it.description    || "",
        bookedAmount:   Number(it.bookedAmount  || 0),
        paidAmount:     Number(it.paidAmount    || 0),
        advanceAmount:  Number(it.advanceAmount || 0),
        debitNoteAmount: Number(it.debitNoteAmount || 0),
        balanceAmount:  Number(it.balanceAmount || 0),
        currentAmount:  0,
      })));

      replaceGst((d.gstLines || []).map((l) => ({
        gstType:        l.gstType        || "",
        purchaseBillId: l.purchaseBillId ?? null,
        purchaseBillNo: l.purchaseBillNo || "",
        orderNo:        l.orderNo        || "",
        brrNo:          l.brrNo          || "",
        brrDate:        l.brrDate        || "",
        ccCode:         l.ccCode         || "",
        ccName:         l.ccName         || "",
        percent:        Number(l.percent    || 0),
        bookedAmount:   Number(l.bookedAmount  || 0),
        paidAmount:     Number(l.paidAmount    || 0),
        advanceAmount:  Number(l.advanceAmount || 0),
        debitNoteAmount: Number(l.debitNoteAmount || 0),
        balanceAmount:  Number(l.balanceAmount || 0),
        currentAmount:  0,
        isSelected:     !!l.isSelected,
      })));

      setAllowSubmit(false);
    } catch (err) {
      toast.error(err?.message || "Failed to load bill items");
    } finally {
      setItemsLoading(false);
    }
  }, [mode, setValue, replaceItems, replaceGst]);

  useEffect(() => {
    if (!isVoucher) loadBillsItems(purchaseBillIds);
  }, [purchaseBillIds?.join(","), isVoucher]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Load items when voucher(s) selected (create mode) ──────────────
  const loadVoucherItems = useCallback(async (jeIds) => {
    if (!jeIds || jeIds.length === 0 || mode !== "create") return;
    setItemsLoading(true);
    try {
      let d;
      // a voucher can owe several vendors: ask for the part of the one being paid
      const payTo = getValues("vendorId");
      if (jeIds.length === 1) {
        const res = await apiRequest({ url: `${API_ENDPOINTS.FINANCE.BILL_PAYMENT.JOURNAL_VOUCHER_ITEMS}${jeIds[0]}${payTo ? `?vendorId=${payTo}` : ""}`, method: "GET" });
        const single = res.data || {};
        d = {
          entries: [{
            id:        single.journalEntryId,
            voucherNo: single.voucherNo,
            entryDate: single.entryDate,
            vendorId:  single.vendorId,
            vendorName: single.vendorName,
          }],
          items: (single.items || []).map((it) => ({
            ...it,
            journalEntryId: single.journalEntryId,
            voucherNo:      single.voucherNo,
            entryDate:      single.entryDate,
          })),
        };
      } else {
        const params = [...jeIds.map((id) => `jeIds=${id}`), ...(payTo ? [`vendorId=${payTo}`] : [])].join("&");
        const res = await apiRequest({ url: `${API_ENDPOINTS.FINANCE.BILL_PAYMENT.JOURNAL_VOUCHER_ITEMS_MULTI}?${params}`, method: "GET" });
        d = res.data || {};
      }

      const firstEntry = (d.entries || [])[0] || {};
      setSelectedVouchers(d.entries || []);

      if (firstEntry.vendorName) setVendorName(firstEntry.vendorName);
      if (firstEntry.vendorId) {
        skipClearOnVendorChange.current = true;
        setValue("vendorId", firstEntry.vendorId, { shouldDirty: false });
      }

      replaceItems((d.items || []).map((it, i) => ({
        pvItemId:       null,
        pbItemId:       null,
        jeLineId:       it.jeLineId ?? null,
        journalEntryId: it.journalEntryId ?? null,
        voucherNo:      it.voucherNo || "",
        entryDate:      it.entryDate || "",
        slNo:           i + 1,
        ccCode:         it.ccCode || "",
        ccName:         it.ccName || "",
        description:    it.description || "",
        bookedAmount:   Number(it.bookedAmount || 0),
        paidAmount:     Number(it.paidAmount   || 0),
        advanceAmount:  Number(it.advanceAmount || 0),
        balanceAmount:  Number(it.balanceAmount || 0),
        currentAmount:  0,
      })));
      replaceGst([]);
      setAllowSubmit(false);
    } catch (err) {
      toast.error(err?.message || "Failed to load voucher items");
    } finally {
      setItemsLoading(false);
    }
  }, [mode, setValue, replaceItems, replaceGst]);

  useEffect(() => {
    if (isVoucher) loadVoucherItems(journalEntryIds);
  }, [journalEntryIds?.join(","), isVoucher]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Fetch Detail (edit/view) ─────────────────────────────────────
  useEffect(() => {
    const loadId = isCopy ? copyFromId : paymentId;
    if ((mode === "create" && !isCopy) || !loadId) return;
    apiRequest({ url: `${API_ENDPOINTS.FINANCE.BILL_PAYMENT.GET_BY_ID}${loadId}`, method: "GET" })
      .then((res) => {
        const d = res.data || {};
        if (!isCopy) { setLinkedTxn(d.bankTransaction || null); setInitialTxn(d.bankTransaction || null); }
        // Populate bill display state
        const primaryBill = { purchaseBillNo: d.purchaseBillNo, brrNo: d.brrNo, brrDate: d.brrDate };
        setSelectedBills(d.bills?.length ? d.bills : [primaryBill]);
        setBrrDate(d.brrDate || "");
        setVendorBillNo(d.vendorBillNo || "");
        setVendorBillDate(d.vendorBillDate || "");
        setVendorName(d.vendorName || "");

        // Build payment account display name
        const pMode = (d.paymentMode || "").toUpperCase();
        if (pMode === "BANK") {
          const name = d.bankAcNo ? `${d.bankAcName} (Acc: ${d.bankAcNo})` : (d.bankAcName || "BANK");
          setPaymentAcName(name); setPaymentAcCode("BANK");
        } else if (pMode === "CASH") {
          const name = d.cashAcNo ? `${d.cashAcName} (Acc: ${d.cashAcNo})` : (d.cashAcName || "CASH");
          setPaymentAcName(name); setPaymentAcCode("CASH");
        }

        const loadedPaymentType = d.paymentType || "bill";
        const isLoadedVoucher = loadedPaymentType === "voucher";

        if (loadedPaymentType === "advance") {
          setFundHeadLabel(d.fundHead || "");
          if (!isCopy) setFundSplit((d.fundHeadSplit || []).length > 1 ? d.fundHeadSplit : []);
          reset({
            paymentDate:      d.paymentDate    || "",
            paymentType:      "advance",
            paymentRequestId: isCopy ? null : (d.paymentRequestId || null),
            advanceAmount:    Number(d.totalInvoiceAmount || 0),
            purchaseBillId: null, purchaseBillIds: [], journalEntryId: null, journalEntryIds: [],
            vendorId:         d.vendorId       || null,
            paymentMode:      d.paymentMode    || "Bank",
            cashAcId:         d.cashAcId       || null,
            bankAcId:         d.bankAcId       || null,
            fundHeadId:         d.fundHeadId || null,
            utrVoucherNo:     d.utrVoucherNo   || "",
            paymentRemarks:   d.paymentRemarks || "",
            discount: 0, roundOff: 0,
            // read-only: the bill rows this advance is adjusted on
            items: isCopy ? [] : (d.items || []).map((it, i) => ({
              ...it, pvItemId: null, slNo: i + 1,
              bookedAmount: Number(it.bookedAmount || 0), paidAmount: Number(it.paidAmount || 0),
              advanceAmount: Number(it.advanceAmount || 0), balanceAmount: Number(it.balanceAmount || 0),
              currentAmount: Number(it.currentAmount || 0),
            })),
            gstLines: isCopy ? [] : (d.gstLines || []).map((l) => ({
              ...l, isSelected: true,
              bookedAmount: Number(l.bookedAmount || 0), paidAmount: Number(l.paidAmount || 0),
              advanceAmount: Number(l.advanceAmount || 0), balanceAmount: Number(l.balanceAmount || 0),
              currentAmount: Number(l.currentAmount || 0),
            })),
          });
          setAdvBreakdownType(isCopy ? null : (d.breakdownType || null));
          if (isCopy) {
            setVendorName("");
            copyLoadedToast(d.receiptNo);
            return;
          }
          setAdvanceInfo({
            prNo:       d.paymentRequestNo,
            netPayable: Number(d.requestNetPayable || 0),
            paidOther:  Number(d.requestPaidOther || 0),
            balance:    Number(d.requestBalance || 0),
            workflowStatus: d.workflowStatus,
            adjusted:    Number(d.advanceAdjusted || 0),
            outstanding: Number(d.advanceOutstanding || 0),
            adjustType:  d.adjustType || null,
            adjustments: d.adjustments || [],
          });
          if (d.receiptNo) setErpPaymentNo(d.receiptNo);
          if (d.receiptUuid && onUuid) onUuid(d.receiptUuid);
          const locked = d.workflowStatus && !["Draft", "Reback"].includes(d.workflowStatus);
          setIsSubmitted(locked);
          setAllowSubmit(!locked);
          setIsEditing(false);
          return;
        }

        if (isLoadedVoucher) {
          // Voucher payment load
          setSelectedVouchers(d.entries?.length ? d.entries : [{ id: d.journalEntryId, voucherNo: d.voucherNo }]);

          // Build unique JE ids from items
          const jeIdsFromItems = [...new Set((d.items || []).map((it) => it.journalEntryId).filter(Boolean))];
          const resolvedJeIds = jeIdsFromItems.length ? jeIdsFromItems : (d.journalEntryId ? [d.journalEntryId] : []);

          setFundHeadLabel(d.fundHead || "");
          if (!isCopy) setFundSplit((d.fundHeadSplit || []).length > 1 ? d.fundHeadSplit : []);
          reset({
            paymentDate:     d.paymentDate    || "",
            paymentType:     "voucher",
            purchaseBillId:  null,
            purchaseBillIds: [],
            journalEntryId:  d.journalEntryId || null,
            journalEntryIds: resolvedJeIds,
            vendorId:        d.vendorId       || null,
            paymentMode:     d.paymentMode    || "Bank",
            cashAcId:        d.cashAcId       || null,
            bankAcId:        d.bankAcId       || null,
            fundHeadId:        d.fundHeadId || null,
            utrVoucherNo:    d.utrVoucherNo   || "",
            paymentRemarks:  d.paymentRemarks || "",
            discount:        Number(d.discount  || 0),
            roundOff:        Number(d.roundOff  || 0),
            items: (d.items || []).map((it, i) => ({
              pvItemId:       isCopy ? null : it.id ?? null,
              pbItemId:       null,
              jeLineId:       it.jeLineId       ?? null,
              journalEntryId: it.journalEntryId ?? null,
              voucherNo:      it.voucherNo      || "",
              entryDate:      it.entryDate      || "",
              purchaseBillNo: "", brrNo: "", brrDate: "", orderNo: "",
              slNo: i + 1, ccCode: it.ccCode || "", ccName: it.ccName || "", description: it.description || "",
              bookedAmount: Number(it.bookedAmount || 0), paidAmount: Number(it.paidAmount || 0),
              advanceAmount: Number(it.advanceAmount || 0),
              balanceAmount: Number(it.balanceAmount || 0), currentAmount: Number(it.currentAmount || 0),
            })),
            gstLines: [],
          });

          if (!isCopy) {
            const no = d.receiptNo;
            if (no) setErpPaymentNo(no);
            const uuid = d.receiptUuid;
            if (uuid && onUuid) onUuid(uuid);
            const locked = d.workflowStatus && !["Draft", "Reback"].includes(d.workflowStatus);
            setIsSubmitted(locked);
            setAllowSubmit(!locked);
            setIsEditing(false);
          } else {
            copyLoadedToast(d.receiptNo);
          }
          return;
        }

        // ── Bill payment load ──────────────────────────────────────
        // Collect unique bill ids from items (multi-bill support)
        const billIdsFromItems = [...new Set((d.items || []).map((it) => it.purchaseBillId).filter(Boolean))];
        const resolvedBillIds = billIdsFromItems.length ? billIdsFromItems : (d.purchaseBillId ? [d.purchaseBillId] : []);

        setFundHeadLabel(d.fundHead || "");
          if (!isCopy) setFundSplit((d.fundHeadSplit || []).length > 1 ? d.fundHeadSplit : []);
        reset({
          paymentDate:       d.paymentDate    || "",
          paymentType:       "bill",
          purchaseBillId:    d.purchaseBillId || null,
          purchaseBillIds:   resolvedBillIds,
          journalEntryId:    null,
          journalEntryIds:   [],
          vendorId:          d.vendorId       || null,
          paymentMode:       d.paymentMode    || "Bank",
          cashAcId:          d.cashAcId       || null,
          bankAcId:          d.bankAcId       || null,
          fundHeadId:          d.fundHeadId || null,
          utrVoucherNo:      d.utrVoucherNo   || "",
          paymentRemarks:    d.paymentRemarks || "",
          discount:          Number(d.discount  || 0),
          roundOff:          Number(d.roundOff  || 0),
          items: (d.items || []).map((it, i) => ({
            pvItemId:       isCopy ? null : it.id ?? null,
            pbItemId:       it.pbItemId       ?? null,
            jeLineId:       null,
            journalEntryId: null,
            voucherNo:      "", entryDate:      "",
            purchaseBillId: it.purchaseBillId ?? null,
            purchaseBillNo: it.purchaseBillNo || "",
            brrNo:          it.brrNo          || "",
            brrDate:        it.brrDate        || "",
            orderNo:        it.orderNo        || "",
            slNo: i + 1, ccCode: it.ccCode || "", ccName: it.ccName || "", description: it.description || "",
            bookedAmount: Number(it.bookedAmount || 0), paidAmount: Number(it.paidAmount || 0),
              advanceAmount: Number(it.advanceAmount || 0),
            balanceAmount: Number(it.balanceAmount || 0), currentAmount: Number(it.currentAmount || 0),
          })),
          gstLines: (d.gstLines || []).map((l) => ({
            gstType:        l.gstType        || "",
            purchaseBillId: l.purchaseBillId ?? null,
            purchaseBillNo: l.purchaseBillNo || "",
            orderNo:        l.orderNo        || "",
            brrNo:          l.brrNo          || "",
            brrDate:        l.brrDate        || "",
            ccCode: l.ccCode || "", ccName: l.ccName || "",
            percent: Number(l.percent || 0),
            bookedAmount: Number(l.bookedAmount || 0), paidAmount: Number(l.paidAmount || 0),
            advanceAmount: Number(l.advanceAmount || 0),
            balanceAmount: Number(l.balanceAmount || 0), currentAmount: Number(l.currentAmount || 0),
            isSelected: !!l.isSelected,
          })),
        });

        if (isCopy) {
          copyLoadedToast(d.receiptNo);
          return;
        }

        const no = d.receiptNo;
        if (no) setErpPaymentNo(no);
        const uuid = d.receiptUuid;
        if (uuid && onUuid) onUuid(uuid);

        const locked = d.workflowStatus && !["Draft", "Reback"].includes(d.workflowStatus);
        setIsSubmitted(locked);
        setAllowSubmit(!locked);
        setIsEditing(false);
      })
      .catch(() => toast.error("Failed to load payment details"));
  }, [copyFromId, paymentId, mode, reloadKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Journal entry (CR = bank/cash, DR = vendor) ───────────────────
  const journalEntries = useMemo(() => {
    if (!paymentAcCode) return [];
    return [{ ccCode: paymentAcCode, ccName: paymentAcName || paymentAcCode, amount: totalInvoice, isSelected: true, toggleable: false }];
  }, [paymentAcName, paymentAcCode, totalInvoice]);

  // ── Bill picker confirm ───────────────────────────────────────────
  const handleBillConfirm = useCallback((bills) => {
    const ids = bills.map((b) => b.id);
    setValue("purchaseBillIds", ids, { shouldDirty: true });
    setValue("purchaseBillId", ids[0] ?? null, { shouldDirty: false });
    setPickerOpen(false);
  }, [setValue]);

  // ── Voucher picker confirm ────────────────────────────────────────
  const handleVoucherConfirm = useCallback((vouchers) => {
    const ids = vouchers.map((v) => v.id);
    setValue("journalEntryIds", ids, { shouldDirty: true });
    setValue("journalEntryId", ids[0] ?? null, { shouldDirty: false });
    setVoucherPickerOpen(false);
  }, [setValue]);

  // ── Payment type toggle ───────────────────────────────────────────
  const handlePaymentTypeChange = useCallback((type) => {
    setValue("paymentType", type, { shouldDirty: true });
    // Clear both bill and voucher selections on type switch
    setValue("purchaseBillId",  null, { shouldDirty: true });
    setValue("purchaseBillIds", [],   { shouldDirty: true });
    setValue("journalEntryId",  null, { shouldDirty: true });
    setValue("journalEntryIds", [],   { shouldDirty: true });
    setValue("paymentRequestId", null, { shouldDirty: true });
    setValue("advanceAmount",   0,    { shouldDirty: true });
    if (type === "advance") { setValue("vendorId", null); setVendorName(""); }
    setAdvanceInfo(null);
    replaceItems([]);
    replaceGst([]);
    setSelectedBills([]); setBrrDate(""); setVendorBillNo(""); setVendorBillDate("");
    setSelectedVouchers([]);
  }, [setValue, replaceItems, replaceGst]);

  // Clear bill/items when vendor changes (unless auto-set from bill load)
  const prevVendorId = useRef(vendorId);
  useEffect(() => {
    if (skipClearOnVendorChange.current) {
      skipClearOnVendorChange.current = false;
      prevVendorId.current = vendorId;
      return;
    }
    if (prevVendorId.current !== vendorId && mode === "create") {
      setValue("purchaseBillId",  null, { shouldDirty: true });
      setValue("purchaseBillIds", [],   { shouldDirty: true });
      setValue("journalEntryId",  null, { shouldDirty: true });
      setValue("journalEntryIds", [],   { shouldDirty: true });
      replaceItems([]);
      replaceGst([]);
      setSelectedBills([]); setBrrDate(""); setVendorBillNo(""); setVendorBillDate("");
      setSelectedVouchers([]);
    }
    prevVendorId.current = vendorId;
  }, [vendorId]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Save Draft ────────────────────────────────────────────────────
  const onSave = async (v) => {
    if (txnMismatch) {
      toast.error(`Payment amount ${formatAmount(totalInvoice)} is more than the ${formatAmount(txnAvailable(activeTxn))} available on the bank DR line`);
      return;
    }
    const bankTxnId = activeTxn ? activeTxn.id : "";
    const splitPayload = fundSplit.length > 1 ? fundSplit.map((r) => ({ headId: r.headId, amount: Number(r.amount) })) : [];
    if (fundSplit.length > 1) {
      const sum = fundSplit.reduce((t, r) => t + Number(r.amount || 0), 0);
      if (Math.abs(sum - totalInvoice) > 0.005) {
        toast.error(`Fund head split adds up to ${formatAmount(sum)} but the payment is ${formatAmount(totalInvoice)} — open the fund head and fix the split`);
        return;
      }
    }
    if ((v.paymentType || "bill") === "advance") {
      if (!v.paymentRequestId) { toast.error("Select the Advance Payment Request"); return; }
      const amt = Number(v.advanceAmount || 0);
      if (amt <= 0) { toast.error("Advance amount must be greater than 0"); return; }
      if (advanceInfo && amt > Number(advanceInfo.balance || 0)) {
        toast.error(`Amount exceeds the request balance ₹${formatAmount(advanceInfo.balance)}`); return;
      }
      const EPA = API_ENDPOINTS.FINANCE.BILL_PAYMENT;
      try {
        const res = await apiRequest({
          url:    mode === "create" ? EPA.CREATE : `${EPA.EDIT}${paymentId}`,
          method: mode === "create" ? "POST" : "PUT",
          data: {
            projectCode,
            paymentType:      "advance",
            paymentRequestId: v.paymentRequestId,
            amount:           amt,
            paymentDate:      v.paymentDate,
            paymentMode:      v.paymentMode,
            cashAcId:         v.paymentMode === "Cash" ? (v.cashAcId || null) : null,
            bankAcId:         v.paymentMode === "Bank" ? (v.bankAcId || null) : null,
            fundHeadId:         v.fundHeadId || null,
            fundHeadSplit:     splitPayload,
            utrVoucherNo:     v.utrVoucherNo   || "",
            paymentRemarks:   v.paymentRemarks || "",
            bankTxnId,
          },
        });
        toast.success(mode === "create" ? "Advance payment saved as draft" : "Advance payment updated");
        { const saved = activeTxn ? { ...activeTxn, mine: true } : null; setInitialTxn(saved); setLinkedTxn(saved); }
        setAllowSubmit(true);
        setIsEditing(false);
        onAfterSubmit?.();
        if (res?.data?.receiptUuid && onUuid) onUuid(res.data.receiptUuid);
        if (mode === "create" && res.data?.id) {
          setTimeout(() => router.push(`/finance-management/account/payment/${res.data.id}`), 400);
        }
      } catch (err) {
        toast.error(err?.message || "Failed to save");
      }
      return;
    }
    if (billAdvance > 0 && totalInvoice > billAfterAdvance + 0.005) {
      toast.error(`Amount exceeds the bill balance ₹${formatAmount(billAfterAdvance)} after advance ₹${formatAmount(billAdvance)}`);
      return;
    }
    for (let i = 0; i < v.items.length; i++) {
      if (Number(v.items[i].currentAmount) > Number(v.items[i].balanceAmount)) {
        toast.error(`Row ${i + 1}: amount exceeds balance`); return;
      }
    }
    for (let i = 0; i < v.gstLines.length; i++) {
      const l = v.gstLines[i];
      if (l.isSelected && Number(l.currentAmount) > Number(l.balanceAmount)) {
        toast.error(`GST row ${i + 1}: amount exceeds balance`); return;
      }
    }

    const EP = API_ENDPOINTS.FINANCE.BILL_PAYMENT;
    const url    = mode === "create" ? EP.CREATE : `${EP.EDIT}${paymentId}`;
    const method = mode === "create" ? "POST"    : "PUT";

    const pType = v.paymentType || "bill";
    let payload;

    if (pType === "voucher") {
      const jeIds = (v.journalEntryIds || []).length ? v.journalEntryIds : (v.journalEntryId ? [v.journalEntryId] : []);
      payload = {
        projectCode,
        paymentType:       "voucher",
        paymentDate:       v.paymentDate,
        journalEntryId:    jeIds[0] || null,
        journalEntryIds:   jeIds,
        vendorId:          v.vendorId       || null,
        paymentMode:       v.paymentMode,
        cashAcId:          v.paymentMode === "Cash" ? (v.cashAcId || null) : null,
        bankAcId:          v.paymentMode === "Bank" ? (v.bankAcId || null) : null,
        fundHeadId:          v.fundHeadId || null,
        fundHeadSplit:     splitPayload,
        utrVoucherNo:      v.utrVoucherNo   || "",
        paymentRemarks:    v.paymentRemarks || "",
        bankTxnId,
        discount:          Number(v.discount  || 0),
        roundOff:          Number(v.roundOff  || 0),
        items: v.items.map((it) => ({
          ...(it.jeLineId ? { jeLineId: it.jeLineId } : {}),
          slNo: it.slNo, ccCode: it.ccCode, ccName: it.ccName,
          bookedAmount: Number(it.bookedAmount || 0), currentAmount: Number(it.currentAmount || 0),
        })),
        gstLines: [],
      };
    } else {
      const billIds = (v.purchaseBillIds || []).length ? v.purchaseBillIds : (v.purchaseBillId ? [v.purchaseBillId] : []);
      payload = {
        projectCode,
        paymentType:     "bill",
        paymentDate:     v.paymentDate,
        purchaseBillId:  billIds[0] || null,
        purchaseBillIds: billIds,
        vendorId:        v.vendorId       || null,
        paymentMode:     v.paymentMode,
        cashAcId:        v.paymentMode === "Cash" ? (v.cashAcId || null) : null,
        bankAcId:        v.paymentMode === "Bank" ? (v.bankAcId || null) : null,
        fundHeadId:        v.fundHeadId || null,
        fundHeadSplit:     splitPayload,
        utrVoucherNo:    v.utrVoucherNo   || "",
        paymentRemarks:  v.paymentRemarks || "",
        bankTxnId,
        discount:        Number(v.discount  || 0),
        roundOff:        Number(v.roundOff  || 0),
        items: v.items.map((it) => ({
          ...(it.pbItemId       ? { pbItemId:       it.pbItemId       } : {}),
          ...(it.purchaseBillId ? { purchaseBillId: it.purchaseBillId } : {}),
          slNo: it.slNo, ccCode: it.ccCode, ccName: it.ccName,
          bookedAmount: Number(it.bookedAmount || 0), currentAmount: Number(it.currentAmount || 0),
        })),
        gstLines: v.gstLines.map((l) => ({
          gstType: l.gstType, ccCode: l.ccCode, ccName: l.ccName,
          bookedAmount: Number(l.bookedAmount || 0), currentAmount: Number(l.currentAmount || 0),
          isSelected: !!l.isSelected,
        })),
      };
    }

    try {
      const res = await apiRequest({ url, method, data: payload });
      toast.success(mode === "create" ? "Payment saved as draft" : "Payment updated");
      { const saved = activeTxn ? { ...activeTxn, mine: true } : null; setInitialTxn(saved); setLinkedTxn(saved); }
      setAllowSubmit(true);
      setIsEditing(false);
      onAfterSubmit?.();
      const uuid = res?.data?.receiptUuid;
      if (uuid && onUuid) onUuid(uuid);
      if (mode === "create") {
        const newId = res.data?.id;
        if (newId) setTimeout(() => router.push(`/finance-management/account/payment/${newId}`), 400);
      }
    } catch (err) {
      toast.error(err?.message || "Failed to save");
    }
  };

  // ── Submit for Approval ───────────────────────────────────────────
  const onSubmitForApproval = async () => {
    try {
      await apiRequest({ url: `${API_ENDPOINTS.FINANCE.BILL_PAYMENT.SUBMIT}${paymentId}`, method: "POST" });
      toast.success("Payment submitted for approval");
      setIsSubmitted(true);
      setAllowSubmit(false);
      onAfterSubmit?.();
    } catch (err) {
      toast.error(err?.message || "Failed to submit");
    }
  };

  // opened from Bank Statements › Map (?bankTxnId=…) → attach that DR line
  useEffect(() => {
    if (mode !== "create") return;
    const id = new URLSearchParams(window.location.search).get("bankTxnId");
    if (!id) return;
    apiRequest({ url: `${API_ENDPOINTS.FINANCE.BANK_STATEMENT.TXN_HISTORY}${id}`, method: "GET" })
      .then((r) => {
        const t = r.data;
        if (!t) return;
        if (t.type !== "DR") { toast.error("Only a DR (outgoing) bank line can become a payment"); return; }
        if (t.site && t.site !== projectCode) { toast.error(`This bank line belongs to site ${t.site} — switch to that project first`); return; }
        if (!(Number(t.available) > 0)) { toast.error("This bank line is already fully mapped"); return; }
        setValue("paymentMode", "Bank");
        setValue("bankAcId", t.bankAccountId);
        applyBankTxn(t);
        toast.info("Bank line attached — now choose the bills / voucher; the payment total can't be more than the line's available amount");
      })
      .catch((e) => toast.error(e?.message || "Could not load the bank line"));
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  // selected bank DR line → fill UTR + date (and the amount of an advance)
  const applyBankTxn = (t) => {
    setLinkedTxn(t);
    setBankPickerOpen(false);
    if (!watch("utrVoucherNo")) setValue("utrVoucherNo", (t.refNo || t.desc || "").slice(0, 200), { shouldDirty: true });
    if (t.date) setValue("paymentDate", t.date, { shouldDirty: true });
    if (isAdvance) setValue("advanceAmount", txnAvailable(t), { shouldDirty: true });
    if (!isAdvance && txnOver(totalInvoice, t))
      toast.warning(`Only ${formatAmount(txnAvailable(t))} is available on this bank line but the payment is ${formatAmount(totalInvoice)} — reduce it to save`);
    else toast.success(`Mapped bank line: ${formatAmount(txnAvailable(t))} available on ${String(t.date).split("-").reverse().join("-")}`);
  };

  const handleEdit = () => {
    if (isEditing) { reset(); setLinkedTxn(initialTxn); setIsEditing(false); }
    else setIsEditing(true);
  };

  // ── Render ────────────────────────────────────────────────────────
  return (
    <div className="p-3">
      <button
        type="button"
        onClick={() => setSidebarOpen((o) => !o)}
        title={sidebarOpen ? "Hide left panel (Alt+P)" : "Show left panel (Alt+P)"}
        className="mb-2 erp-split-toggle p-1 rounded hover:bg-gray-100 text-gray-500 transition"
        data-shortcut="panel"
      >
        {sidebarOpen ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
      </button>

      <div className="erp-split-row flex flex-col gap-3">

        {/* ── LEFT PANEL ───────────────────────────────────────────── */}
        <div className={`w-full erp-split-panel space-y-2 ${!sidebarOpen ? "erp-split-closed" : ""}`} style={{ "--erp-panel-w": "380px" }}>

          <PMSection title="PAYMENT DETAILS:">
            <PMFormRow label="Payment Voucher No" labelWidth="sm:w-[160px] sm:min-w-[160px]">
              <PMInput value={erpPaymentNo || "[Auto]"} disabled readOnly />
            </PMFormRow>
            <PMFormRow label="Payment Date" required={!disabled} labelWidth="sm:w-[160px] sm:min-w-[160px]">
              <PMDateInput {...register("paymentDate")} disabled={disabled} hasError={errors.paymentDate} className="max-w-[200px]" />
            </PMFormRow>
            <PMFormRow label="Payment Type" labelWidth="sm:w-[160px] sm:min-w-[160px]">
              <div className="flex items-center gap-0 border border-gray-200 rounded-sm overflow-hidden text-[11px]">
                {["bill", "voucher", "advance"].map((type) => (
                  <button
                    key={type}
                    type="button"
                    disabled={disabled}
                    onClick={() => !disabled && handlePaymentTypeChange(type)}
                    className={`px-3 py-1 font-medium transition capitalize ${
                      paymentType === type
                        ? "bg-[#3b6ea5] text-white"
                        : "bg-white text-gray-500 hover:bg-gray-50"
                    } ${disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer"}`}
                  >
                    {type === "bill" ? "Bill" : type === "voucher" ? "Voucher" : "Advance"}
                  </button>
                ))}
              </div>
            </PMFormRow>
          </PMSection>

          <PMSection title={isAdvance ? "ADVANCE REFERENCE:" : isVoucher ? "VOUCHER REFERENCE:" : "BILL REFERENCE:"}>
            {isAdvance && (
              <PMFormRow label="Advance PR No" required={!disabled} labelWidth="sm:w-[160px] sm:min-w-[160px]">
                {disabled || mode !== "create" ? (
                  <PMInput value={advanceInfo?.prNo || ""} disabled readOnly placeholder="[Advance Payment Request]" />
                ) : (
                  <SearchableSelect
                    options={advanceOpts}
                    value={paymentRequestId ? String(paymentRequestId) : ""}
                    onChange={(val) => applyAdvance(advanceOpts.find((p) => String(p.id) === String(val)) || null)}
                    placeholder={advanceOpts.length ? "Select approved Advance Payment Request" : "No approved advance with balance"}
                    labelKey="label"
                    valueKey="id"
                    searchKeys={["prNo", "partyName"]}
                  />
                )}
              </PMFormRow>
            )}
            <PMFormRow label="Party (Creditor)" labelWidth="sm:w-[160px] sm:min-w-[160px]">
              <div className="flex items-center gap-1.5 w-full">
              <div className="flex-1 min-w-0">
              <Controller name="vendorId" control={control} render={({ field }) => (
                <SearchableSelect
                  options={vendorList}
                  value={field.value ? String(field.value) : ""}
                  disabled={disabled || isAdvance}
                  onChange={(v) => {
                    field.onChange(v ? Number(v) : null);
                    const sel = vendorList.find((x) => String(x.ledgerId) === String(v));
                    setVendorName(sel?.ledgerName || "");
                  }}
                  placeholder="Select Creditor"
                  labelKey="ledgerName"
                  valueKey="ledgerId"
                  searchKeys={["ledgerName"]}
                />
              )} />
              </div>
              <HistorySuggestButton
                context="vendor_summary"
                required={["vendorId"]}
                params={{ vendorId, projectCode }}
                title="This party's recent bills, payments and order decisions (Ctrl+Q)"
              />
              </div>
            </PMFormRow>

            {isAdvance ? (
              <>
                <PMFormRow label="Request Net Payable" labelWidth="sm:w-[160px] sm:min-w-[160px]">
                  <PMInput value={advanceInfo ? formatAmount(advanceInfo.netPayable) : ""} disabled readOnly placeholder="[From Payment Request]" />
                </PMFormRow>
                <PMFormRow label="Paid / In Progress" labelWidth="sm:w-[160px] sm:min-w-[160px]">
                  <PMInput value={advanceInfo ? formatAmount(advanceInfo.paidOther) : ""} disabled readOnly placeholder="[Other payments]" />
                </PMFormRow>
                <PMFormRow label="Balance To Pay" labelWidth="sm:w-[160px] sm:min-w-[160px]">
                  <PMInput value={advanceInfo ? formatAmount(advanceInfo.balance) : ""} disabled readOnly className="font-semibold" />
                </PMFormRow>
                {advanceInfo?.workflowStatus && (
                  <PMFormRow label="Adjusted / Outstanding" labelWidth="sm:w-[160px] sm:min-w-[160px]">
                    <PMInput disabled readOnly
                      value={`${formatAmount(advanceInfo.adjusted)} adjusted · ${formatAmount(advanceInfo.outstanding)} outstanding`} />
                  </PMFormRow>
                )}
                <PMFormRow label="Advance Amount" required={!disabled} labelWidth="sm:w-[160px] sm:min-w-[160px]">
                  <div className="flex-1">
                    <PMInput type="number" step="0.01" min="0" {...register("advanceAmount")} disabled={disabled}
                      hasError={advanceExceeds} />
                    {!disabled && (
                      <p className="text-[10px] text-gray-500 mt-0.5">
                        Amount only. Once approved it sits in the Vendor Advance Register; adjust it against bills (product-wise) from here or from the Payment Request.
                      </p>
                    )}
                    {advanceExceeds && !disabled && (
                      <p className="text-[11px] text-red-500 mt-0.5">Exceeds balance ₹{formatAmount(advanceInfo.balance)}</p>
                    )}
                  </div>
                </PMFormRow>
              </>
            ) : isVoucher ? (
              <>
                <PMFormRow label="Voucher(s)" required={!disabled} labelWidth="sm:w-[160px] sm:min-w-[160px]">
                  <div className="flex items-start gap-1.5 flex-1">
                    <div className="flex-1 min-h-[28px] flex flex-wrap gap-1 px-2 py-1 border border-gray-200 rounded-sm bg-gray-50 text-[11px]">
                      {selectedVouchers.length > 0 ? (
                        selectedVouchers.map((v) => (
                          <span key={v.id} className="bg-[#f0fdf4] text-[#166534] border border-[#bbf7d0] px-1.5 py-0.5 rounded font-medium">
                            {v.voucherNo || `#${v.id}`}
                          </span>
                        ))
                      ) : (
                        <span className="text-gray-400 italic">Click icon to select voucher(s)</span>
                      )}
                    </div>
                    {!disabled && (
                      <button
                        type="button"
                        onClick={() => setVoucherPickerOpen(true)}
                        title="Select Journal Voucher(s)"
                        className="p-1.5 rounded border border-[#166534] text-[#166534] hover:bg-[#166534] hover:text-white transition shrink-0 mt-0.5"
                      >
                        <FileText size={14} />
                      </button>
                    )}
                  </div>
                </PMFormRow>
              </>
            ) : (
              <>
                <PMFormRow label="PR No(s)" required={!disabled} labelWidth="sm:w-[160px] sm:min-w-[160px]">
                  <div className="flex items-start gap-1.5 flex-1">
                    <div className="flex-1 min-h-[28px] flex flex-wrap gap-1 px-2 py-1 border border-gray-200 rounded-sm bg-gray-50 text-[11px]">
                      {selectedBills.length > 0 ? (
                        selectedBills.map((b) => (
                          <span key={b.id ?? b.purchaseBillNo} className="bg-[#dbeafe] text-[#1c3a5e] px-1.5 py-0.5 rounded font-medium">
                            {b.purchaseBillNo || `#${b.id}`}
                          </span>
                        ))
                      ) : (
                        <span className="text-gray-400 italic">Click icon to select bill(s)</span>
                      )}
                    </div>
                    {!disabled && (
                      <button
                        type="button"
                        onClick={() => setPickerOpen(true)}
                        title="Select Purchase Bill(s)"
                        className="p-1.5 rounded border border-[#3b6ea5] text-[#3b6ea5] hover:bg-[#3b6ea5] hover:text-white transition shrink-0 mt-0.5"
                      >
                        <FileText size={14} />
                      </button>
                    )}
                  </div>
                </PMFormRow>

                <PMFormRow label="BRR Date" labelWidth="sm:w-[160px] sm:min-w-[160px]">
                  <PMInput value={brrDate ? getfmtDisplaydate(brrDate) : ""} disabled readOnly placeholder="[From Purchase Bill]" className="max-w-[200px]" />
                </PMFormRow>

                <PMFormRow label="Vendor Bill No" labelWidth="sm:w-[160px] sm:min-w-[160px]">
                  <PMInput value={vendorBillNo} disabled readOnly placeholder="[From Purchase Bill]" />
                </PMFormRow>

                <PMFormRow label="Vendor Bill Date" labelWidth="sm:w-[160px] sm:min-w-[160px]">
                  <PMInput value={vendorBillDate ? getfmtDisplaydate(vendorBillDate) : ""} disabled readOnly placeholder="[From Purchase Bill]" className="max-w-[200px]" />
                </PMFormRow>
                {billAdvance > 0 && (
                  <PMFormRow label="Advance Adjusted" labelWidth="sm:w-[160px] sm:min-w-[160px]">
                    <div className="flex-1 text-[11px] text-purple-700 bg-purple-50 border border-purple-200 rounded-sm px-2 py-1">
                      ₹{formatAmount(billAdvance)} advance adjusted on this bill — pay at most ₹{formatAmount(billAfterAdvance)}
                    </div>
                  </PMFormRow>
                )}
                {noticeBillId && billNotice && billNotice.outstanding > 0 && billNotice.billApproved && billNotice.openBalance > 0 && (
                  <PMFormRow label="Vendor Advance" labelWidth="sm:w-[160px] sm:min-w-[160px]">
                    <div className="flex-1 flex flex-wrap items-center gap-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-300 rounded-sm px-2 py-1">
                      <span>
                        {vendorName || "This vendor"} has ₹{formatAmount(billNotice.outstanding)} outstanding advance
                        ({billNotice.advances.map((a) => a.prNo).join(", ")}).
                      </span>
                      {!isViewMode && (
                        <button type="button" onClick={() => setBillAdjustOpen(true)}
                          className="px-2 py-0.5 rounded-sm bg-amber-600 text-white hover:bg-amber-700">
                          Adjust against {selectedBills[0]?.purchaseBillNo || "this bill"}
                        </button>
                      )}
                    </div>
                  </PMFormRow>
                )}
              </>
            )}
          </PMSection>

          <PMSection title="PAYMENT MODE:">
            <PMFormRow label="Mode" required={!disabled} labelWidth="sm:w-[160px] sm:min-w-[160px]">
              <Controller name="paymentMode" control={control} render={({ field }) => (
                <SearchableSelect
                  options={[{ label: "Bank", value: "Bank" }, { label: "Cash", value: "Cash" }]}
                  value={field.value || ""}
                  disabled={disabled}
                  onChange={(v) => { field.onChange(v); setValue("cashAcId", null); setValue("bankAcId", null); setPaymentAcName(""); setPaymentAcCode(""); }}
                  placeholder="Cash / Bank"
                  labelKey="label"
                  valueKey="value"
                  searchKeys={["label"]}
                />
              )} />
            </PMFormRow>

            {paymentMode === "Cash" && (
              <PMFormRow label="Cash A/c" required={!disabled} labelWidth="sm:w-[160px] sm:min-w-[160px]">
                <div className="flex-1">
                  <Controller name="cashAcId" control={control} render={({ field }) => (
                    <SearchableSelect
                      options={cashOpts}
                      value={field.value ? String(field.value) : ""}
                      disabled={disabled}
                      onChange={(v) => field.onChange(v ? Number(v) : null)}
                      placeholder="Select Cash Account"
                      labelKey="displayLabel"
                      valueKey="id"
                      searchKeys={["displayLabel", "bankCode"]}
                      hasError={!!errors.cashAcId}
                    />
                  )} />
                  {errors.cashAcId && (
                    <p className="text-[11px] text-red-500 mt-0.5">{errors.cashAcId.message}</p>
                  )}
                </div>
              </PMFormRow>
            )}

            {paymentMode === "Bank" && (
              <PMFormRow label="Bank A/c" required={!disabled} labelWidth="sm:w-[160px] sm:min-w-[160px]">
                <div className="flex-1">
                  <Controller name="bankAcId" control={control} render={({ field }) => (
                    <SearchableSelect
                      options={bankOpts}
                      value={field.value ? String(field.value) : ""}
                      disabled={disabled}
                      onChange={(v) => field.onChange(v ? Number(v) : null)}
                      placeholder="Select Bank Account"
                      labelKey="displayLabel"
                      valueKey="id"
                      searchKeys={["displayLabel", "bankCode"]}
                      hasError={!!errors.bankAcId}
                    />
                  )} />
                  {errors.bankAcId && (
                    <p className="text-[11px] text-red-500 mt-0.5">{errors.bankAcId.message}</p>
                  )}
                </div>
              </PMFormRow>
            )}

            {paymentMode === "Bank" && (
              <PMFormRow label="Bank Statement" labelWidth="sm:w-[160px] sm:min-w-[160px]">
                <div className="flex-1 space-y-1.5">
                  {activeTxn ? (
                    <BankTxnChip
                      txn={activeTxn}
                      total={totalInvoice}
                      docId={mode === "create" ? null : paymentId}
                      docType="payment"
                      onRemove={!disabled ? () => { setLinkedTxn(null); toast.info("Bank transaction unlinked"); } : undefined}
                    />
                  ) : (
                    <div className="text-[11.5px] text-gray-500">
                      Optional: pick the imported DR (outgoing) line of site {projectCode}. It fills the UTR and date; one line can be split across several payments and dockets. Reconciled when you save.
                    </div>
                  )}
                  {!disabled && (
                    <button type="button" onClick={() => {
                        if (!watchBankAcId) { toast.error("Select the Bank A/c first"); return; }
                        setBankPickerOpen(true);
                      }}
                      className="h-7 px-3 rounded-sm border border-[#6d9dc5] bg-[#9fc5e8] text-[12px] font-medium hover:brightness-95">
                      {activeTxn ? "Change Transaction" : "Fetch Bank Transactions"}
                    </button>
                  )}
                </div>
              </PMFormRow>
            )}

            <PMFormRow label="Fund Head" labelWidth="sm:w-[160px] sm:min-w-[160px]">
              <Controller name="fundHeadId" control={control} render={({ field }) => (
                <FundHeadPicker
                  direction="out"
                  bankCashId={paymentMode === "Cash" ? watch("cashAcId") : watch("bankAcId")}
                  bankLabel={(paymentMode === "Cash" ? cashOpts : bankOpts).find((a) => String(a.id) === String(paymentMode === "Cash" ? watch("cashAcId") : watch("bankAcId")))?.displayLabel}
                  amount={totalInvoice}
                  value={field.value}
                  valueLabel={fundHeadLabel}
                  onChange={(id, path) => { field.onChange(id); setFundHeadLabel(path || ""); }}
                  split={fundSplit}
                  onSplitChange={setFundSplit}
                  disabled={disabled}
                  projectCode={projectCode}
                  lockedDoc={mode !== "create" && paymentId ? { sourceType: "bill_payment", sourceId: Number(paymentId) } : undefined}
                  error={errors.fundHeadId?.message}
                />
              )} />
            </PMFormRow>

            <PMFormRow label="UTR / Voucher No." labelWidth="sm:w-[160px] sm:min-w-[160px]">
              <PMInput {...register("utrVoucherNo")} disabled={disabled} placeholder="Enter UTR / Voucher No." />
            </PMFormRow>
          </PMSection>

          <PMSection title="OTHER:">
            <PMFormRow label="Remarks" labelWidth="sm:w-[160px] sm:min-w-[160px]" className="sm:items-start">
              <Controller name="paymentRemarks" control={control} render={({ field }) => (
                <PMTextarea
                  value={field.value || ""}
                  onChange={field.onChange}
                  disabled={disabled}
                  placeholder="Payment remarks"
                  rows={3}
                  maxRows={6}
                  className="flex-1 w-full"
                />
              )} />
            </PMFormRow>
          </PMSection>
        </div>

        {/* ── RIGHT PANEL ──────────────────────────────────────────── */}
        <div className="flex-1 min-w-0 space-y-2">

          {/* Accounting Journal — DR: Creditor, CR: Bank/Cash */}
          <AccountingJournalTable
            debtorName={vendorName || "—"}
            entries={journalEntries}
            totalDr={totalInvoice}
            totalCr={totalInvoice}
            disabled={disabled}
            creditorMode={false}
            emptyText="Select a party and bank/cash account to generate accounting entries"
          />

          {/* Advance: bill-wise view of where it is adjusted (read-only) */}
          {isAdvance && advBreakdownType && itemFields.length > 0 && (
            <div>
              <PaymentBreakdownTable
                paymentType={advBreakdownType}
                itemFields={itemFields}
                gstFields={gstFields}
                watchedItems={watchedItems}
                watchedGst={watchedGst}
                register={register}
                disabled
              />
              <p className="text-[10px] text-gray-500 mt-1 px-1">
                Bill-wise rows this advance ({advanceInfo?.prNo}) is adjusted on. Current = adjusted by this advance;
                Paid includes other advances (incl. adv). Change it with Adjust / Cancel below.
              </p>
            </div>
          )}
          {isAdvance ? (
            <div className="rounded-sm border border-gray-300 overflow-hidden w-full sm:max-w-[360px] ml-auto">
              <div className="flex items-stretch">
                <div className="flex-1 px-3 py-[7px] text-[13px] font-semibold bg-[#D5DBE6]">Advance Payment</div>
                <div className="px-3 py-[7px] text-[13px] font-semibold text-right min-w-[130px]">{formatAmount(totalInvoice)}</div>
              </div>
              <div className="px-3 py-1.5 text-[10px] text-gray-500 border-t">
                Posts Dr {vendorName || "Vendor"} / Cr Bank-Cash. Adjusting it against a bill later moves it onto that bill&apos;s CCs.
              </div>
            </div>
          ) : (<>
          {/* Bill-wise / Voucher-wise Payment Breakdown */}
          <PaymentBreakdownTable
            paymentType={paymentType}
            itemFields={itemFields}
            gstFields={gstFields}
            watchedItems={watchedItems}
            watchedGst={watchedGst}
            register={register}
            disabled={disabled}
            loading={itemsLoading}
            projectCode={projectCode}
          />

          {/* Summary */}
          <AccountSummary
            basicTotal={basicTotal}
            gstTotal={gstTotal}
            totalInvoice={totalInvoice}
            register={register}
            watch={watch}
            disabled={disabled}
          />
          </>)}

          {/* Advance: adjust against bills (once the payment is approved) */}
          {isAdvance && mode !== "create" && advanceInfo?.workflowStatus === "Approved" && (
            <div className="border rounded-sm p-2">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="text-[12px] font-semibold text-gray-700 mr-auto">
                  Adjusted Against Bills — {advanceInfo.prNo}
                  <span className="font-normal text-gray-500"> · outstanding ₹{formatAmount(advanceInfo.outstanding)}</span>
                </span>
                {advanceInfo.outstanding > 0 && (
                  <button type="button" onClick={() => setAdjustOpen(true)}
                    className="px-3 py-1 text-[12px] border border-purple-600 text-purple-700 rounded-sm hover:bg-purple-50">
                    Adjust Against Bill
                  </button>
                )}
              </div>
              <AdvanceAdjustmentsTable adjustments={advanceInfo.adjustments} onChanged={() => setReloadKey((k) => k + 1)} />
            </div>
          )}

          {/* ICICI Corporate API: send an approved Bank payment to the vendor */}
          {mode !== "create" && !isCopy && paymentId && (
            <BankPayoutPanel paymentId={paymentId} onChanged={() => setReloadKey((k) => k + 1)} />
          )}

          {/* Action buttons */}
          {!isViewMode && (
            <div className="flex items-center justify-end gap-2 pt-1 flex-wrap">
              {isEditing && (
                <SaveDraftButton onClick={() => handleSubmit(onSave)()} loading={isSubmitting} disabled={isSubmitting} />
              )}
              <SaveButton
                onClick={onSubmitForApproval}
                loading={isSubmitting}
                disabled={!allowSubmit || isEditing || isSubmitted || isSubmitting || mode === "create"}
                loadingText="Submitting..."
                confirmationTitle="Submit Payment for Approval?"
                requireConfirmation
              >
                Submit
              </SaveButton>
              {mode !== "create" && !isSubmitted && (
                <EditButton onClick={handleEdit} disabled={isSubmitting}>
                  {isEditing ? "Cancel" : "Edit"}
                </EditButton>
              )}
              {mode === "edit" && !isEditing && (
                <DeleteRequestButton
                  moduleCode="BILL_PAYMENT"
                  recordId={Number(paymentId)}
                  onDeleted={() => goBack(router)}
                />
              )}
            </div>
          )}
        </div>
      </div>

      <AdvanceAdjustModal
        open={adjustOpen}
        onClose={() => setAdjustOpen(false)}
        onDone={() => { setAdjustOpen(false); setReloadKey((k) => k + 1); }}
        paymentRequestId={paymentRequestId}
      />
      <AdvanceAdjustModal
        open={billAdjustOpen}
        onClose={() => setBillAdjustOpen(false)}
        onDone={() => {
          setBillAdjustOpen(false);
          setBillNotice(null);
          loadBillsItems(purchaseBillIds);
          setNoticeKey((k) => k + 1);
        }}
        purchaseBillId={selectedBills[0]?.id}
        vendorId={vendorId}
      />

      {/* Purchase Bill Picker Modal */}
      <PurchaseBillPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onConfirm={handleBillConfirm}
        projectCode={projectCode}
        vendorId={vendorId}
        currentBillIds={purchaseBillIds}
      />

      {bankPickerOpen && (
        <BankTxnPicker
          docType="payment"
          projectCode={projectCode}
          bankCashId={watchBankAcId}
          bankLabel={bankOpts.find((a) => String(a.id) === String(watchBankAcId))?.bankCode || ""}
          kind="all"
          docId={mode === "create" ? null : paymentId}
          selectedId={activeTxn?.id}
          onClose={() => setBankPickerOpen(false)}
          onSelect={applyBankTxn}
        />
      )}

      {/* Journal Voucher Picker Modal */}
      <JournalVoucherPickerModal
        open={voucherPickerOpen}
        onClose={() => setVoucherPickerOpen(false)}
        onConfirm={handleVoucherConfirm}
        projectCode={projectCode}
        vendorId={vendorId}
        currentJeIds={journalEntryIds || []}
      />
    </div>
  );
}
