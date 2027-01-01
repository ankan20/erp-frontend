"use client";

/**
 * Debit note and credit note: one form.
 *   Debit note   creditor → order (material / service) → purchase invoice
 *   Credit note  debtor → sale order → sale invoice
 * The invoice gives the accounts (CC), the GST type and how much can still be used. The same rules are
 * checked again by the server (finance/invoices/notes.py).
 */

import { useEffect, useMemo, useState } from "react";
import { Controller, useFieldArray } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { List, PanelLeftClose, PanelLeftOpen, Plus, Trash2 } from "lucide-react";

import { useFormWithToast as useForm } from "@/hooks/useFormWithToast";
import { useColumnResize } from "@/hooks/useColumnResize";
import { goBack } from "@/lib/pageTrail";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { getLocalStorage } from "@/lib/localStorage";
import { zodDate } from "@/lib/dateUtils";
import { amountToWordsIN } from "@/lib/amountToWords";
import { useCopySource, copyLoadedToast } from "@/lib/copyRecord";
import { formatAmount } from "@/helper/numberFormatter";
import { EdoxMark } from "@/components/common/EdoxLoader";
import SaveButton from "@/components/common/SaveButton";
import SaveDraftButton from "@/components/common/SaveDraftButton";
import EditButton from "@/components/common/EditButton";
import DeleteRequestButton from "@/components/common/DeleteRequestButton";
import SearchableSelect from "@/components/common/SearchableSelect";
import AmountInput from "@/components/common/AmountInput";
import GstInput from "@/components/common/GstInput";
import PMSection from "@/components/project-management/common/PMSection";
import PMFormRow from "@/components/project-management/common/PMFormRow";
import PMInput from "@/components/project-management/common/PMInput";
import PMDateInput from "@/components/project-management/common/PMDateInput";
import PMTextarea from "@/components/project-management/common/PMTextarea";
import ExpandableTextCell from "@/components/project-management/common/ExpandableTextCell";
import { lineGst, round2, sumOf } from "@/components/project-management/customer-billing/billAmounts";
import { ACC } from "@/components/finance/account/common/accountTheme";
import AccountGstTable, { DEFAULT_GST_LINES } from "@/components/finance/account/common/AccountGstTable";
import AccountingJournalTable from "@/components/finance/account/common/AccountingJournalTable";
import useProjectParties from "@/components/finance/account/common/useProjectParties";
import { InvoicePicker, OrderPicker, KIND, invoicesUrl, invoiceUrl } from "@/components/finance/account/invoice/InvoicePickers";
import useList from "@/components/finance/account/invoice/useList";

const NOTES = {
  debit: {
    kind: "purchase", title: "Debit Note", short: "DN", api: API_ENDPOINTS.FINANCE.DEBIT_NOTE, path: "/finance-management/account/debit-note",
    module: "DEBIT_NOTE", no: "debitNoteNo", uuid: "debitNoteUuid", invoiceKey: "purchaseBillId", gstName: "Input",
    partyType: "creditor", partySection: "Vendor Details:", gstinLabel: "Vendor GSTIN",
    other: { title: "Credit Note", no: "creditNoteNo", date: "creditNoteDate" },
  },
  credit: {
    kind: "sale", title: "Credit Note", short: "CN", api: API_ENDPOINTS.FINANCE.CREDIT_NOTE, path: "/finance-management/account/credit-note",
    module: "CREDIT_NOTE", no: "creditNoteNo", uuid: "creditNoteUuid", invoiceKey: "saleBillId", gstName: "Output",
    partyType: "debtor", partySection: "Party (Debtor) Details:", gstinLabel: "Debtor GSTIN",
    other: { title: "Debit Note", no: "debitNoteNo", date: "debitNoteDate" },
  },
};

const ROW = "flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-1.5";
const LABEL = `rounded-sm border border-gray-300 px-3 py-[7px] text-[13px] font-semibold sm:flex-1 ${ACC.summaryLabelBg}`;
const VALUE = "rounded-sm border border-gray-300 px-3 py-[7px] text-[13px] text-right font-semibold sm:w-[180px] sm:shrink-0";
const TD = "border border-gray-200";
const TH = "border border-gray-300 px-2 py-1.5 font-semibold";
const LW = "sm:w-[150px] sm:min-w-[150px]";
const cellCls = (disabled) =>
  `w-full h-[26px] text-[12px] px-1.5 outline-none rounded-sm border-0 ${
    disabled ? "bg-[#edf8ed] text-gray-500" : "bg-transparent focus:bg-white focus:border focus:border-[#93b5cc]"}`;
const dateOnly = (v) => String(v || "").trim().slice(0, 10);
const BLANK_ITEM = { reasonCode: "", ccCode: "", description: "", basicAmount: 0, gstPercent: 0 };
const NO_INVOICE = { invoiceId: null, invoiceNo: "", invoiceDate: "", partyInvoiceNo: "", partyInvoiceDate: "", invoiceAmount: 0 };
const NO_ORDER = { orderKey: "", orderNumber: "", orderErpNo: "" };

const schema = z.object({
  entryDate: zodDate(z, "entryDate", true),
  vendorId: z.coerce.number().nullable().optional(),
  invoiceId: z.any().refine((v) => !!v, "Select the invoice"),
  refNo: z.string().optional().default(""),
  refDate: zodDate(z, "refDate").default(""),
  remarks: z.string().optional().default(""),
  items: z.array(z.object({
    reasonCode: z.string().min(1, "Select the reason"),
    ccCode: z.string().min(1, "Select the CC code"),
    description: z.string().nullable().optional(),
    basicAmount: z.coerce.number().positive("Enter the basic amount"),
    gstPercent: z.coerce.number().min(0).max(100).default(0),
  })).min(1, "At least one item is required"),
}).passthrough();

const EMPTY = { entryDate: "", vendorId: null, vendorName: "", vendorGstn: "", ...NO_ORDER, ...NO_INVOICE, refNo: "", refDate: "", remarks: "", items: [{ ...BLANK_ITEM }] };

/** A read-only field filled by a picker button, like the other Account forms. */
function PickField({ value, placeholder, title, disabled, blocked, onPick }) {
  return (
    <div className="flex items-center gap-1 flex-1">
      <PMInput value={value || ""} disabled readOnly placeholder={placeholder} className="flex-1" />
      {!disabled && (
        <button type="button" onClick={onPick} disabled={!!blocked} title={blocked || title} aria-label={title}
          className="shrink-0 p-1.5 rounded border border-[#3b6ea5] text-[#3b6ea5] hover:bg-[#e8f0fa] transition disabled:opacity-40 disabled:cursor-not-allowed">
          <List size={14} />
        </button>
      )}
    </div>
  );
}

export default function InvoiceNoteForm({ note: which, mode = "create", noteId, onAfterSubmit, onUuid }) {
  const N = NOTES[which];
  const words = KIND[N.kind];
  const debit = which === "debit";
  const copyFromId = useCopySource();
  const isCopy = mode === "create" && !!copyFromId;
  const loadId = isCopy ? copyFromId : mode === "create" ? null : noteId;
  const router = useRouter();
  const isViewMode = mode === "view" || mode === "approver";
  const projectCode = getLocalStorage("projectInfo")?.projectCode || "";

  const [isEditing, setIsEditing] = useState(mode === "create");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [allowSubmit, setAllowSubmit] = useState(mode === "edit");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [docNo, setDocNo] = useState("");
  const [isLoading, setIsLoading] = useState(!!loadId);
  const [picker, setPicker] = useState("");               // "order" | "invoice"
  const [invoice, setInvoice] = useState(null);           // what remains on the invoice, its CCs and GST
  const [savedItems, setSavedItems] = useState([]);       // names of saved reasons / CCs, for reading
  const [savedGst, setSavedGst] = useState([]);

  const { register, control, handleSubmit, reset, watch, setValue, getValues, formState: { errors, isSubmitting } } =
    useForm({ resolver: zodResolver(schema), defaultValues: EMPTY });
  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const { tableRef } = useColumnResize();

  const disabled = isViewMode || !isEditing || isSubmitting || isSubmitted;
  const v = watch();
  const items = v.items || [];

  const { options: parties, loading: partiesLoading, none: noParty } =
    useProjectParties(N.partyType, projectCode, { id: v.vendorId, name: v.vendorName });
  const gstin = v.vendorId ? parties.find((p) => p.id === v.vendorId)?.gstin || v.vendorGstn || "" : "";
  const { rows: reasons } = useList(`${API_ENDPOINTS.FINANCE.INVOICES.REASONS}?type=${N.kind}`, "Failed to load reasons");
  const { rows: ccRows } = useList(API_ENDPOINTS.MASTER.GET_ALL_CC_CODE, "Failed to load CC codes");

  // ── accounts: the CCs of the invoice first, then the rest of CC master ──
  const ccOptions = useMemo(() => {
    const own = invoice?.ccs || [];
    const mine = new Set(own.map((c) => c.ccCode));
    const all = [
      ...own.map((c) => ({ value: c.ccCode, label: `${c.ccCode} - ${c.ccName || ""} (on this invoice)` })),
      ...ccRows.filter((c) => !c.gstAccountType && !mine.has(c.ccCode)).map((c) => ({ value: c.ccCode, label: `${c.ccCode} - ${c.ccName}` })),
    ];
    const have = new Set(all.map((c) => c.value));
    return [...all, ...savedItems.filter((i) => i.ccCode && !have.has(i.ccCode)).map((i) => ({ value: i.ccCode, label: `${i.ccCode} - ${i.ccName || ""}` }))];
  }, [invoice, ccRows, savedItems]);
  const ccName = (code) => ccRows.find((c) => c.ccCode === code)?.ccName || invoice?.ccs?.find((c) => c.ccCode === code)?.ccName
    || savedItems.find((i) => i.ccCode === code)?.ccName || "";
  const reasonOptions = [...reasons, ...savedItems.filter((i) => i.reasonCode && !reasons.some((r) => r.code === i.reasonCode))
    .map((i) => ({ code: i.reasonCode, name: i.reason }))];

  // ── amounts ──
  const basicTotal = sumOf(items, (i) => i?.basicAmount);
  const gstTotal = sumOf(items, (i) => lineGst(1, i?.basicAmount, i?.gstPercent));
  const totalAmt = round2(basicTotal + gstTotal);
  const gstTypes = invoice?.gstTypes || savedGst;
  const gstLines = DEFAULT_GST_LINES.map((g, i) => {
    const on = gstTotal > 0 && gstTypes.includes(g.gstType);
    const half = round2(gstTotal / 2);
    return { ...g, ccName: `${N.gstName}-${g.gstType}`, isSelected: on,
      gstAmount: !on ? 0 : i === 0 ? gstTotal : i === 1 ? half : round2(gstTotal - half) };
  });
  const journal = [
    ...items.filter((i) => i?.ccCode && Number(i.basicAmount) > 0).map((i) => ({ ccCode: i.ccCode, ccName: ccName(i.ccCode), amount: Number(i.basicAmount) })),
    ...gstLines.filter((g) => g.isSelected).map((g) => ({ ccCode: g.gstType, ccName: g.ccName, amount: g.gstAmount })),
  ];
  const over = !invoice || disabled ? "" : basicTotal > invoice.remainingBasic + 0.004 ? `Basic is more than the ${formatAmount(invoice.remainingBasic)} left on this invoice`
    : gstTotal > invoice.remainingGst + 0.05 ? `GST is more than the ${formatAmount(invoice.remainingGst)} left on this invoice`
    : totalAmt > invoice.remainingAmount + 1 ? `Total is more than the ${formatAmount(invoice.remainingAmount)} remaining on this invoice` : "";

  // ── a saved note (view, edit, copy) ──
  useEffect(() => {
    if (!loadId) return;
    apiRequest({ url: `${N.api.GET_BY_ID}${loadId}`, method: "GET" })
      .then((res) => {
        const d = res.data || {};
        setSavedItems(d.items || []);
        setSavedGst((d.gstLines || []).filter((g) => g.isSelected).map((g) => g.gstType));
        reset({
          ...EMPTY, entryDate: dateOnly(d.entryDate), vendorId: d.vendorId || null, vendorName: d.vendorName || "", vendorGstn: d.vendorGstn || "",
          orderKey: d.orderKey || "", orderNumber: d.orderNumber || "", orderErpNo: d.orderErpNo || "",
          invoiceId: d.invoiceId || null, invoiceNo: d.invoiceNo || "", invoiceDate: dateOnly(d.invoiceDate),
          partyInvoiceNo: d.partyInvoiceNo || "", partyInvoiceDate: dateOnly(d.partyInvoiceDate), invoiceAmount: d.invoiceAmount || 0,
          refNo: d[N.other.no] || "", refDate: dateOnly(d[N.other.date]), remarks: d.remarks || "",
          items: (d.items || []).map((i) => ({ reasonCode: i.reasonCode || "", ccCode: i.ccCode || "", description: i.description || "",
            basicAmount: Number(i.basicAmount || 0), gstPercent: Number(i.gstPercent || 0) })),
        });
        if (isCopy) { copyLoadedToast(d[N.no]); return; }
        const locked = d.workflowStatus && !["Draft", "Reback"].includes(d.workflowStatus);
        setIsSubmitted(locked);
        setAllowSubmit(!locked);
        setDocNo(d[N.no] || "");
        if (d[N.uuid]) onUuid?.(d[N.uuid]);
      })
      .catch((err) => toast.error(err?.message || `Failed to load the ${N.title.toLowerCase()}`))
      .finally(() => setIsLoading(false));
  }, [loadId]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── what remains on the invoice, without this note ──
  const invoiceId = v.invoiceId;
  const exclude = isCopy || mode === "create" ? {} : { excludeNoteId: noteId };
  useEffect(() => {
    if (!invoiceId || !projectCode) return undefined;
    let live = true;
    apiRequest({ url: invoiceUrl(N.kind, projectCode, invoiceId, exclude), method: "GET" })
      .then((r) => {
        if (!live) return;
        setInvoice(r.data);
        // new lines start with the invoice's main account and GST rate
        const own = r.data.ccs || [];
        const main = own.reduce((a, b) => (!a || b.basicAmount > a.basicAmount ? b : a), null);
        getValues("items").forEach((i, n) => {
          if (!i.ccCode && main) {
            setValue(`items.${n}.ccCode`, main.ccCode);
            if (!Number(i.basicAmount)) setValue(`items.${n}.gstPercent`, main.gstPercent);
          }
          if (!r.data.gstTypes.length && Number(i.gstPercent)) setValue(`items.${n}.gstPercent`, 0);
        });
      })
      .catch((err) => { if (live) toast.error(err?.message || "Failed to load the invoice"); });
    return () => { live = false; };
  }, [invoiceId, projectCode, isEditing]); // eslint-disable-line react-hooks/exhaustive-deps

  const put = (values) => Object.entries(values).forEach(([k, x]) => setValue(k, x, { shouldDirty: true }));

  const pickParty = (id) => {
    const p = parties.find((x) => x.id === Number(id));
    if (Number(id) === getValues("vendorId")) return;
    setInvoice(null);
    put({ vendorId: p?.id || null, vendorName: p?.name || "", vendorGstn: p?.gstin || "", ...NO_ORDER, ...NO_INVOICE });
  };

  const pickInvoice = (r) => {
    const o = r.orders.find((x) => x.key === getValues("orderKey")) || r.orders[0];
    setInvoice(null);
    put({
      vendorId: r.partyId, vendorName: r.partyName || "", vendorGstn: r.partyGstin || "",
      orderKey: o?.key || "", orderNumber: o?.orderNo || "", orderErpNo: o?.erpNo || "",
      invoiceId: r.invoiceId, invoiceNo: r.invoiceNo, invoiceDate: dateOnly(r.invoiceDate),
      partyInvoiceNo: r.partyInvoiceNo || "", partyInvoiceDate: dateOnly(r.partyInvoiceDate), invoiceAmount: r.totalAmount,
    });
    // accounts of another invoice do not fit this one
    getValues("items").forEach((_, n) => setValue(`items.${n}.ccCode`, ""));
  };

  const pickOrder = async (o) => {
    setInvoice(null);
    put({ vendorId: o.partyId, vendorName: o.partyName || "", vendorGstn: o.partyGstin || "", orderKey: o.key, orderNumber: o.orderNo || "", orderErpNo: o.erpNo || "", ...NO_INVOICE });
    try {      // an order with one open invoice needs no second pick
      const open = ((await apiRequest({ url: invoicesUrl(N.kind, projectCode, o.partyId, o.key, exclude), method: "GET" })).data || []).filter((r) => r.remainingAmount > 0);
      if (open.length === 1 && getValues("orderKey") === o.key && !getValues("invoiceId")) pickInvoice(open[0]);
    } catch { /* the invoice can still be picked by hand */ }
  };

  const onSave = async (x) => {
    if (over) { toast.error(over); return; }
    try {
      const res = await apiRequest({
        url: mode === "create" ? N.api.CREATE : `${N.api.EDIT}${noteId}`, method: mode === "create" ? "POST" : "PUT",
        data: {
          projectCode, entryDate: x.entryDate, vendorId: x.vendorId, [N.invoiceKey]: x.invoiceId,
          [N.other.no]: x.refNo || "", [N.other.date]: x.refDate || "", remarks: x.remarks || "",
          items: x.items.map((i) => ({ reasonCode: i.reasonCode, ccCode: i.ccCode, description: i.description || "",
            basicAmount: Number(i.basicAmount), gstPercent: Number(i.gstPercent || 0) })),
        },
      });
      toast.success(mode === "create" ? `${N.title} saved as draft` : `${N.title} updated`);
      setAllowSubmit(true);
      setIsEditing(false);
      onAfterSubmit?.();
      reset(getValues());
      if (res?.data?.[N.uuid]) onUuid?.(res.data[N.uuid]);
      if (mode === "create" && res.data?.id) setTimeout(() => router.push(`${N.path}/${res.data.id}`), 400);
    } catch (err) {
      toast.error(err?.message || "Failed to save");
    }
  };

  const onSubmitForApproval = async () => {
    try {
      await apiRequest({ url: `${N.api.SUBMIT}${noteId}`, method: "POST" });
      toast.success(`${N.title} submitted for approval`);
      setIsSubmitted(true);
      setAllowSubmit(false);
      onAfterSubmit?.();
    } catch (err) {
      toast.error(err?.message || "Failed to submit");
    }
  };

  if (isLoading) return <div className="flex justify-center items-center h-[300px]"><EdoxMark size={32} /></div>;

  const orderText = [v.orderNumber, v.orderErpNo !== v.orderNumber && v.orderErpNo].filter(Boolean).join(" | ");
  const needParty = debit && !v.vendorId ? "Select the creditor first" : "";

  return (
    <div className="p-3">
      <button type="button" onClick={() => setSidebarOpen((o) => !o)} data-shortcut="panel"
        title={sidebarOpen ? "Hide left panel (Alt+P)" : "Show left panel (Alt+P)"}
        className="mb-2 erp-split-toggle p-1 rounded hover:bg-gray-100 text-gray-500 transition">
        {sidebarOpen ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
      </button>

      <div className="erp-split-row flex flex-col gap-3">
        {/* ── LEFT PANEL ── */}
        <div className={`w-full erp-split-panel space-y-2 ${!sidebarOpen ? "erp-split-closed" : ""}`} style={{ "--erp-panel-w": "380px" }}>
          <PMSection title={`${N.title} Details:`}>
            <PMFormRow label={`${N.short} No.`} labelWidth={LW}><PMInput value={docNo || "[Auto]"} disabled readOnly /></PMFormRow>
            <PMFormRow label="Entry Date" required={!disabled} labelWidth={LW}>
              <Controller name="entryDate" control={control} render={({ field }) => (
                <PMDateInput {...field} disabled={disabled} hasError={errors.entryDate} className="max-w-[200px]" />)} />
            </PMFormRow>
          </PMSection>

          <PMSection title={N.partySection}>
            <PMFormRow label={`Party (${words.party})`} required={!disabled} labelWidth={LW}>
              {disabled ? <PMInput value={v.vendorName || "—"} disabled readOnly /> : (
                <SearchableSelect options={parties} value={v.vendorId} onChange={pickParty} loading={partiesLoading}
                  placeholder={noParty ? `No ${N.partyType} linked to this project` : `Select ${words.party}`}
                  labelKey="name" valueKey="id" searchKeys={["name"]} className="text-[12px]" />
              )}
            </PMFormRow>
            <PMFormRow label={N.gstinLabel} labelWidth={LW}><PMInput value={gstin || "—"} disabled readOnly /></PMFormRow>
          </PMSection>

          <PMSection title={debit ? "Bill Details:" : "Invoice Details:"}>
            <PMFormRow label={debit ? "Order Number" : "Sale Order No"} required={!disabled} labelWidth={LW}>
              <PickField value={orderText} disabled={disabled} blocked={needParty} placeholder="Select order from picker →"
                title={`Pick ${words.order}`} onPick={() => setPicker("order")} />
            </PMFormRow>
            <PMFormRow label={words.invoice} required={!disabled} labelWidth={LW}>
              <PickField value={v.invoiceNo} disabled={disabled} placeholder="Select invoice from picker →"
                blocked={needParty || (!v.orderKey ? "Select the order first" : "")}
                title={`Pick ${words.invoice}`} onPick={() => setPicker("invoice")} />
            </PMFormRow>
            <PMFormRow label="Invoice Date" labelWidth={LW}>
              <PMDateInput value={v.invoiceDate || ""} readOnly disabled className="max-w-[200px]" />
            </PMFormRow>
            {debit && (
              <>
                <PMFormRow label="Party Bill No" labelWidth={LW}><PMInput value={v.partyInvoiceNo || ""} disabled readOnly placeholder="Auto from invoice" /></PMFormRow>
                <PMFormRow label="Party Bill Date" labelWidth={LW}>
                  <PMDateInput value={v.partyInvoiceDate || ""} readOnly disabled className="max-w-[200px]" />
                </PMFormRow>
              </>
            )}
            <PMFormRow label="Invoice Amount" labelWidth={LW}>
              <PMInput value={v.invoiceId ? formatAmount(v.invoiceAmount) : ""} disabled readOnly expandable={false} placeholder="Auto from invoice" className="[&_input]:text-right" />
            </PMFormRow>
            <PMFormRow label="Remaining" labelWidth={LW}>
              <PMInput value={invoice ? formatAmount(invoice.remainingAmount) : ""} disabled readOnly expandable={false} placeholder="Auto from invoice"
                className="[&_input]:text-right [&_input]:font-semibold" />
            </PMFormRow>
          </PMSection>

          <PMSection title={`${N.other.title} Details:`}>
            <PMFormRow label={`${N.other.title} No`} labelWidth={LW}>
              <Controller name="refNo" control={control} render={({ field }) => (
                <PMInput {...field} disabled={disabled} placeholder={`${debit ? "Party's" : "Client's"} ${N.other.title.toLowerCase()} no`} fieldLabel={`${N.other.title} No`} />)} />
            </PMFormRow>
            <PMFormRow label={`${N.other.title} Date`} labelWidth={LW}>
              <Controller name="refDate" control={control} render={({ field }) => (
                <PMDateInput {...field} disabled={disabled} className="max-w-[200px]" />)} />
            </PMFormRow>
          </PMSection>
        </div>

        {/* ── RIGHT PANEL ── */}
        <div className="flex-1 min-w-0 space-y-2">
          <AccountingJournalTable debtorName={v.vendorName || `— Select ${words.party} —`} entries={journal} totalDr={totalAmt} totalCr={totalAmt}
            disabled={disabled} creditorMode={!debit} emptyText="Add items below to generate accounting entries" />

          <div className="border border-gray-300 rounded-sm overflow-hidden">
            <div className={`${ACC.basicHeader} px-3 py-[5px]`}><span className={ACC.sectionTitle}>BASIC</span></div>
            <div className="overflow-x-auto">
              <table ref={tableRef} className="w-full min-w-[760px] border-collapse text-[12px]">
                <thead className="sticky top-0 z-10">
                  <tr className={ACC.tableHead}>
                    <th className={`${TH} text-center w-[40px]`}>SL</th>
                    <th className={`${TH} text-left w-[150px]`}>CC Code</th>
                    <th className={`${TH} text-left`}>Reason / Description</th>
                    <th className={`${TH} text-right w-[110px]`}>Basic (₹)</th>
                    <th className={`${TH} text-center w-[72px]`}>GST %</th>
                    <th className={`${TH} text-right w-[100px]`}>GST Amt (₹)</th>
                    <th className={`${TH} text-right w-[110px]`}>Total (₹)</th>
                    {!disabled && <th className={`${TH} w-[32px]`} />}
                  </tr>
                </thead>
                <tbody>
                  {fields.map((f, n) => {
                    const i = items[n] || {};
                    const gst = lineGst(1, i.basicAmount, i.gstPercent);
                    return (
                      <tr key={f.id} className={n % 2 ? "bg-[#f7f9fc]" : "bg-white"}>
                        <td className={`${TD} px-2 py-[3px] text-center`}>{n + 1}</td>
                        <td className={`${TD} p-0 align-middle`} title={i.ccCode ? `${i.ccCode} - ${ccName(i.ccCode)}` : undefined}>
                          <SearchableSelect options={ccOptions} value={i.ccCode || ""} disabled={disabled}
                            onChange={(c) => setValue(`items.${n}.ccCode`, c || "", { shouldDirty: true })}
                            placeholder={invoice ? "Select CC" : "From invoice"} labelKey="label" valueKey="value" searchKeys={["label"]}
                            hasError={!!errors.items?.[n]?.ccCode} className="text-[12px] border-0 rounded-none" />
                        </td>
                        <td className={`${TD} p-0 min-w-[200px] align-top`}>
                          <SearchableSelect options={reasonOptions} value={i.reasonCode || ""} disabled={disabled}
                            onChange={(c) => setValue(`items.${n}.reasonCode`, c || "", { shouldDirty: true })}
                            placeholder="— Select Reason —" labelKey="name" valueKey="code" searchKeys={["name", "code"]}
                            hasError={!!errors.items?.[n]?.reasonCode} className="text-[12px] border-0 rounded-none" />
                          <Controller name={`items.${n}.description`} control={control} render={({ field }) => (
                            <ExpandableTextCell value={field.value || ""} onChange={disabled ? undefined : field.onChange} disabled={disabled}
                              placeholder="Description" label="Description" textSize="text-[11px]" className="text-gray-500" />)} />
                        </td>
                        <td className={`${TD} p-0.5`}>
                          <AmountInput {...register(`items.${n}.basicAmount`)} value={i.basicAmount ?? ""} disabled={disabled} placeholder="0.00" className={`${cellCls(disabled)} text-right`} />
                        </td>
                        <td className={`${TD} p-0.5`}>
                          <GstInput {...register(`items.${n}.gstPercent`)} value={i.gstPercent ?? ""} placeholder="0"
                            disabled={disabled || (!!invoice && !invoice.gstTypes.length)}
                            title={invoice && !invoice.gstTypes.length ? "This invoice has no GST" : "0 = commercial adjustment, the tax stays as it is"}
                            className={`${cellCls(disabled)} text-center`} />
                        </td>
                        <td className={`${TD} px-2 py-[3px] text-right bg-[#fff8ed] text-gray-700 font-medium`}>{formatAmount(gst)}</td>
                        <td className={`${TD} px-2 py-[3px] text-right bg-[#edf8ed] text-gray-700 font-medium whitespace-nowrap`}>{formatAmount(round2(Number(i.basicAmount || 0) + gst))}</td>
                        {!disabled && (
                          <td className={`${TD} px-1 text-center`}>
                            {fields.length > 1 && (
                              <button type="button" onClick={() => remove(n)} title="Remove row" className="p-0.5 text-red-400 hover:text-red-600 transition rounded"><Trash2 size={13} /></button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                  <tr className={`${ACC.tableHead} font-semibold`}>
                    <td colSpan={3} className="border border-gray-300 px-2 py-1.5 text-right">TOTAL</td>
                    <td className="border border-gray-300 px-2 py-1.5 text-right">{formatAmount(basicTotal)}</td>
                    <td className="border border-gray-300" />
                    <td className="border border-gray-300 px-2 py-1.5 text-right">{formatAmount(gstTotal)}</td>
                    <td className="border border-gray-300 px-2 py-1.5 text-right">{formatAmount(totalAmt)}</td>
                    {!disabled && <td className="border border-gray-300" />}
                  </tr>
                </tbody>
              </table>
            </div>
            {!disabled && (
              <div className="flex items-center justify-between gap-3 px-3 py-2 border-t border-gray-200">
                <span className={`text-[12px] ${over ? "text-red-600 font-medium" : "text-gray-500"}`} role={over ? "alert" : undefined}>
                  {over || (invoice ? `Up to ${formatAmount(invoice.remainingAmount)} can be used (basic ${formatAmount(invoice.remainingBasic)}, GST ${formatAmount(invoice.remainingGst)})` : "")}
                </span>
                <button data-shortcut="add-row" title="Shortcut: Alt+I" type="button"
                  onClick={() => append({ ...BLANK_ITEM, ccCode: items.at(-1)?.ccCode || "", gstPercent: Number(items.at(-1)?.gstPercent || 0) })}
                  className="inline-flex shrink-0 items-center gap-1 text-[12px] px-3 py-1 rounded-sm bg-[#3b6ea5] text-white hover:bg-[#2e5a8e] transition">
                  <Plus size={13} /> Add Row
                </button>
              </div>
            )}
          </div>

          {/* GST type is the invoice's own: read only */}
          <AccountGstTable watch={() => gstLines} setValue={() => {}} control={control} disabled basicTotal={basicTotal} actualGstTotal={gstTotal}
            showDescription={false} showPercent={false} />

          <div className="space-y-1.5">
            {[["Basic Amount", basicTotal, ACC.summaryValueBg], ["GST Amount", gstTotal, ACC.summaryValueBg], ["TOTAL (Rs.)", totalAmt, `${ACC.totalValueBg} font-bold`]].map(([label, value, cls]) => (
              <div key={label} className={ROW}><div className={LABEL}>{label}</div><div className={`${VALUE} ${cls}`}>{formatAmount(value)}</div></div>
            ))}
            <div className="flex flex-col sm:flex-row sm:items-stretch gap-1 sm:gap-1.5">
              <div className={`rounded-sm border border-gray-300 px-3 py-[7px] text-[13px] font-semibold sm:w-[180px] sm:shrink-0 ${ACC.wordsLabelBg}`}>Amount (In word)</div>
              <div className={`flex-1 rounded-sm border border-gray-300 px-3 py-[7px] text-[12px] leading-relaxed italic ${ACC.wordsValueBg}`}>
                {totalAmt > 0 ? amountToWordsIN(totalAmt) : <span className="text-gray-400 not-italic">Auto Generated number to word</span>}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-1.5">
            <div className={`rounded-sm border border-gray-300 px-3 py-[7px] text-[13px] font-semibold sm:w-[180px] sm:shrink-0 ${ACC.summaryLabelBg}`}>Remarks</div>
            <Controller name="remarks" control={control} render={({ field }) => (
              <PMTextarea value={field.value || ""} onChange={field.onChange} disabled={disabled} placeholder="Text" rows={2} maxRows={6} className="flex-1 w-full" />)} />
          </div>

          {!isViewMode && (
            <div className="flex items-center justify-end gap-2 pt-1 flex-wrap">
              {isEditing && <SaveDraftButton onClick={() => handleSubmit(onSave)()} loading={isSubmitting} disabled={isSubmitting} />}
              <SaveButton onClick={onSubmitForApproval} loading={isSubmitting} loadingText="Submitting..." requireConfirmation
                disabled={!allowSubmit || isEditing || isSubmitted || isSubmitting || mode === "create"} confirmationTitle={`Submit ${N.title}?`}>
                Submit
              </SaveButton>
              {mode !== "create" && !isSubmitted && (
                <EditButton onClick={() => { if (isEditing) reset(); setIsEditing(!isEditing); }} disabled={isSubmitting}>{isEditing ? "Cancel" : "Edit"}</EditButton>
              )}
              {mode === "edit" && !isEditing && (
                <DeleteRequestButton moduleCode={N.module} recordId={Number(noteId)} onDeleted={() => goBack(router)} />
              )}
            </div>
          )}
        </div>
      </div>

      {picker === "order" && (
        <OrderPicker kind={N.kind} projectCode={projectCode} exclude={exclude} partyId={v.vendorId} selectedKey={v.orderKey} onSelect={pickOrder} onClose={() => setPicker("")} />
      )}
      {picker === "invoice" && (
        <InvoicePicker kinds={[N.kind]} projectCode={projectCode} exclude={exclude} partyId={v.vendorId} orderKey={v.orderKey} selectedId={v.invoiceId}
          onSelect={pickInvoice} onClose={() => setPicker("")} />
      )}
    </div>
  );
}
