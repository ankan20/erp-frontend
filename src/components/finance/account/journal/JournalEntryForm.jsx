"use client";

import { useEffect, useState }         from "react";
import HistorySuggestButton from "@/components/common/history-suggest/HistorySuggestButton";
import { Controller, useFieldArray }   from "react-hook-form";
import { useFormWithToast as useForm } from "@/hooks/useFormWithToast";
import { z }                            from "zod";
import { zodResolver }                  from "@hookform/resolvers/zod";
import { toast }                        from "sonner";
import { useRouter }                    from "next/navigation";
import { goBack } from "@/lib/pageTrail";
import { Plus, Trash2, X, ListFilter, Link2, Unlink, Repeat } from "lucide-react";
import RecurringRunsModal from "@/components/finance/account/journal/RecurringRunsModal";

import SaveButton          from "@/components/common/SaveButton";
import SaveDraftButton     from "@/components/common/SaveDraftButton";
import EditButton          from "@/components/common/EditButton";
import DeleteRequestButton from "@/components/common/DeleteRequestButton";
import SearchableSelect    from "@/components/common/SearchableSelect";
import AmountInput         from "@/components/common/AmountInput";
import PMSection           from "@/components/project-management/common/PMSection";
import PMFormRow           from "@/components/project-management/common/PMFormRow";
import PMInput             from "@/components/project-management/common/PMInput";
import PMTextarea          from "@/components/project-management/common/PMTextarea";
import PMDateInput         from "@/components/project-management/common/PMDateInput";

import { apiRequest }      from "@/lib/apiClient";
import { API_ENDPOINTS }   from "@/config/api.config";
import { getLocalStorage } from "@/lib/localStorage";
import { formatAmount }    from "@/helper/numberFormatter";
import { useColumnResize } from "@/hooks/useColumnResize";
import { zodDate }         from "@/lib/dateUtils";
import { getfmtDisplaydate } from "@/helper/getfmtDisplayDate";
import { useCopySource, forCopy, copyLoadedToast } from "@/lib/copyRecord";

// ─── Constants ────────────────────────────────────────────────────────────────

const MODES = [
  { value: "new_voucher", label: "New Voucher",  prefix: "JV" },
  { value: "bulk_docket", label: "Bulk Docket",  prefix: "JB" },
  { value: "adjustment",  label: "Adjustment",   prefix: "JA" },
];

const REF_BILL_TABS = [
  { value: "sale_bill",       label: "Sale Bill" },
  { value: "purchase_bill",   label: "Purchase Bill" },
  { value: "receipt_billing", label: "Receipt Billing" },
];

const REF_BILL_LABELS = {
  sale_bill:       "Sale Bill",
  purchase_bill:   "Purchase Bill",
  receipt_billing: "Receipt Billing",
};

// ─── Schema ───────────────────────────────────────────────────────────────────

// "Customer" is only for showing old entries: new lines are a CC code or a vendor.
const drLineSchema = z.object({
  type:        z.enum(["CC", "Vendor", "Customer"]),
  accountId:   z.coerce.number().nullable().optional(),
  customerRef: z.string().optional().default(""),
  description: z.string().optional().default(""),
  debitAmount: z.coerce.number().min(0).default(0),
});

const crLineSchema = z.object({
  type:         z.enum(["CC", "Vendor", "Customer"]),
  accountId:    z.coerce.number().nullable().optional(),
  customerRef:  z.string().optional().default(""),
  creditAmount: z.coerce.number().min(0).default(0),
});

const schema = z.object({
  entryDate: zodDate(z, "entryDate"),
  remarks:   z.string().optional().default(""),
  drLines:   z.array(drLineSchema).min(1),
  crLines:   z.array(crLineSchema).min(1),
});

const BLANK_DR    = { type: "CC",     accountId: null, customerRef: "", description: "", debitAmount: 0 };
const BLANK_CR    = { type: "Vendor", accountId: null, customerRef: "", creditAmount: 0 };
const DEFAULT_VALUES = { entryDate: "", remarks: "", drLines: [{ ...BLANK_DR }], crLines: [{ ...BLANK_CR }] };

const _periodLabel = (p) => {
  if (!p) return "";
  const [y, m] = p.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleString("en-IN", { month: "short", year: "numeric" });
};

// ─── Component ────────────────────────────────────────────────────────────────

export default function JournalEntryForm({ mode = "create", journalId, onAfterSubmit, onUuid, onStatus }) {
  // Copy: /new?copy=<id> pre-fills this create form from that record.
  const copyFromId = useCopySource();
  const isCopy = mode === "create" && !!copyFromId;

  const router      = useRouter();
  const isViewMode   = mode === "view" || mode === "approver";
  const projectCode  = getLocalStorage("projectInfo")?.projectCode || "";

  const [isEditing,       setIsEditing]       = useState(mode === "create");
  const [isSubmitted,     setIsSubmitted]     = useState(false);
  const [allowSubmit,     setAllowSubmit]     = useState(mode === "edit");
  const [erpVoucherNo,    setErpVoucherNo]    = useState("");
  const [workflowStatus,  setWorkflowStatus]  = useState("");
  const [entryMode,       setEntryMode]       = useState("new_voucher");
  const [entryType,       setEntryType]       = useState("double"); // "single" | "double"
  const [ccCodeList,      setCcCodeList]      = useState([]);
  const [vendorList,      setVendorList]      = useState([]);

  // Bulk docket state
  const [docketList,         setDocketList]         = useState([]);
  const [selectedDocketIds,  setSelectedDocketIds]  = useState([]);
  const [docketSearch,       setDocketSearch]       = useState("");
  const [docketModalOpen,    setDocketModalOpen]    = useState(false);

  // Adjustment bill reference state
  const [refBillType,        setRefBillType]        = useState("");        // "sale_bill" | "purchase_bill" | "receipt_billing"
  const [refBillId,          setRefBillId]          = useState(null);
  const [refBillDocNo,       setRefBillDocNo]       = useState("");
  const [refModalOpen,       setRefModalOpen]       = useState(false);
  const [refBillList,        setRefBillList]        = useState([]);
  const [refBillLoading,     setRefBillLoading]     = useState(false);
  const [refBillSearch,      setRefBillSearch]      = useState("");

  // Recurring (monthly Draft copies) — the source voucher carries the rule
  const [isRecurring,        setIsRecurring]        = useState(false);
  const [recurringDay,       setRecurringDay]       = useState("");
  const [recurringEndDate,   setRecurringEndDate]   = useState("");
  const [recurringSource,    setRecurringSource]    = useState(null);  // { id, voucherNo, period } on an auto-created copy
  const [runsOpen,           setRunsOpen]           = useState(false);

  const {
    register, control, handleSubmit, reset, watch, setValue,
    formState: { isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: DEFAULT_VALUES });

  const { fields: drFields, append: appendDr, remove: removeDr, replace: replaceDr } = useFieldArray({ control, name: "drLines" });
  const { fields: crFields, append: appendCr, remove: removeCr } = useFieldArray({ control, name: "crLines" });
  const { tableRef } = useColumnResize();

  const watchedDrLines = watch("drLines") || [];
  const watchedCrLines = watch("crLines") || [];
  const disabled       = isViewMode || !isEditing || isSubmitting || isSubmitted;
  const isBulkDocket   = entryMode === "bulk_docket";
  const drDisabled     = disabled || (isBulkDocket && isEditing && !isSubmitted);

  // Recurring only for New Voucher, and never on a voucher the system auto-created
  const canRecur    = entryMode === "new_voucher" && !recurringSource;
  const watchedDate = watch("entryDate");

  const totalDebit  = watchedDrLines.reduce((s, l) => s + Number(l.debitAmount || 0), 0);
  // One Cr line always takes the whole debit; with more, each has its own amount
  const autoCredit  = crFields.length <= 1;
  const totalCredit = autoCredit ? totalDebit : watchedCrLines.reduce((s, l) => s + Number(l.creditAmount || 0), 0);
  const difference  = Math.round((totalDebit - totalCredit) * 100) / 100;

  // Single/Double applies only to new_voucher and bulk_docket
  const isJournalMode  = entryMode === "new_voucher" || entryMode === "bulk_docket";
  const isSingleEntry  = isJournalMode && entryType === "single";

  const handleEntryTypeChange = (type) => setEntryType(type);

  const addCrLine = () => {
    // the first line stops being automatic: start from what it showed
    if (autoCredit) setValue("crLines.0.creditAmount", totalDebit, { shouldDirty: true });
    appendCr({ ...BLANK_CR });
  };

  // A bulk docket is owed to the person who spent it, so its Cr side is a vendor
  useEffect(() => {
    if (!isBulkDocket) return;
    watchedCrLines.forEach((l, i) => {
      if (l.type === "CC") { setValue(`crLines.${i}.type`, "Vendor"); setValue(`crLines.${i}.accountId`, null); }
    });
  }, [isBulkDocket]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load CC codes and vendors
  useEffect(() => {
    if (!projectCode) return;
    apiRequest({ url: `${API_ENDPOINTS.MASTER.GET_ALL_CC_CODE}?projectCode=${projectCode}`, method: "GET" })
      .then((res) => setCcCodeList((res.data || []).map((c) => ({ ...c, displayLabel: `${c.ccCode} — ${c.ccName}` }))))
      .catch(() => {});
    apiRequest({ url: `${API_ENDPOINTS.MASTER.GET_ALL_LEDGER}?type=creditor`, method: "GET" })
      .then((res) => setVendorList((res.data || []).map((v) => ({ ...v, displayLabel: `${v.ledgerCode} — ${v.ledgerName}` }))))
      .catch(() => {});
  }, [projectCode]);

  // Load approved dockets when mode = bulk_docket
  useEffect(() => {
    if (!projectCode || entryMode !== "bulk_docket") return;
    apiRequest({ url: `${API_ENDPOINTS.FINANCE.JOURNAL_ENTRY.APPROVED_DOCKETS}?projectCode=${projectCode}`, method: "GET" })
      .then((res) => setDocketList(res.data?.list || []))
      .catch(() => {});
  }, [projectCode, entryMode]);

  // Load unified ref bills when modal opens
  useEffect(() => {
    if (!refModalOpen || !projectCode) return;
    // eslint-disable-next-line react-compiler/react-compiler
    setRefBillList([]);
    setRefBillLoading(true);
    apiRequest({ url: `${API_ENDPOINTS.FINANCE.JOURNAL_ENTRY.REF_BILLS}?projectCode=${projectCode}`, method: "GET" })
      .then((res) => setRefBillList(Array.isArray(res.data) ? res.data : []))
      .catch(() => setRefBillList([]))
      .finally(() => setRefBillLoading(false));
  }, [refModalOpen, projectCode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load existing entry
  useEffect(() => {
    const loadId = isCopy ? copyFromId : journalId;
    if ((mode === "create" && !isCopy) || !loadId) return;
    apiRequest({ url: `${API_ENDPOINTS.FINANCE.JOURNAL_ENTRY.GET_BY_ID}${loadId}`, method: "GET" })
      .then((res) => {
        const d       = res.data || {};
        const sorted  = [...(d.lines || [])].sort((a, b) => a.slNo - b.slNo);
        const drLines = sorted.filter((l) => l.drCr === "Dr");
        const crLines = sorted.filter((l) => l.drCr === "Cr");
        const _lineType = (l) => l.ccId ? "CC" : l.vendorId ? "Vendor" : l.customerRef ? "Customer" : "CC";
        const mapDr   = (l) => ({ type: _lineType(l), accountId: l.ccId || l.vendorId || null, customerRef: l.customerRef || "", description: l.description || "", debitAmount: Number(l.debitAmount || 0) });
        const mapCr   = (l) => ({ type: _lineType(l), accountId: l.ccId || l.vendorId || null, customerRef: l.customerRef || "", creditAmount: Number(l.creditAmount || 0) });
        const loadedMode = d.entryMode || "new_voucher";
        const isSingleMode = !crLines.length && loadedMode !== "adjustment";
        reset({
          entryDate: d.entryDate || "", remarks: d.remarks || "",
          drLines: drLines.length ? drLines.map(mapDr) : [{ ...BLANK_DR }],
          crLines: crLines.length ? crLines.map(mapCr) : [{ ...BLANK_CR }],
        });
        setEntryMode(loadedMode);
        setEntryType(isSingleMode ? "single" : "double");
        if (d.refBillType) { setRefBillType(d.refBillType); setRefBillId(d.refBillId || null); setRefBillDocNo(d.refBillDocNo || ""); }
        if (isCopy) {
          copyLoadedToast(d.voucherNo);
          return;
        }
        setIsRecurring(!!d.isRecurring);
        setRecurringDay(d.recurringDay ? String(d.recurringDay) : "");
        setRecurringEndDate(d.recurringEndDate || "");
        setRecurringSource(d.recurringSourceId ? { id: d.recurringSourceId, voucherNo: d.recurringSourceNo, period: d.recurringPeriod } : null);
        setErpVoucherNo(d.voucherNo || "");
        const locked = d.workflowStatus && !["Draft", "Reback"].includes(d.workflowStatus);
        setIsSubmitted(locked);
        setAllowSubmit(!locked);
        setWorkflowStatus(d.workflowStatus || "");
        onStatus?.(d.workflowStatus || "");
        if (d.journalUuid && onUuid) onUuid(d.journalUuid);
      })
      .catch(() => toast.error("Failed to load journal entry"));
  }, [copyFromId, journalId, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  // When docket selection changes → rebuild DR lines from selected dockets
  useEffect(() => {
    if (entryMode !== "bulk_docket" || !isEditing) return;
    if (selectedDocketIds.length === 0) {
      replaceDr([{ ...BLANK_DR }]);
      return;
    }
    const newLines = [];
    for (const did of selectedDocketIds) {
      const docket = docketList.find((d) => d.id === did);
      if (!docket) continue;
      for (const line of docket.lines) {
        const cc = ccCodeList.find((c) => c.ccCode === line.ccCode);
        newLines.push({
          type:        "CC",
          accountId:   cc?.ccId ?? null,
          debitAmount: line.amount,
          description: line.description || "",
        });
      }
    }
    replaceDr(newLines.length ? newLines : [{ ...BLANK_DR }]);
  }, [selectedDocketIds, docketList, ccCodeList, entryMode]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleDocket = (id) => {
    setSelectedDocketIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const filteredDockets = docketList.filter((d) =>
    !docketSearch ||
    d.voucherNo.toLowerCase().includes(docketSearch.toLowerCase()) ||
    (d.voucherDate || "").includes(docketSearch)
  );

  const onSave = async (v) => {
    if (canRecur && isRecurring && recurringEndDate && v.entryDate && recurringEndDate < v.entryDate) {
      toast.error("Recurring end date cannot be before the entry date"); return;
    }
    for (let i = 0; i < v.drLines.length; i++) {
      const l = v.drLines[i];
      if (l.type === "Customer") { toast.error(`Dr line ${i + 1}: choose a CC code or a vendor (client lines are no longer used)`); return; }
      if (!l.accountId) { toast.error(`Select account for Dr line ${i + 1}`); return; }
      if (Number(l.debitAmount || 0) <= 0) { toast.error(`Dr line ${i + 1}: amount must be > 0`); return; }
    }
    const needsCr = !isSingleEntry;
    const drTotal = Math.round(v.drLines.reduce((s, l) => s + Number(l.debitAmount || 0), 0) * 100) / 100;
    const crRows  = needsCr ? v.crLines.map((l) => ({ ...l, creditAmount: v.crLines.length === 1 ? drTotal : Number(l.creditAmount || 0) })) : [];
    for (let i = 0; i < crRows.length; i++) {
      const l = crRows[i];
      if (l.type === "Customer") { toast.error(`Cr line ${i + 1}: choose a CC code or a vendor (client lines are no longer used)`); return; }
      if (!l.accountId) { toast.error(`Select account for Cr line ${i + 1}`); return; }
      if (l.creditAmount <= 0) { toast.error(`Cr line ${i + 1}: amount must be > 0`); return; }
    }
    if (needsCr && Math.abs(crRows.reduce((s, l) => s + l.creditAmount, 0) - drTotal) > 0.005) {
      toast.error("Total credit must equal total debit"); return;
    }
    const url    = mode === "create" ? API_ENDPOINTS.FINANCE.JOURNAL_ENTRY.CREATE : `${API_ENDPOINTS.FINANCE.JOURNAL_ENTRY.EDIT}${journalId}`;
    const method = mode === "create" ? "POST" : "PUT";
    const _linePayload = (l, slNo, drCr, debitAmt, creditAmt) => ({
      slNo,
      drCr,
      ccId:        l.type === "CC"       ? Number(l.accountId) : null,
      vendorId:    l.type === "Vendor"   ? Number(l.accountId) : null,
      description: l.description || null,
      debitAmount:  debitAmt,
      creditAmount: creditAmt,
    });
    const crLines = crRows.map((l, i) => _linePayload(l, v.drLines.length + 1 + i, "Cr", 0, l.creditAmount));
    const payload = {
      projectCode,
      entryMode,
      entryDate:   v.entryDate || "",
      remarks:     v.remarks || "",
      refBillType: entryMode === "adjustment" ? (refBillType || null) : null,
      refBillId:   entryMode === "adjustment" ? (refBillId   || null) : null,
      docketIds:   entryMode === "bulk_docket" ? selectedDocketIds : [],
      ...(canRecur ? {
        isRecurring,
        recurringDay:     isRecurring ? Number(recurringDay || (v.entryDate ? new Date(v.entryDate).getDate() : 1)) : null,
        recurringEndDate: isRecurring ? (recurringEndDate || null) : null,
      } : {}),
      lines: [
        ...v.drLines.map((l, i) => _linePayload(l, i + 1, "Dr", Number(l.debitAmount || 0), 0)),
        ...crLines,
      ],
    };
    try {
      const res = await apiRequest({ url, method, data: payload });
      toast.success(mode === "create" ? "Saved as draft" : "Updated");
      setAllowSubmit(true); setIsEditing(false); onAfterSubmit?.();
      if (res?.data?.journalUuid && onUuid) onUuid(res.data.journalUuid);
      if (mode === "create" && res.data?.id) setTimeout(() => router.push(`/finance-management/account/journal/${res.data.id}`), 400);
    } catch (err) { toast.error(err?.message || "Failed to save"); }
  };

  const onSubmitForApproval = async () => {
    try {
      await apiRequest({ url: `${API_ENDPOINTS.FINANCE.JOURNAL_ENTRY.SUBMIT}${journalId}`, method: "POST" });
      toast.success("Submitted for approval");
      setIsSubmitted(true); setAllowSubmit(false); onAfterSubmit?.();
    } catch (err) { toast.error(err?.message || "Failed to submit"); }
  };

  const handleEdit = () => { if (isEditing) { reset(); setIsEditing(false); } else setIsEditing(true); };

  // ── Cell base styles ──────────────────────────────────────────────────────
  const inputBase   = "w-full h-[30px] text-[12.5px] px-2 border-0 outline-none bg-transparent focus:bg-white focus:ring-1 focus:ring-blue-300 rounded transition";
  const amountBase  = `${inputBase} text-right tabular-nums`;
  const readonlyAmt = "h-[30px] flex items-center justify-end px-2 text-[12.5px] tabular-nums text-gray-600";
  const typeSel     = `h-[30px] w-full text-[12px] px-1.5 border-0 outline-none bg-transparent ${!disabled ? "focus:bg-white focus:ring-1 focus:ring-blue-300 rounded cursor-pointer" : "text-gray-600"}`;

  const AccountSelect = ({ name, lineType, customerRef, isDisabled }) => {
    if (lineType === "Customer") {   // old entries only
      return (
        <div className="px-2 h-[30px] flex items-center text-[12.5px] text-gray-700 bg-gray-50 border border-gray-200 rounded">
          {customerRef || "Client"}
        </div>
      );
    }
    const opts  = lineType === "Vendor" ? vendorList  : ccCodeList;
    const vKey  = lineType === "Vendor" ? "ledgerId"  : "ccId";
    const sKeys = lineType === "Vendor" ? ["displayLabel","ledgerCode","ledgerName"] : ["displayLabel","ccCode","ccName"];
    return (
      <Controller name={name} control={control} render={({ field: f }) => (
        <SearchableSelect
          options={opts} value={f.value ? String(f.value) : ""} disabled={isDisabled ?? disabled}
          onChange={(v) => f.onChange(v ? Number(v) : null)}
          placeholder={lineType === "Vendor" ? "Select vendor…" : "Select CC code…"}
          labelKey="displayLabel" valueKey={vKey} searchKeys={sKeys} compact
        />
      )} />
    );
  };

  const modeLabel = MODES.find((m) => m.value === entryMode)?.label || "New Voucher";

  return (
    <div className="max-w-[1200px] mx-auto p-4 space-y-3">

      {/* ── 1. ENTRY DETAILS ─────────────────────────────────────────────── */}
      <PMSection title="Entry Details:">
        <div className="flex flex-col gap-y-2 pb-1">

          {/* ERP Doc No + Mode on same row for larger screens */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:gap-8 gap-y-2">
            <PMFormRow label="ERP Doc. No" labelWidth="sm:w-[150px] sm:min-w-[150px]">
              <PMInput value={erpVoucherNo || "[Auto]"} disabled readOnly className="max-w-[200px]" />
            </PMFormRow>

            {/* Mode — radio on create, label on view/edit */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="text-[12.5px] font-semibold text-gray-600 whitespace-nowrap">Mode :</span>
                {mode === "create" ? (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    {MODES.map((m) => (
                      <label key={m.value} className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="entryMode"
                          value={m.value}
                          checked={entryMode === m.value}
                          onChange={() => {
                            setEntryMode(m.value);
                            setSelectedDocketIds([]);
                            replaceDr([{ ...BLANK_DR }]);
                            if (m.value === "adjustment") setEntryType("double");
                          }}
                          className="accent-[#25507a]"
                        />
                        <span className="text-[12.5px] text-gray-700">{m.label}</span>
                        <span className="text-[11px] text-gray-400">({m.prefix}…)</span>
                        {m.value === "bulk_docket" && entryMode === "bulk_docket" && !disabled && (
                          <button
                            type="button"
                            onClick={() => setDocketModalOpen(true)}
                            className="ml-1 flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded border border-[#25507a] text-[#25507a] hover:bg-[#25507a] hover:text-white transition"
                            title="Select Docket Vouchers"
                          >
                            <ListFilter size={12} />
                            {selectedDocketIds.length > 0 && <span>{selectedDocketIds.length} selected</span>}
                          </button>
                        )}
                      </label>
                    ))}
                  </div>
                ) : (
                  <span className="text-[12.5px] text-gray-700 font-medium">{modeLabel}</span>
                )}
              </div>

              {/* Single / Double toggle — only for new_voucher / bulk_docket */}
              {isJournalMode && (
                <div className="flex items-center gap-2">
                  <span className="text-[12.5px] font-semibold text-gray-600 whitespace-nowrap">Entry :</span>
                  {!disabled ? (
                    <div className="flex rounded border border-gray-300 overflow-hidden text-[11.5px]">
                      {["single", "double"].map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => handleEntryTypeChange(t)}
                          className={`px-3 py-0.5 capitalize transition ${
                            entryType === t
                              ? "bg-[#25507a] text-white"
                              : "text-gray-600 hover:bg-gray-100"
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <span className="text-[12.5px] text-gray-700 font-medium capitalize">{entryType}</span>
                  )}
                  {isSingleEntry && (
                    <span className="text-[11.5px] text-gray-500">
                      Booked in accounts when it is paid (Payment → Journal voucher), not on approval.
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Entry Date */}
          <PMFormRow label="Entry Date" labelWidth="sm:w-[150px] sm:min-w-[150px]">
            <Controller name="entryDate" control={control} render={({ field }) => (
              <PMDateInput {...field} disabled={disabled} className="max-w-[200px]" />
            )} />
          </PMFormRow>

          {/* Recurring */}
          {canRecur && (
            <PMFormRow label="Recurring" labelWidth="sm:w-[150px] sm:min-w-[150px]">
              <div className="flex flex-wrap items-center gap-3 text-[12.5px]">
                <label className={`flex items-center gap-1.5 ${disabled ? "" : "cursor-pointer"}`}>
                  <input
                    type="checkbox"
                    checked={isRecurring}
                    disabled={disabled}
                    onChange={(e) => {
                      setIsRecurring(e.target.checked);
                      if (e.target.checked && !recurringDay) {
                        setRecurringDay(String(watchedDate ? new Date(watchedDate).getDate() || 1 : new Date().getDate()));
                      }
                    }}
                    className="accent-[#25507a]"
                  />
                  <span className="text-gray-700">Repeat every month</span>
                </label>
                {isRecurring && (
                  <>
                    <span className="text-gray-600">on day</span>
                    <select
                      value={recurringDay}
                      disabled={disabled}
                      onChange={(e) => setRecurringDay(e.target.value)}
                      className="h-[28px] border border-gray-300 rounded px-1.5 bg-white disabled:bg-gray-50"
                    >
                      {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}</option>)}
                    </select>
                    <span className="text-gray-600">until</span>
                    <PMDateInput
                      value={recurringEndDate}
                      onChange={(e) => setRecurringEndDate(e?.target ? e.target.value : (e || ""))}
                      disabled={disabled}
                      className="w-[220px] shrink-0"
                    />
                    {!disabled && <span className="text-[11px] text-gray-400">(blank = no end)</span>}
                  </>
                )}
                {mode !== "create" && journalId && isRecurring && (
                  <button
                    type="button"
                    onClick={() => setRunsOpen(true)}
                    className="flex items-center gap-1 text-[11.5px] px-2 py-0.5 rounded border border-[#25507a] text-[#25507a] hover:bg-[#25507a] hover:text-white transition"
                  >
                    <Repeat size={12} /> View recurring vouchers
                  </button>
                )}
              </div>
              {isRecurring && !disabled && (
                <div className="text-[11px] text-gray-500 mt-1">
                  A copy with the same lines and amount is created as Draft every month on this day (last day of the month if shorter). You can edit and submit each one.
                </div>
              )}
            </PMFormRow>
          )}
          {recurringSource && (
            <PMFormRow label="Recurring" labelWidth="sm:w-[150px] sm:min-w-[150px]">
              <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
                <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[11.5px]">
                  Auto-created for {_periodLabel(recurringSource.period)} from{" "}
                  <button type="button" className="text-blue-600 hover:underline"
                    onClick={() => router.push(`/finance-management/account/journal/${recurringSource.id}`)}>
                    {recurringSource.voucherNo}
                  </button>
                </span>
                <button
                  type="button"
                  onClick={() => setRunsOpen(true)}
                  className="flex items-center gap-1 text-[11.5px] px-2 py-0.5 rounded border border-[#25507a] text-[#25507a] hover:bg-[#25507a] hover:text-white transition"
                >
                  <Repeat size={12} /> View all
                </button>
              </div>
            </PMFormRow>
          )}

          {/* Status */}
          {mode !== "create" && workflowStatus && (
            <PMFormRow label="Status" labelWidth="sm:w-[150px] sm:min-w-[150px]">
              <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                workflowStatus === "Approved"  ? "bg-green-50 text-green-700 border-green-200" :
                workflowStatus === "Submitted" ? "bg-blue-50 text-blue-700 border-blue-200"   :
                workflowStatus === "Reback"    ? "bg-red-50 text-red-700 border-red-200"      :
                                                 "bg-amber-50 text-amber-700 border-amber-200"
              }`}>{workflowStatus}</span>
            </PMFormRow>
          )}

        </div>
      </PMSection>

      <RecurringRunsModal
        entryId={journalId ? Number(journalId) : null}
        open={runsOpen}
        onClose={() => setRunsOpen(false)}
        canEdit={mode !== "approver"}
        onChanged={() => setIsRecurring(false)}
      />

      {/* ── 3. JOURNAL LINES ─────────────────────────────────────────────── */}
      <PMSection title="Journal Lines:">
      <div className="overflow-hidden">
        <div className="overflow-x-auto">
          <table ref={tableRef} className="w-full min-w-[600px] border-collapse text-[12.5px]">

            {/* Column headers */}
            <thead>
              <tr className="bg-[#dce8f5] border-b-2 border-[#b8d0e8]">
                <th className="w-[42px] px-3 py-2 text-center text-[10px] font-semibold text-[#2d5a8a] uppercase tracking-wider border-r border-[#b8d0e8]">#</th>
                <th className="w-[44px] px-2 py-2 text-center text-[10px] font-semibold text-[#2d5a8a] uppercase tracking-wider border-r border-[#b8d0e8]">Dr/Cr</th>
                <th className="w-[110px] px-2 py-2 text-left text-[10px] font-semibold text-[#2d5a8a] uppercase tracking-wider border-r border-[#b8d0e8]">Type</th>
                <th className="px-3 py-2 text-left text-[10px] font-semibold text-[#2d5a8a] uppercase tracking-wider border-r border-[#b8d0e8]">Particulars</th>
                <th className="w-[140px] px-3 py-2 text-right text-[10px] font-semibold text-[#2d5a8a] uppercase tracking-wider border-r border-[#b8d0e8]">Debit</th>
                <th className="w-[140px] px-3 py-2 text-right text-[10px] font-semibold text-[#2d5a8a] uppercase tracking-wider border-r border-[#b8d0e8]">Credit</th>
                {!disabled && !isBulkDocket && (
                  <th className="w-[80px] px-2 py-2 text-right">
                    <button
                      type="button"
                      onClick={() => appendDr({ ...BLANK_DR })}
                      className="flex items-center gap-1 text-[11px] px-2 py-0.5 bg-[#25507a] text-white rounded hover:bg-[#1c3a5e] transition ml-auto"
                    >
                      <Plus size={12} /> Add Dr
                    </button>
                  </th>
                )}
                {(disabled || isBulkDocket) && <th className="w-[36px]" />}
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">

              {/* ── DR ROWS ───────────────────────────────────────────── */}
              {drFields.map((field, idx) => {
                const line       = watchedDrLines[idx] || {};
                const rowDisabled = drDisabled;
                return (
                  <tr key={field.id} className="group bg-white hover:bg-blue-50/30 transition-colors border-b border-gray-100">
                    <td className="px-3 py-1 text-center text-[11px] text-gray-400">{idx + 1}</td>
                    <td className="px-2 py-1 text-center">
                      <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-50 text-red-500 border border-red-100">Dr</span>
                    </td>
                    <td className="py-1 pr-1">
                      {isJournalMode ? (
                        <div className={`${typeSel} flex items-center px-2 text-gray-700`}>CC Code</div>
                      ) : (
                        <Controller name={`drLines.${idx}.type`} control={control} render={({ field: f }) => (
                          <select value={f.value} disabled={rowDisabled}
                            onChange={(e) => { f.onChange(e.target.value); setValue(`drLines.${idx}.accountId`, null); setValue(`drLines.${idx}.customerRef`, ""); }}
                            className={typeSel}
                          >
                            <option value="CC">CC Code</option>
                            <option value="Vendor">Vendor</option>
                            {f.value === "Customer" && <option value="Customer" disabled>Client (old)</option>}
                          </select>
                        )} />
                      )}
                    </td>
                    <td className="py-1 pr-1">
                      <div className="flex items-center gap-1">
                        <div className="flex-1 min-w-0">
                          <AccountSelect name={`drLines.${idx}.accountId`} lineType={line.type} customerRef={line.customerRef} isDisabled={rowDisabled} />
                        </div>
                        {line.type === "Vendor" ? (
                          <HistorySuggestButton
                            context="vendor_summary"
                            required={["vendorId"]}
                            params={{ vendorId: line.accountId, projectCode }}
                            title="This party's recent bills and payments (Ctrl+Q)"
                          />
                        ) : line.type === "CC" ? (
                          <HistorySuggestButton
                            context="cc_entries"
                            required={["ccId"]}
                            params={{ ccId: line.accountId, projectCode, source: "journal", excludeId: mode === "create" ? undefined : journalId }}
                            current={line.debitAmount}
                            currentLabel="Debit on this line"
                            title="Earlier approved entries on this cost code — spot duplicates (Ctrl+Q)"
                          />
                        ) : null}
                      </div>
                      {isBulkDocket && line.description && (
                        <div className="text-[10px] text-gray-400 italic px-1 mt-0.5 truncate max-w-[220px]" title={line.description}>
                          {line.description}
                        </div>
                      )}
                    </td>
                    <td className="py-1 pr-1">
                      <AmountInput {...register(`drLines.${idx}.debitAmount`)} value={line.debitAmount}
                        disabled={rowDisabled} placeholder="0.00"
                        className={`${amountBase} font-semibold text-red-600 ${!rowDisabled ? "hover:bg-red-50/60" : ""}`}
                      />
                    </td>
                    <td className="py-1 pr-1">
                      <div className={`${readonlyAmt} text-gray-300`}>—</div>
                    </td>
                    <td className="px-1 text-center">
                      {!rowDisabled && !isBulkDocket && drFields.length > 1 && (
                        <button type="button" onClick={() => removeDr(idx)}
                          className="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-50 transition"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}

              {/* ── CR ROWS — hidden in single entry mode ─────────────── */}
              {!isSingleEntry && crFields.map((field, idx) => {
                const line = watchedCrLines[idx] || {};
                return (
              <tr key={field.id} className="bg-green-50/40 hover:bg-green-50/70 transition-colors border-b border-gray-100">
                <td className="px-3 py-1 text-center text-[11px] text-gray-400">{drFields.length + 1 + idx}</td>
                <td className="px-2 py-1 text-center">
                  <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-green-50 text-green-600 border border-green-100">Cr</span>
                </td>
                <td className="py-1 pr-1">
                  <Controller name={`crLines.${idx}.type`} control={control} render={({ field: f }) => (
                    <select value={f.value} disabled={disabled}
                      onChange={(e) => { f.onChange(e.target.value); setValue(`crLines.${idx}.accountId`, null); setValue(`crLines.${idx}.customerRef`, ""); }}
                      className={typeSel}
                    >
                      <option value="Vendor">Vendor</option>
                      {!isBulkDocket && <option value="CC">CC Code</option>}
                      {f.value === "Customer" && <option value="Customer" disabled>Client (old)</option>}
                    </select>
                  )} />
                </td>
                <td className="py-1 pr-1">
                  <AccountSelect name={`crLines.${idx}.accountId`} lineType={line.type} customerRef={line.customerRef} />
                </td>
                <td className="py-1 pr-1">
                  <div className={`${readonlyAmt} text-gray-300`}>—</div>
                </td>
                <td className="py-1 pr-1">
                  {autoCredit ? (
                    <div className={`${readonlyAmt} font-semibold text-green-700`} title="Auto — equals total debit">
                      {formatAmount(totalCredit)}
                    </div>
                  ) : (
                    <AmountInput {...register(`crLines.${idx}.creditAmount`)} value={line.creditAmount}
                      disabled={disabled} placeholder="0.00"
                      className={`${amountBase} font-semibold text-green-700 ${!disabled ? "hover:bg-green-50" : ""}`}
                    />
                  )}
                </td>
                <td className="px-1 text-center">
                  {!disabled && crFields.length > 1 && (
                    <button type="button" onClick={() => removeCr(idx)} title="Remove this credit line"
                      className="p-1 rounded text-gray-400 hover:text-red-500 hover:bg-red-50 transition">
                      <Trash2 size={13} />
                    </button>
                  )}
                  {idx === 0 && entryMode === "adjustment" && (
                    refBillId ? (
                      <div className="flex items-center justify-center gap-0.5">
                        <span className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-[#e8f0fa] border border-[#b8d0e8] text-[#25507a] font-medium whitespace-nowrap max-w-[110px] truncate"
                          title={`${REF_BILL_LABELS[refBillType]} — ${refBillDocNo}`}>
                          <Link2 size={9} /> {refBillDocNo}
                        </span>
                        {!disabled && (
                          <button type="button" onClick={() => { setRefBillType(""); setRefBillId(null); setRefBillDocNo(""); }}
                            className="p-0.5 text-gray-400 hover:text-red-500 transition" title="Remove reference">
                            <X size={10} />
                          </button>
                        )}
                      </div>
                    ) : !disabled ? (
                      <button type="button"
                        onClick={() => { setRefModalOpen(true); setRefBillSearch(""); }}
                        className="p-1 rounded text-gray-400 hover:text-[#25507a] hover:bg-[#e8f0fa] transition"
                        title="Link bill reference">
                        <Link2 size={13} />
                      </button>
                    ) : null
                  )}
                </td>
              </tr>
                );
              })}

              {/* ── GRAND TOTAL ───────────────────────────────────────── */}
              <tr className="bg-[#dce8f5] border-t-2 border-[#b8d0e8]">
                <td colSpan={4} className="px-3 py-2 text-right text-[11px] font-bold text-[#2d5a8a] uppercase tracking-wider">
                  {!isSingleEntry && difference !== 0 && (
                    <span className="mr-4 normal-case text-red-600">Difference {formatAmount(Math.abs(difference))}</span>
                  )}
                  Grand Total
                </td>
                <td className="px-3 py-2 text-right text-[13px] font-bold text-gray-800 tabular-nums">
                  {formatAmount(totalDebit)}
                </td>
                {!isSingleEntry && (
                  <td className="px-3 py-2 text-right text-[13px] font-bold text-gray-800 tabular-nums">
                    {formatAmount(totalCredit)}
                  </td>
                )}
                {isSingleEntry && <td />}
                <td className="px-1 text-right">
                  {!isSingleEntry && !disabled && (
                    <button type="button" onClick={addCrLine} title="Split the credit over more accounts"
                      className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 bg-green-700 text-white rounded hover:bg-green-800 transition whitespace-nowrap">
                      <Plus size={12} /> Add Cr
                    </button>
                  )}
                </td>
              </tr>

            </tbody>
          </table>
        </div>
      </div>
      </PMSection>

      {/* ── 4. NARRATION ─────────────────────────────────────────────────── */}
      <PMSection title="Narration:">
        <Controller name="remarks" control={control} render={({ field }) => (
          <PMTextarea
            value={field.value || ""} onChange={field.onChange}
            disabled={disabled}
            placeholder="Enter narration or remarks…"
            rows={2} maxRows={6}
          />
        )} />
      </PMSection>

      {/* ── 5. ACTIONS ────────────────────────────────────────────────────── */}
      {!isViewMode && (
        <div className="flex items-center justify-end gap-2 pt-1 border-t border-gray-100">
          {mode !== "create" && !isSubmitted && (
            <EditButton onClick={handleEdit} disabled={isSubmitting}>
              {isEditing ? "Cancel" : "Edit"}
            </EditButton>
          )}

          {mode === "edit" && !isEditing && (
            <DeleteRequestButton
              moduleCode="JOURNAL_ENTRY"
              recordId={Number(journalId)}
              onDeleted={() => goBack(router)}
            />
          )}
          {isEditing && (
            <SaveDraftButton onClick={() => handleSubmit(onSave)()} loading={isSubmitting} disabled={isSubmitting} />
          )}
          <SaveButton
            onClick={onSubmitForApproval} loading={isSubmitting}
            disabled={!allowSubmit || isEditing || isSubmitted || isSubmitting || mode === "create"}
            loadingText="Submitting…" confirmationTitle="Submit Journal Entry for Approval?" requireConfirmation
          >
            Submit
          </SaveButton>
        </div>
      )}

      {/* ── ADJUSTMENT BILL REFERENCE MODAL ──────────────────────────────── */}
      {refModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
          onClick={() => setRefModalOpen(false)}>
          <div className="bg-white rounded-lg shadow-xl w-[620px] max-h-[80vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}>

            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
              <span className="text-[13px] font-semibold text-[#25507a] flex items-center gap-1.5">
                <Link2 size={14} /> Link Bill Reference
              </span>
              <button type="button" onClick={() => setRefModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X size={16} />
              </button>
            </div>

            {/* Search */}
            <div className="px-4 py-2 border-b border-gray-100">
              <input type="text" placeholder="Search by doc / bill number…"
                value={refBillSearch} onChange={(e) => setRefBillSearch(e.target.value)}
                className="w-full h-[30px] text-[12.5px] border border-gray-300 rounded px-2 outline-none focus:ring-1 focus:ring-blue-300"
              />
            </div>

            {/* Currently linked badge */}
            {refBillId && (
              <div className="px-4 py-1.5 border-b border-gray-100 flex items-center gap-2">
                <span className="text-[11px] text-gray-500">Linked:</span>
                <span className="text-[11px] px-2 py-0.5 rounded bg-[#e8f0fa] border border-[#b8d0e8] text-[#25507a] font-medium">
                  {REF_BILL_LABELS[refBillType]} — {refBillDocNo || `#${refBillId}`}
                </span>
              </div>
            )}

            {/* Unified bill list */}
            <div className="overflow-y-auto flex-1">
              {refBillLoading ? (
                <p className="text-[12px] text-gray-400 px-4 py-4">Loading…</p>
              ) : (() => {
                const filtered = refBillList.filter((b) => {
                  if (!refBillSearch) return true;
                  const q = refBillSearch.toLowerCase();
                  return (b.docNo || "").toLowerCase().includes(q) || (b.party || "").toLowerCase().includes(q);
                });
                return filtered.length === 0 ? (
                  <p className="text-[12px] text-gray-400 px-4 py-4">No approved bills found.</p>
                ) : (
                  <table className="w-full text-[12px]">
                    <thead className="bg-[#dce8f5] sticky top-0">
                      <tr>
                        <th className="w-8 px-2 py-1.5" />
                        <th className="px-3 py-1.5 text-left text-[10px] font-semibold text-[#2d5a8a] uppercase">Bill Type</th>
                        <th className="px-3 py-1.5 text-left text-[10px] font-semibold text-[#2d5a8a] uppercase">Doc No</th>
                        <th className="px-3 py-1.5 text-left text-[10px] font-semibold text-[#2d5a8a] uppercase">Date</th>
                        <th className="px-3 py-1.5 text-left text-[10px] font-semibold text-[#2d5a8a] uppercase">Party</th>
                        <th className="px-3 py-1.5 text-right text-[10px] font-semibold text-[#2d5a8a] uppercase">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filtered.map((b) => {
                        const isSelected = refBillId === b.id && refBillType === b.billType;
                        return (
                          <tr key={`${b.billType}-${b.id}`}
                            onClick={() => { setRefBillType(b.billType); setRefBillId(b.id); setRefBillDocNo(b.docNo); setRefModalOpen(false); }}
                            className={`cursor-pointer transition-colors ${isSelected ? "bg-blue-50" : "hover:bg-gray-50"}`}
                          >
                            <td className="px-2 py-1.5 text-center">
                              <input type="radio" readOnly checked={isSelected} className="accent-[#25507a]" />
                            </td>
                            <td className="px-3 py-1.5">
                              <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                                b.billType === "sale_bill"       ? "bg-blue-50 text-blue-700 border border-blue-100" :
                                b.billType === "purchase_bill"   ? "bg-orange-50 text-orange-700 border border-orange-100" :
                                                                   "bg-purple-50 text-purple-700 border border-purple-100"
                              }`}>{b.billLabel}</span>
                            </td>
                            <td className="px-3 py-1.5 font-medium text-[#25507a]">{b.docNo || "—"}</td>
                            <td className="px-3 py-1.5 text-gray-500">{getfmtDisplaydate(b.date) || "—"}</td>
                            <td className="px-3 py-1.5 text-gray-600">{b.party || "—"}</td>
                            <td className="px-3 py-1.5 text-right tabular-nums">{formatAmount(b.amount)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                );
              })()}
            </div>

            {/* Footer */}
            <div className="px-4 py-2.5 border-t border-gray-200 flex justify-end">
              <button type="button" onClick={() => setRefModalOpen(false)}
                className="px-3 py-1 text-[12px] bg-[#25507a] text-white rounded hover:bg-[#1e3f61] transition">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── BULK DOCKET MODAL ─────────────────────────────────────────────── */}
      {docketModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
          onClick={() => setDocketModalOpen(false)}
        >
          <div
            className="bg-white rounded-lg shadow-xl w-[560px] max-h-[80vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
              <span className="text-[13px] font-semibold text-[#25507a]">Select Docket Vouchers</span>
              <button type="button" onClick={() => setDocketModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X size={16} />
              </button>
            </div>

            {/* Search */}
            <div className="px-4 py-2 border-b border-gray-100">
              <input
                type="text"
                placeholder="Search by voucher no or date…"
                value={docketSearch}
                onChange={(e) => setDocketSearch(e.target.value)}
                className="w-full h-[30px] text-[12.5px] border border-gray-300 rounded px-2 outline-none focus:ring-1 focus:ring-blue-300"
              />
            </div>

            {/* Selected chips */}
            {selectedDocketIds.length > 0 && (
              <div className="px-4 py-2 flex flex-wrap gap-1.5 border-b border-gray-100">
                {selectedDocketIds.map((id) => {
                  const d = docketList.find((x) => x.id === id);
                  return (
                    <span key={id} className="flex items-center gap-1 bg-[#25507a] text-white text-[11px] px-2 py-0.5 rounded-full">
                      {d?.voucherNo || id}
                      <button type="button" onClick={() => toggleDocket(id)} className="hover:text-red-200">
                        <X size={11} />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            {/* Docket list */}
            <div className="overflow-y-auto flex-1">
              {filteredDockets.length === 0 ? (
                <p className="text-[12px] text-gray-400 px-4 py-4">No approved dockets found.</p>
              ) : (
                <table className="w-full text-[12px]">
                  <thead className="bg-[#dce8f5] sticky top-0">
                    <tr>
                      <th className="w-8 px-2 py-1.5" />
                      <th className="px-3 py-1.5 text-left text-[10px] font-semibold text-[#2d5a8a] uppercase">Voucher No</th>
                      <th className="px-3 py-1.5 text-left text-[10px] font-semibold text-[#2d5a8a] uppercase">Date</th>
                      <th className="px-3 py-1.5 text-right text-[10px] font-semibold text-[#2d5a8a] uppercase">Total</th>
                      <th className="px-3 py-1.5 text-left text-[10px] font-semibold text-[#2d5a8a] uppercase">Lines</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredDockets.map((d) => {
                      const checked = selectedDocketIds.includes(d.id);
                      return (
                        <tr
                          key={d.id}
                          onClick={() => toggleDocket(d.id)}
                          className={`cursor-pointer transition-colors ${checked ? "bg-blue-50" : "hover:bg-gray-50"}`}
                        >
                          <td className="px-2 py-1.5 text-center">
                            <input type="checkbox" readOnly checked={checked} className="accent-[#25507a]" />
                          </td>
                          <td className="px-3 py-1.5 font-medium text-[#25507a]">{d.voucherNo}</td>
                          <td className="px-3 py-1.5 text-gray-600">{getfmtDisplaydate(d.voucherDate) || "—"}</td>
                          <td className="px-3 py-1.5 text-right tabular-nums">{formatAmount(d.totalAmount)}</td>
                          <td className="px-3 py-1.5 text-gray-500">{d.lines.map((l) => `${l.ccCode} ${formatAmount(l.amount)}`).join(", ")}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Footer */}
            <div className="px-4 py-2.5 border-t border-gray-200 flex justify-end">
              <button
                type="button"
                onClick={() => setDocketModalOpen(false)}
                className="px-3 py-1 text-[12px] bg-[#25507a] text-white rounded hover:bg-[#1e3f61] transition"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
