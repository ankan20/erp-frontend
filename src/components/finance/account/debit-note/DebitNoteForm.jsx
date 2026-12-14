"use client";

import { useEffect, useRef, useState } from "react";
import { Controller, useFieldArray } from "react-hook-form";
import { useFormWithToast as useForm } from "@/hooks/useFormWithToast";
import { z }             from "zod";
import { zodResolver }   from "@hookform/resolvers/zod";
import { toast }         from "sonner";
import { useRouter }     from "next/navigation";
import {
  PanelLeftClose, PanelLeftOpen, Plus, Trash2, List,
} from "lucide-react";
import { EdoxMark } from "@/components/common/EdoxLoader";

import SaveButton          from "@/components/common/SaveButton";
import SaveDraftButton     from "@/components/common/SaveDraftButton";
import EditButton          from "@/components/common/EditButton";
import DeleteRequestButton from "@/components/common/DeleteRequestButton";
import PMSection           from "@/components/project-management/common/PMSection";
import PMFormRow           from "@/components/project-management/common/PMFormRow";
import PMDateInput         from "@/components/project-management/common/PMDateInput";
import PMTextarea          from "@/components/project-management/common/PMTextarea";
import PMInput             from "@/components/project-management/common/PMInput";
import AmountInput         from "@/components/common/AmountInput";
import GstInput            from "@/components/common/GstInput";
import SearchableSelect    from "@/components/common/SearchableSelect";
import ExpandableTextCell  from "@/components/project-management/common/ExpandableTextCell";
import AccountGstTable, { DEFAULT_GST_LINES } from "@/components/finance/account/common/AccountGstTable";
import AccountingJournalTable from "@/components/finance/account/common/AccountingJournalTable";
import DebitNoteOrderPickerModal from "./DebitNoteOrderPickerModal";

const DEBIT_GST_LINES = [
  { ...DEFAULT_GST_LINES[0], ccName: "Input-IGST" },
  { ...DEFAULT_GST_LINES[1], ccName: "Input-CGST" },
  { ...DEFAULT_GST_LINES[2], ccName: "Input-SGST" },
];

const toInputCcName = (name = "") => name.replace(/^Output-/i, "Input-");

// Strip time component from API date strings (e.g. "2025-10-15 00:00" → "2025-10-15")
const toDateOnly = (v) => {
  if (!v) return "";
  const s = String(v).trim();
  if (s.length > 10 && (s[10] === " " || s[10] === "T")) return s.slice(0, 10);
  return s;
};

import { ACC }             from "@/components/finance/account/common/accountTheme";
import { amountToWordsIN } from "@/lib/amountToWords";
import { formatAmount }    from "@/helper/numberFormatter";
import { apiRequest }      from "@/lib/apiClient";
import { API_ENDPOINTS }   from "@/config/api.config";
import { getLocalStorage } from "@/lib/localStorage";
import { DEBIT_NOTE_OPTIONS, DN_CODE_BY_NAME } from "./debitNoteOptions";
import { useColumnResize } from "@/hooks/useColumnResize";
import { zodDate } from "@/lib/dateUtils";
import { useCopySource, forCopy, copyLoadedToast } from "@/lib/copyRecord";

// ─── helpers ──────────────────────────────────────────────────────────────────
const fmt = (val) => {
  const n = Number(val);
  if (isNaN(n)) return "0.00";
  return n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const cellCls = (disabled) =>
  `w-full h-[26px] text-[12px] px-1.5 outline-none rounded-sm border-0 ${
    disabled
      ? "bg-[#edf8ed] text-gray-500"
      : "bg-transparent focus:bg-white focus:border focus:border-[#93b5cc]"
  }`;

const ROW   = "flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-1.5";
const LABEL = `rounded-sm border border-gray-300 px-3 py-[7px] text-[13px] font-semibold sm:flex-1 ${ACC.summaryLabelBg}`;
const VALUE = "rounded-sm border border-gray-300 px-3 py-[7px] text-[13px] text-right font-semibold sm:w-[180px] sm:shrink-0";

const EMPTY_ITEM = { slNo: 1, ccCode: "", ccName: "", description: "", basicAmount: 0, gstPercent: 18 };

// CC options formatted for SearchableSelect
const CC_OPTIONS = DEBIT_NOTE_OPTIONS.map((o) => ({
  value: o.ccCode,
  label: o.ccName,
  ccCode: o.ccCode,
  ccName: o.ccName,
}));

// ─── Schema ───────────────────────────────────────────────────────────────────
const itemSchema = z.object({
  slNo:        z.number(),
  ccCode:      z.string().min(1, "Required"),
  ccName:      z.string().min(1, "Required"),
  description: z.string().optional().default(""),
  basicAmount: z.coerce.number().min(0).default(0),
  gstPercent:  z.coerce.number().min(0).max(100).default(0),
});

const gstLineSchema = z.object({
  gstType:     z.string().optional().default(""),
  ccCode:      z.string().optional().default(""),
  ccName:      z.string().optional().default(""),
  description: z.string().optional().default(""),
  percent:     z.coerce.number().default(0),
  gstAmount:   z.coerce.number().default(0),
  isSelected:  z.boolean().default(false),
});

const schema = z.object({
  entryDate:      zodDate(z, "entryDate", true),
  vendorId:       z.number().nullable().optional(),
  vendorName:     z.string().optional().default(""),
  brrId:          z.number().nullable().optional(),
  brrNo:          z.string().optional().default(""),
  orderNumber:    z.string().optional().default(""),
  orderDate:      zodDate(z, "orderDate").default(""),
  billNumber:     z.string().optional().default(""),
  billDate:       zodDate(z, "billDate").default(""),
  creditNoteNo:   z.string().optional().default(""),
  creditNoteDate: zodDate(z, "creditNoteDate").default(""),
  remarks:        z.string().optional().default(""),
  items:          z.array(itemSchema).min(1, "At least one item is required"),
  gstLines:       z.array(gstLineSchema).length(3),
});

const DEFAULT_VALUES = {
  entryDate:      "",
  vendorId:       null,
  vendorName:     "",
  brrId:          null,
  brrNo:          "",
  orderNumber:    "",
  orderDate:      "",
  billNumber:     "",
  billDate:       "",
  creditNoteNo:   "",
  creditNoteDate: "",
  remarks:        "",
  items:          [{ ...EMPTY_ITEM }],
  gstLines:       DEBIT_GST_LINES,
};

// ─── Component ────────────────────────────────────────────────────────────────
export default function DebitNoteForm({ mode = "create", noteId, onAfterSubmit, onUuid }) {
  const copyFromId = useCopySource();
  const isCopy     = mode === "create" && !!copyFromId;

  const router      = useRouter();
  const isViewMode  = mode === "view" || mode === "approver";
  const projectCode = getLocalStorage("projectInfo")?.projectCode || "";

  const [isEditing,   setIsEditing]   = useState(mode === "create");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [allowSubmit, setAllowSubmit] = useState(mode === "edit");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [dnNo,        setDnNo]        = useState("");
  const [isLoading,   setIsLoading]   = useState(mode !== "create");

  // Pickers / dropdowns state
  const [vendors,       setVendors]       = useState([]);
  const [vendorGstinOverride, setVendorGstinOverride] = useState("");
  const [orderPickerOpen, setOrderPickerOpen] = useState(false);

  const {
    register, control, handleSubmit, reset, watch, setValue,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: DEFAULT_VALUES });

  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const { tableRef } = useColumnResize();

  const disabled     = isViewMode || !isEditing || isSubmitting || isSubmitted;
  const watchedItems = watch("items") || [];
  const gstLines     = watch("gstLines") || DEBIT_GST_LINES;
  const watchVendorId = watch("vendorId");
  const watchVendorName = watch("vendorName");

  const basicTotal    = watchedItems.reduce((s, it) => s + Number(it?.basicAmount || 0), 0);
  const itemsGstTotal = watchedItems.reduce((s, it) => s + Number(it?.basicAmount || 0) * Number(it?.gstPercent || 0) / 100, 0);
  const isIGST        = !!gstLines[0]?.isSelected;
  const isCGSTSGST    = !!gstLines[1]?.isSelected;
  const gstTotal      = (isIGST || isCGSTSGST) ? itemsGstTotal : 0;
  const totalAmt      = basicTotal + gstTotal;

  // Load creditor vendors using existing /master/ledger/list?type=creditor
  // gstin is now included in the list response
  useEffect(() => {
    apiRequest({ url: `${API_ENDPOINTS.MASTER.GET_ALL_LEDGER}?type=creditor`, method: "GET" })
      .then((r) => {
        const normalized = (r.data || []).map((v) => ({
          id:         v.ledgerId,
          vendorName: v.ledgerName || "",
          gstin:      v.gstin      || "",
        }));
        setVendors(normalized);
      })
      .catch(() => {});
  }, []);

  const vendorGstin = watchVendorId
    ? (vendors.find((v) => v.id === watchVendorId)?.gstin || vendorGstinOverride || "")
    : "";

  // ── Fetch detail (edit / view) ────────────────────────────────────────────
  useEffect(() => {
    const loadId = isCopy ? copyFromId : noteId;
    if ((mode === "create" && !isCopy) || !loadId) return;
    setIsLoading(true);
    apiRequest({ url: `${API_ENDPOINTS.FINANCE.DEBIT_NOTE.GET_BY_ID}${loadId}`, method: "GET" })
      .then((res) => {
        const d = res.data || {};
        reset({
          entryDate:      toDateOnly(d.entryDate),
          vendorId:       d.vendorId    || null,
          vendorName:     d.vendorName  || "",
          brrId:          d.brrId       || null,
          brrNo:          d.brrNo       || "",
          orderNumber:    d.orderNumber || "",
          orderDate:      toDateOnly(d.orderDate),
          billNumber:     d.billNumber  || "",
          billDate:       toDateOnly(d.billDate),
          creditNoteNo:   d.creditNoteNo || "",
          creditNoteDate: toDateOnly(d.creditNoteDate),
          remarks:        d.remarks        || "",
          items: (d.items || []).map((it, i) => ({
            slNo:        i + 1,
            ccCode:      it.ccCode      || "",
            ccName:      it.ccName      || "",
            description: it.description || "",
            basicAmount: Number(it.basicAmount || 0),
            gstPercent:  Number(it.gstPercent  || 0),
          })),
          gstLines: d.gstLines?.length === 3
            ? d.gstLines.map((l) => ({
                gstType:     l.gstType    || "",
                ccCode:      l.ccCode     || "",
                ccName:      toInputCcName(l.ccName || ""),
                description: l.description || "",
                percent:     Number(l.percent   || 0),
                gstAmount:   Number(l.gstAmount || 0),
                isSelected:  !!l.isSelected,
              }))
            : DEBIT_GST_LINES,
        });
        // Restore GSTIN display
        if (d.vendorGstn) setVendorGstinOverride(d.vendorGstn);

        if (isCopy) { copyLoadedToast(d.debitNoteNo); setIsLoading(false); return; }
        const locked = d.workflowStatus && !["Draft", "Reback"].includes(d.workflowStatus);
        setIsSubmitted(locked);
        setAllowSubmit(!locked);
        if (d.debitNoteNo)   setDnNo(d.debitNoteNo);
        if (d.debitNoteUuid && onUuid) onUuid(d.debitNoteUuid);
        setIsLoading(false);
      })
      .catch(() => { toast.error("Failed to load debit note details"); setIsLoading(false); });
  }, [copyFromId, noteId, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Order picker handler ──────────────────────────────────────────────────
  const handleOrderSelect = (brr) => {
    setValue("brrId",       brr.brrId,          { shouldDirty: true });
    setValue("brrNo",       brr.brrNo || "",     { shouldDirty: true });
    setValue("orderNumber", brr.orderNo || "",   { shouldDirty: true });
    setValue("orderDate",   brr.orderDate || "", { shouldDirty: true });
    setValue("billNumber",  brr.partyBillNo || "", { shouldDirty: true });
    setValue("billDate",    brr.partyDate   || "", { shouldDirty: true });
    if (brr.vendorId) {
      setValue("vendorId",   brr.vendorId,   { shouldDirty: true });
      setValue("vendorName", brr.vendorName, { shouldDirty: true });
      const v = vendors.find((x) => x.id === brr.vendorId);
      setVendorGstinOverride(v?.gstin || brr.vendorGstin || "");
    }
  };

  // ── Vendor select handler ─────────────────────────────────────────────────
  const handleVendorSelect = (vendorId) => {
    const v = vendors.find((x) => x.id === vendorId);
    setValue("vendorId",   vendorId,           { shouldDirty: true });
    setValue("vendorName", v?.vendorName || "", { shouldDirty: true });
    setVendorGstinOverride(v?.gstin || "");
  };

  // ── Save Draft ────────────────────────────────────────────────────────────
  const onSave = async (v) => {
    const url    = mode === "create"
      ? API_ENDPOINTS.FINANCE.DEBIT_NOTE.CREATE
      : `${API_ENDPOINTS.FINANCE.DEBIT_NOTE.EDIT}${noteId}`;
    const method = mode === "create" ? "POST" : "PUT";

    const payload = {
      projectCode,
      entryDate:      v.entryDate,
      vendorId:       v.vendorId   || null,
      brrId:          v.brrId       || null,
      creditNoteNo:   v.creditNoteNo   || "",
      creditNoteDate: v.creditNoteDate || "",
      remarks:        v.remarks || "",
      items:          v.items.map((it, i) => ({ ...it, slNo: i + 1 })),
      gstLines:       v.gstLines,
    };

    try {
      const res = await apiRequest({ url, method, data: payload });
      toast.success(mode === "create" ? "Debit note saved as draft" : "Debit note updated");
      setAllowSubmit(true);
      setIsEditing(false);
      onAfterSubmit?.();
      if (res?.data?.debitNoteUuid && onUuid) onUuid(res.data.debitNoteUuid);
      if (mode === "create") {
        const newId = res.data?.id;
        if (newId)
          setTimeout(() => router.push(`/finance-management/account/debit-note/${newId}`), 400);
      }
    } catch (err) {
      toast.error(err?.message || "Failed to save");
    }
  };

  // ── Submit for Approval ───────────────────────────────────────────────────
  const onSubmitForApproval = async () => {
    try {
      await apiRequest({ url: `${API_ENDPOINTS.FINANCE.DEBIT_NOTE.SUBMIT}${noteId}`, method: "POST" });
      toast.success("Debit note submitted for approval");
      setIsSubmitted(true);
      setAllowSubmit(false);
      onAfterSubmit?.();
    } catch (err) {
      toast.error(err?.message || "Failed to submit");
    }
  };

  const handleEdit = () => {
    if (isEditing) { reset(); setIsEditing(false); }
    else setIsEditing(true);
  };

  // ── Accounting journal entries (derived from items + selected GST lines) ──
  const ccJournalEntries = watchedItems
    .filter((it) => it?.ccName && Number(it?.basicAmount || 0) > 0)
    .map((it) => ({
      ccCode: it.ccCode || "",
      ccName: it.ccName || "",
      amount: Number(it.basicAmount || 0),
    }));

  const gstJournalEntries = (gstLines || [])
    .filter((gl) => gl?.isSelected && Number(gl?.gstAmount || 0) > 0)
    .map((gl) => ({
      ccCode: gl.ccCode || gl.gstType || "",
      ccName: gl.ccName || gl.gstType || "",
      amount: Number(gl.gstAmount || 0),
    }));

  const journalEntries = [...ccJournalEntries, ...gstJournalEntries];

  const vendorDisplayName = watchVendorName || "— Select Vendor —";

  // ── Render ────────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-[300px]">
        <EdoxMark size={32} />
      </div>
    );
  }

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

        {/* ── LEFT PANEL ──────────────────────────────────────────────────── */}
        <div className={`w-full erp-split-panel space-y-2 ${!sidebarOpen ? "erp-split-closed" : ""}`} style={{ "--erp-panel-w": "380px" }}>

          {/* Debit Note Details */}
          <PMSection title="Debit Note Details:">
            <PMFormRow label="DN No." labelWidth="sm:w-[150px] sm:min-w-[150px]">
              <PMInput value={dnNo || "[Auto]"} disabled readOnly />
            </PMFormRow>
            <PMFormRow label="Entry Date" required={!disabled} labelWidth="sm:w-[150px] sm:min-w-[150px]">
              <Controller
                name="entryDate"
                control={control}
                render={({ field }) => (
                  <PMDateInput {...field} disabled={disabled} hasError={errors.entryDate} className="max-w-[200px]" />
                )}
              />
            </PMFormRow>
          </PMSection>

          {/* Vendor Details */}
          <PMSection title="Vendor Details:">
            <PMFormRow label="Party (Creditor)" required={!disabled} labelWidth="sm:w-[150px] sm:min-w-[150px]">
              <Controller
                name="vendorId"
                control={control}
                render={({ field }) => (
                  <SearchableSelect
                    options={vendors}
                    value={field.value}
                    onChange={(v) => handleVendorSelect(v)}
                    disabled={disabled}
                    placeholder="Select Creditor"
                    labelKey="vendorName"
                    valueKey="id"
                    searchKeys={["vendorName"]}
                    className="text-[12px]"
                  />
                )}
              />
            </PMFormRow>
            <PMFormRow label="Vendor GSTIN" labelWidth="sm:w-[150px] sm:min-w-[150px]">
              <PMInput value={vendorGstin || "—"} disabled readOnly placeholder="Auto from vendor" />
            </PMFormRow>
          </PMSection>

          {/* Bill / Order Details */}
          <PMSection title="Bill Details:">
            <PMFormRow label="BRR No" labelWidth="sm:w-[150px] sm:min-w-[150px]">
              <div className="flex items-center gap-1 flex-1">
                <PMInput
                  value={watch("brrNo") || ""}
                  disabled
                  readOnly
                  placeholder="Select bill from picker →"
                  className="flex-1"
                />
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => setOrderPickerOpen(true)}
                    title="Pick Bill (BRR)"
                    className="shrink-0 p-1.5 rounded border border-[#3b6ea5] text-[#3b6ea5] hover:bg-[#e8f0fa] transition"
                  >
                    <List size={14} />
                  </button>
                )}
              </div>
            </PMFormRow>
            <PMFormRow label="Bill Number" labelWidth="sm:w-[150px] sm:min-w-[150px]">
              <PMInput
                value={watch("billNumber") || ""}
                disabled
                readOnly
                placeholder="Auto from BRR"
              />
            </PMFormRow>
            <PMFormRow label="Order Number" labelWidth="sm:w-[150px] sm:min-w-[150px]">
              <PMInput
                value={watch("orderNumber") || ""}
                disabled
                readOnly
                placeholder="Auto from BRR"
                className="flex-1"
              />
            </PMFormRow>
            <PMFormRow label="Order Date" labelWidth="sm:w-[150px] sm:min-w-[150px]">
              <PMDateInput value={watch("orderDate") || ""} readOnly disabled className="max-w-[200px]" />
            </PMFormRow>
            <PMFormRow label="Bill Date" labelWidth="sm:w-[150px] sm:min-w-[150px]">
              <PMDateInput value={watch("billDate") || ""} readOnly disabled className="max-w-[200px]" />
            </PMFormRow>
          </PMSection>

          {/* Credit Note */}
          <PMSection title="Credit Note Details:">
            <PMFormRow label="Credit Note No" labelWidth="sm:w-[150px] sm:min-w-[150px]">
              <Controller
                name="creditNoteNo"
                control={control}
                render={({ field }) => (
                  <PMInput {...field} disabled={disabled} placeholder="Credit Note No" fieldLabel="Credit Note No" />
                )}
              />
            </PMFormRow>
            <PMFormRow label="Credit Note Date" labelWidth="sm:w-[150px] sm:min-w-[150px]">
              <Controller
                name="creditNoteDate"
                control={control}
                render={({ field }) => (
                  <PMDateInput {...field} disabled={disabled} className="max-w-[200px]" />
                )}
              />
            </PMFormRow>
          </PMSection>
        </div>

        {/* ── RIGHT PANEL ─────────────────────────────────────────────────── */}
        <div className="flex-1 min-w-0 space-y-2">

          {/* Accounting Journal */}
          <AccountingJournalTable
            debtorName={vendorDisplayName}
            entries={journalEntries}
            totalDr={totalAmt}
            totalCr={totalAmt}
            disabled={disabled}
            emptyText="Add items below to generate accounting entries"
          />

          {/* BASIC / Items table */}
          <div className="border border-gray-300 rounded-sm overflow-hidden">
            <div className={`${ACC.basicHeader} px-3 py-[5px]`}>
              <span className={ACC.sectionTitle}>BASIC</span>
            </div>
            <div className="overflow-x-auto">
              <table ref={tableRef} className="w-full min-w-[700px] border-collapse text-[12px]">
                <thead className="sticky top-0 z-10">
                  <tr className={ACC.tableHead}>
                    <th className="border border-gray-300 px-2 py-1.5 text-center font-semibold w-[40px]">SL</th>
                    <th className="border border-gray-300 px-2 py-1.5 text-left  font-semibold w-[72px]">CC Code</th>
                    <th className="border border-gray-300 px-2 py-1.5 text-left  font-semibold">CC Name / Description</th>
                    <th className="border border-gray-300 px-2 py-1.5 text-right font-semibold w-[100px]">Basic (₹)</th>
                    <th className="border border-gray-300 px-2 py-1.5 text-center font-semibold w-[72px]">GST %</th>
                    <th className="border border-gray-300 px-2 py-1.5 text-right font-semibold w-[100px]">GST Amt (₹)</th>
                    <th className="border border-gray-300 px-2 py-1.5 text-right font-semibold w-[100px]">Total (₹)</th>
                    {!disabled && <th className="border border-gray-300 px-2 py-1.5 w-[32px]" />}
                  </tr>
                </thead>
                <tbody>
                  {fields.length === 0 ? (
                    <tr>
                      <td colSpan={disabled ? 7 : 8} className="border border-gray-200 py-6 text-center text-[#bbb] italic">
                        No items — click &ldquo;Add Row&rdquo; to begin
                      </td>
                    </tr>
                  ) : (
                    fields.map((field, idx) => {
                      const basic    = Number(watchedItems[idx]?.basicAmount || 0);
                      const gstPct   = Number(watchedItems[idx]?.gstPercent  || 0);
                      const gstAmt   = basic * gstPct / 100;
                      const rowTotal = basic + gstAmt;
                      return (
                        <tr key={field.id} className={idx % 2 === 0 ? "bg-white" : "bg-[#f7f9fc]"}>
                          <td className="border border-gray-200 px-2 py-[3px] text-center align-middle">{idx + 1}</td>

                          {/* CC Code — auto from select */}
                          <td className="border border-gray-200 p-0.5 align-middle">
                            <input
                              type="text"
                              value={watchedItems[idx]?.ccCode ?? ""}
                              readOnly
                              placeholder="Auto"
                              className="w-full h-[26px] text-[12px] px-1.5 outline-none rounded-sm border-0 bg-[#f3f4f6] text-gray-500 cursor-default"
                            />
                          </td>

                          {/* CC Name searchable select + Description */}
                          <td className="border border-gray-200 p-0 min-w-[180px] align-top" style={{ maxWidth: "240px" }}>
                            <Controller
                              name={`items.${idx}.ccCode`}
                              control={control}
                              render={() => (
                                <SearchableSelect
                                  options={CC_OPTIONS}
                                  value={watchedItems[idx]?.ccCode || ""}
                                  onChange={(code) => {
                                    const opt = CC_OPTIONS.find((o) => o.value === code);
                                    setValue(`items.${idx}.ccCode`, code, { shouldDirty: true });
                                    setValue(`items.${idx}.ccName`, opt?.ccName || "", { shouldDirty: true });
                                  }}
                                  disabled={disabled}
                                  placeholder="— Select Type —"
                                  labelKey="label"
                                  valueKey="value"
                                  searchKeys={["label", "value"]}
                                  className="text-[12px] border-0 rounded-none"
                                />
                              )}
                            />
                            <Controller
                              name={`items.${idx}.description`}
                              control={control}
                              render={({ field: f }) => (
                                <ExpandableTextCell
                                  value={f.value || ""}
                                  onChange={disabled ? undefined : f.onChange}
                                  disabled={disabled}
                                  placeholder="Description"
                                  label="Description"
                                  textSize="text-[11px]"
                                  className="text-gray-500"
                                />
                              )}
                            />
                          </td>

                          {/* Basic Amount */}
                          <td className="border border-gray-200 p-0.5 align-middle">
                            <AmountInput
                              {...register(`items.${idx}.basicAmount`)}
                              value={watchedItems[idx]?.basicAmount ?? ""}
                              disabled={disabled}
                              placeholder="0.00"
                              className={`${cellCls(disabled)} text-right`}
                            />
                          </td>

                          {/* GST % */}
                          <td className="border border-gray-200 p-0.5 align-middle">
                            <GstInput
                              {...register(`items.${idx}.gstPercent`)}
                              value={watchedItems[idx]?.gstPercent ?? ""}
                              disabled={disabled}
                              placeholder="0"
                              className={`${cellCls(disabled)} text-center`}
                            />
                          </td>

                          {/* GST Amount */}
                          <td className="border border-gray-200 px-2 py-[3px] text-right align-middle bg-[#fff8ed] text-gray-700 font-medium">
                            {formatAmount(gstAmt)}
                          </td>

                          {/* Total Amount */}
                          <td className="border border-gray-200 px-2 py-[3px] text-right align-middle bg-[#edf8ed] text-gray-700 font-medium whitespace-nowrap">
                            {formatAmount(rowTotal)}
                          </td>

                          {/* Delete */}
                          {!disabled && (
                            <td className="border border-gray-200 px-1 py-[3px] text-center align-middle">
                              <button
                                type="button"
                                onClick={() => remove(idx)}
                                className="p-0.5 text-red-400 hover:text-red-600 transition rounded"
                                title="Remove row"
                              >
                                <Trash2 size={13} />
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}

                  {/* Total row */}
                  <tr className={`${ACC.tableHead} font-semibold`}>
                    <td colSpan={3} className="border border-gray-300 px-2 py-1.5 text-right text-[12px]">TOTAL</td>
                    <td className="border border-gray-300 px-2 py-1.5 text-right text-[12px]">{fmt(basicTotal)}</td>
                    <td className="border border-gray-300" />
                    <td className="border border-gray-300 px-2 py-1.5 text-right text-[12px]">
                      {fmt(watchedItems.reduce((s, it) => s + Number(it?.basicAmount || 0) * Number(it?.gstPercent || 0) / 100, 0))}
                    </td>
                    <td className="border border-gray-300 px-2 py-1.5 text-right text-[12px]">
                      {fmt(watchedItems.reduce((s, it) => { const b = Number(it?.basicAmount || 0); return s + b + b * Number(it?.gstPercent || 0) / 100; }, 0))}
                    </td>
                    {!disabled && <td className="border border-gray-300" />}
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Add Row */}
            {!disabled && (
              <div className="flex justify-end px-3 py-2 border-t border-gray-200">
                <button data-shortcut="add-row" title="Shortcut: Alt+I"
                  type="button"
                  onClick={() => append({ slNo: fields.length + 1, ccCode: "", ccName: "", description: "", basicAmount: 0, gstPercent: 18 })}
                  className="inline-flex items-center gap-1 text-[12px] px-3 py-1 rounded-sm bg-[#3b6ea5] text-white hover:bg-[#2e5a8e] transition"
                >
                  <Plus size={13} />
                  Add Row
                </button>
              </div>
            )}
          </div>

          {/* GST table */}
          <AccountGstTable
            watch={watch}
            setValue={setValue}
            control={control}
            disabled={disabled}
            basicTotal={basicTotal}
            actualGstTotal={itemsGstTotal}
            showDescription={false}
            showPercent={false}
          />

          {/* Summary */}
          <div className="space-y-1.5">
            <div className={ROW}>
              <div className={LABEL}>Basic Amount</div>
              <div className={`${VALUE} ${ACC.summaryValueBg}`}>{fmt(basicTotal)}</div>
            </div>
            <div className={ROW}>
              <div className={LABEL}>GST Amount</div>
              <div className={`${VALUE} ${ACC.summaryValueBg}`}>{fmt(gstTotal)}</div>
            </div>
            <div className={ROW}>
              <div className={`${LABEL} font-bold`}>TOTAL (Rs.)</div>
              <div className={`${VALUE} ${ACC.totalValueBg} font-bold`}>{fmt(totalAmt)}</div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-stretch gap-1 sm:gap-1.5">
              <div className={`rounded-sm border border-gray-300 px-3 py-[7px] text-[13px] font-semibold sm:w-[180px] sm:shrink-0 ${ACC.wordsLabelBg}`}>
                Amount (In word)
              </div>
              <div className={`flex-1 rounded-sm border border-gray-300 px-3 py-[7px] text-[12px] leading-relaxed italic ${ACC.wordsValueBg}`}>
                {totalAmt > 0
                  ? amountToWordsIN(totalAmt)
                  : <span className="text-gray-400 not-italic">Auto Generated number to word</span>}
              </div>
            </div>
          </div>

          {/* Remarks */}
          <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-1.5">
            <div className={`rounded-sm border border-gray-300 px-3 py-[7px] text-[13px] font-semibold sm:w-[180px] sm:shrink-0 ${ACC.summaryLabelBg}`}>
              Remarks
            </div>
            <Controller name="remarks" control={control} render={({ field }) => (
              <PMTextarea
                value={field.value || ""}
                onChange={field.onChange}
                disabled={disabled}
                placeholder="Text"
                rows={2}
                maxRows={6}
                className="flex-1 w-full"
              />
            )} />
          </div>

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
                confirmationTitle="Submit Debit Note?"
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
                  moduleCode="DEBIT_NOTE"
                  recordId={Number(noteId)}
                  onDeleted={() => router.back()}
                />
              )}
            </div>
          )}
        </div>
      </div>

      {/* Order Picker Modal */}
      <DebitNoteOrderPickerModal
        open={orderPickerOpen}
        onClose={() => setOrderPickerOpen(false)}
        onSelect={handleOrderSelect}
        projectCode={projectCode}
        vendorId={watchVendorId}
        selectedOrderId={watch("brrId")}
      />
    </div>
  );
}
