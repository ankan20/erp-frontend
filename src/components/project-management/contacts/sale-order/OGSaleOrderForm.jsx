"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import HistorySuggestButton from "@/components/common/history-suggest/HistorySuggestButton";
import { useFieldArray, Controller } from "react-hook-form";
import { useFormWithToast as useForm } from "@/hooks/useFormWithToast";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { CornerDownRight, PanelLeftClose, PanelLeftOpen, Pencil, Trash2 } from "lucide-react";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { useRouter } from "next/navigation";
import { goBack } from "@/lib/pageTrail";

import SaveButton         from "@/components/common/SaveButton";
import SaveDraftButton    from "@/components/common/SaveDraftButton";
import EditButton         from "@/components/common/EditButton";
import DeleteRequestButton from "@/components/common/DeleteRequestButton";
import FileUploadInput    from "@/components/project-management/common/FileUploadInput";
import PMSection          from "@/components/project-management/common/PMSection";
import PMFormRow          from "@/components/project-management/common/PMFormRow";
import PMInput            from "@/components/project-management/common/PMInput";
import PMDateInput        from "@/components/project-management/common/PMDateInput";
import PMTextarea         from "@/components/project-management/common/PMTextarea";
import ExpandableTextCell from "@/components/project-management/common/ExpandableTextCell";
import QtyInput           from "@/components/common/QtyInput";
import AmountInput        from "@/components/common/AmountInput";
import GstInput           from "@/components/common/GstInput";
import { formatAmount }   from "@/helper/numberFormatter";
import { AmdBadge }       from "./SaleOrderAmendments";
import { linesInOrder }   from "./orderSequence";

import SearchableSelect    from "@/components/common/SearchableSelect";
import useProjectParties   from "@/components/finance/account/common/useProjectParties";
import { apiRequest }      from "@/lib/apiClient";
import { API_ENDPOINTS }   from "@/config/api.config";
import { getLocalStorage } from "@/lib/localStorage";
import { getInputClass }   from "@/lib/formStyles";
import { useColumnResize } from "@/hooks/useColumnResize";
import { zodDate } from "@/lib/dateUtils";
import { useCopySource, forCopy, copyLoadedToast } from "@/lib/copyRecord";

// Revenue CC options for sale order items (fetched once, used for the per-item CC dropdown)
const CC_LABEL = (cc) => `${cc.ccCode} — ${cc.ccName}`;

// ── SCHEMA ────────────────────────────────────────────────────────────────────
const rowSchema = z.object({
  type:            z.enum(["boq", "non-boq"]).default("non-boq"),
  itemCode:        z.string().optional().default(""),
  itemName:        z.string().optional().default(""),
  itemDescription: z.string().optional().default(""),
  unit:            z.string().optional().default(""),
  orderQty:        z.coerce.number().min(0).optional(),
  rate:            z.coerce.number().min(0).optional(),
  gstPercent:      z.coerce.number().min(0).optional(),
  slNo:            z.any().optional(),   // order line Sl. No. (per table) — used to highlight lines
  amendmentId:     z.any().optional(),   // line added by an amendment (kept through an edit)
  amendmentNo:     z.any().optional(),
  serial:          z.any().optional(),   // number in the approved order (a deleted line keeps its own)
  changedBy:       z.any().optional(),   // amendments that changed its qty / rate
});

const schema = z.object({
  erpDocNumber:   z.string().optional(),
  ogSaleOrderDate: zodDate(z, "ogSaleOrderDate", true),
  orderNo:         z.string().max(50, "Customer Order Number can have at most 50 characters").optional(),
  orderValidity:   z.string().optional(),
  orderTitle:      z.string().min(1, "Order Title is required").max(500, "Order Title can have at most 500 characters"),
  rows:            z.array(rowSchema).min(1),
});

const DEFAULT_ROW = {
  type:            "boq",
  itemCode:        "",
  itemName:        "",
  itemDescription: "",
  unit:            "",
  orderQty:        "",
  rate:            "",
  gstPercent:      "",
};

const defaultValues = {
  erpDocNumber:   "",
  ogSaleOrderDate: "",
  orderNo:         "",
  orderValidity:   "",
  orderTitle:      "",
  rows:            [{ ...DEFAULT_ROW }],
};

// ── HELPERS ───────────────────────────────────────────────────────────────────
const rowSubtotal = (item) =>
  Number(item?.orderQty || 0) * Number(item?.rate || 0);

const mapRow = (it, type) => ({
  type,
  itemCode:        it.itemCode        || "",
  itemName:        it.itemName        || "",
  itemDescription: it.itemDescription || "",
  unit:            it.unit            || "",
  orderQty:        it.orderQty        || "",
  rate:            it.rate            || "",
  gstPercent:      it.gstPercent      || "",
  slNo:            it.slNo            || null,
  amendmentId:     it.amendmentId     || null,
  amendmentNo:     it.amendmentNo     || null,
  changedBy:       it.changedBy       || [],
  serial:          it.serial          || null,
});

// An item deleted by an amendment: crossed out, it keeps its number until another item is put there.
function CrossedRow({ r, buttons }) {
  const td = "border border-[#ccc] px-2 py-2 align-middle text-[13px] text-gray-500";
  return (
    <tr className="bg-gray-100" data-so-line={`${r.type}-${r.slNo}`} data-amd={r.removedBy}>
      <td className={`${td} text-center`}>
        {r.serial}
        <div className="mt-0.5"><AmdBadge label={r.removedBy} action="Deleted" /></div>
      </td>
      <td className={`${td} text-center line-through`}>{r.type === "boq" ? "BOQ" : "Non-BOQ"}</td>
      <td className={td} />
      <td className={`${td} line-through`}>{r.itemCode}</td>
      <td className={td}><span className="line-through">{r.itemName}</span> <span className="text-[11px] text-red-700">deleted</span></td>
      <td className={`${td} text-center line-through`}>{r.unit}</td>
      <td className={td} colSpan={6} />
      {buttons && <td className={`${td} sticky right-0 bg-gray-100`} />}
    </tr>
  );
}

// ── COMPONENT ─────────────────────────────────────────────────────────────────
// itemsHeaderExtra: rendered at the right of the "Items" header (e.g. the Amendments button)
// onAmendRow: (row, "change" | "delete") => … row buttons on an Approved order (opens the Amend form)
// reloadKey: bump it to re-fetch the order in place (e.g. after an amendment is approved)
export default function OGSaleOrderForm({ mode = "create", saleOrderId, onAfterSubmit, onUuid, itemsHeaderExtra, onAmendRow, reloadKey = 0 }) {
  // Copy: /new?copy=<id> pre-fills this create form from that record.
  const copyFromId = useCopySource();
  const isCopy = mode === "create" && !!copyFromId;

  const { tableRef } = useColumnResize();
  const isViewMode  = mode === "view" || mode === "approver";
  const router      = useRouter();
  const projectCode = getLocalStorage("projectInfo")?.projectCode || "";

  const [isEditing,   setIsEditing]   = useState(mode === "create");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [allowSubmit, setAllowSubmit] = useState(mode === "edit");
  const [isLoading,   setIsLoading]   = useState(false);
  const [initialData, setInitialData] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [unitOptions, setUnitOptions] = useState([]);

  const [debtorId,      setDebtorId]      = useState(null);
  const [savedDebtor,   setSavedDebtor]   = useState({ id: null, name: "", projectCode: "" });   // as on the loaded order
  const initialDebtorId = useRef(null);

  // Only the debtors linked to this project in the ledger master (Linked Projects). The debtor
  // already on an order stays readable even when he is not linked.
  const { options: debtorOptions, loading: debtorsLoading, none: noDebtor } = useProjectParties(
    "debtor",
    savedDebtor.projectCode || projectCode,
    { id: debtorId, name: debtorId === savedDebtor.id ? savedDebtor.name : "" },
  );

  // Revenue CC: frontend-only field for user convenience (not saved to sale order)
  const [revenueCCs,    setRevenueCCs]    = useState([]);
  const [bulkCcCode,    setBulkCcCode]    = useState("");   // bulk selector value
  const [removedLines,  setRemovedLines]  = useState([]);   // deleted by amendments, shown crossed out
  const [canAmendRows,  setCanAmendRows]  = useState(false);
  const [itemCcCodes,   setItemCcCodes]   = useState({});   // { [index]: ccCode }

  const [files,        setFiles]        = useState({ att1: null, att2: null, att3: null });
  const [existingUrls, setExistingUrls] = useState({ att1: "", att2: "", att3: "" });
  const [initialUrls,  setInitialUrls]  = useState({ att1: "", att2: "", att3: "" });
  const [fileResetKey, setFileResetKey] = useState(0);

  const {
    register, control, handleSubmit, reset, getValues, setValue, watch,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues });

  const { fields, append, remove, insert } = useFieldArray({ control, name: "rows" });

  const scrollRef = useRef(null);

  const addRow = () => {
    append({ ...DEFAULT_ROW });
    setTimeout(() => {
      if (scrollRef.current)
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }, 0);
  };

  const disabled = isViewMode || !isEditing || isSubmitting || isSubmitted;

  // ── TOTALS ────────────────────────────────────────────────────────────────────
  const watchedRows = watch("rows") || [];
  const rowButtons = disabled && canAmendRows && !!onAmendRow;
  const crossed = disabled ? removedLines : [];     // while editing, the rows are simply numbered 1, 2, 3 …
  const crossedBefore = (index) => crossed.filter((r) => r.serial < (watchedRows[index]?.serial ?? index + 1)
    && (index === 0 || r.serial > (watchedRows[index - 1]?.serial ?? index)));
  const crossedAfterLast = crossed.filter((r) => r.serial > (watchedRows[fields.length - 1]?.serial ?? fields.length));

  // BOQ and Non-BOQ rows both count — the order's basic / GST / total cover
  // every line, and `type` only decides which array a row is posted in
  const basicAmount = watchedRows.reduce((s, it) => s + rowSubtotal(it), 0);

  const gstAmount = watchedRows.reduce(
    (s, it) => s + rowSubtotal(it) * Number(it?.gstPercent || 0) / 100,
    0,
  );

  const totalAmount = basicAmount + gstAmount;

  // ── FETCH UNIT LIST ───────────────────────────────────────────────────────────
  useEffect(() => {
    apiRequest({ url: API_ENDPOINTS.MASTER.GET_ALL_UNIT, method: "GET" })
      .then((res) => setUnitOptions(Array.isArray(res.data) ? res.data : []))
      .catch(() => setUnitOptions([]));
  }, []);

  // ── ONE DEBTOR IN THE PROJECT → already filled on a new order ─────────────────
  const onlyDebtorId = mode === "create" && !isCopy && !debtorsLoading && debtorOptions.length === 1 ? debtorOptions[0].id : null;
  useEffect(() => {
    if (onlyDebtorId) setDebtorId((cur) => cur ?? onlyDebtorId);
  }, [onlyDebtorId]);

  // ── FETCH REVENUE CC LIST ───────────────────────────────────────────────────
  useEffect(() => {
    apiRequest({ url: API_ENDPOINTS.PROJECT.OG_SALE_ORDER.REVENUE_CC_LIST, method: "GET" })
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : [];
        setRevenueCCs(list);
        if (list.length > 0 && !bulkCcCode) setBulkCcCode(list[0].ccCode);
      })
      .catch(() => setRevenueCCs([]));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── FETCH DETAIL ─────────────────────────────────────────────────────────────
  useEffect(() => {
    const loadId = isCopy ? copyFromId : saleOrderId;
    if ((mode === "create" && !isCopy) || !loadId) return;

    const fetchDetail = async () => {
      setIsLoading(true);
      try {
        const res = await apiRequest({
          url:    `${API_ENDPOINTS.PROJECT.OG_SALE_ORDER.GET_BY_ID}${loadId}`,
          method: "GET",
        });
        const d = res.data;

        const orderLines = linesInOrder(d);
        const allRows = orderLines.map((it) => mapRow(it, it.type)).map((r) => (isCopy ? { ...r, amendmentId: null, amendmentNo: null, changedBy: [] } : r));   // a copy is a fresh order

        const formatted = {
          erpDocNumber:   d.erpDocNumber   || "",
          ogSaleOrderDate: d.ogSaleOrderDate || "",
          orderNo:         d.orderNo         || "",
          orderValidity:   d.orderValidity   || "",
          orderTitle:      d.orderTitle      || "",
          rows: allRows.length ? allRows : [{ ...DEFAULT_ROW }],
        };

        reset(formatted);
        setInitialData(formatted);

        // Populate CC codes from loaded data
        const loadedCc = {};
        setRemovedLines(isCopy ? [] : d.removedLines || []);
        setCanAmendRows(!isCopy && d.workflowStatus === "Approved");
        const rawAll = orderLines.map((it) => it.ccCode || "");
        rawAll.forEach((cc, i) => { if (cc) loadedCc[i] = cc; });
        setItemCcCodes(loadedCc);
        const vals = Object.values(loadedCc);
        if (vals.length > 0 && vals.length === rawAll.length && vals.every((v) => v === vals[0])) {
          setBulkCcCode(vals[0]);
        } else {
          setBulkCcCode("");
        }

        // a copy made in another project must pick that project's own debtor
        const dId = isCopy && d.projectCode !== projectCode ? null : d.debtorId ?? null;
        setSavedDebtor({ id: dId, name: d.debtorName || "", projectCode: isCopy ? "" : d.projectCode || "" });
        setDebtorId(dId);
        initialDebtorId.current = dId;

        if (isCopy) {
          reset({ ...formatted, erpDocNumber: "" });
          copyLoadedToast(d.erpDocNumber);
          return;
        }

        const urls = { att1: d.attachment1 || "", att2: d.attachment2 || "", att3: d.attachment3 || "" };
        setExistingUrls(urls);
        setInitialUrls(urls);

        onUuid?.(d.ogSaleOrderUuid || "");

        const editable = ["draft", "reback"].includes((d.workflowStatus || "").toLowerCase());
        if (mode === "edit" && !editable) {
          setIsSubmitted(true);
          const st = d.workflowStatus || "";
          if      (st === "Approved") toast.info("Sale Order already Approved");
          else if (st === "Rejected") toast.info("Sale Order already Rejected");
          else                        toast.info("Sale Order already Submitted");
        } else {
          setIsEditing(false);
          setAllowSubmit(true);
        }
      } catch (err) {
        toast.error(err.message || "Failed to load Sale Order");
      } finally {
        setIsLoading(false);
      }
    };

    fetchDetail();
  }, [copyFromId, saleOrderId, mode, reloadKey]);

  // ── EDIT / CANCEL ─────────────────────────────────────────────────────────────
  const handleEdit = () => {
    if (isEditing) {
      if (initialData) reset(initialData);
      setDebtorId(initialDebtorId.current);
      setFiles({ att1: null, att2: null, att3: null });
      setExistingUrls(initialUrls);
      setFileResetKey((k) => k + 1);
      setItemCcCodes({});
      if (revenueCCs.length > 0) setBulkCcCode(revenueCCs[0].ccCode);
      setIsEditing(false);
      setAllowSubmit(true);
      return;
    }
    setIsEditing(true);
    setAllowSubmit(false);
  };

  // ── CC HANDLERS (frontend-only convenience) ──────────────────────────────────
  const handleBulkCcChange = (ccCode) => {
    setBulkCcCode(ccCode);
    // Apply same CC to all items
    const next = {};
    fields.forEach((_, i) => { next[i] = ccCode; });
    setItemCcCodes(next);
  };

  // rows are kept by index, so their CC codes move with them
  const deleteRow = (index) => {
    setItemCcCodes((p) => Object.fromEntries(Object.entries(p).filter(([i]) => Number(i) !== index)
      .map(([i, cc]) => [Number(i) > index ? Number(i) - 1 : Number(i), cc])));
    remove(index);
  };
  const insertRowUnder = (index) => {
    setItemCcCodes((p) => {
      const next = Object.fromEntries(Object.entries(p).map(([i, cc]) => [Number(i) > index ? Number(i) + 1 : Number(i), cc]));
      if (p[index]) next[index + 1] = p[index];
      return next;
    });
    insert(index + 1, { ...DEFAULT_ROW, type: getValues(`rows.${index}.type`) || DEFAULT_ROW.type });
  };

  const handleItemCcChange = (index, ccCode) => {
    const next = { ...itemCcCodes, [index]: ccCode };
    // Fill any unset items with the current bulk or first revenue CC
    const fallback = bulkCcCode || (revenueCCs.length > 0 ? revenueCCs[0].ccCode : "");
    fields.forEach((_, i) => { if (!next[i] && fallback) next[i] = fallback; });
    setItemCcCodes(next);
    const vals = Object.values(next);
    const allSame = vals.length === fields.length && vals.every((v) => v === ccCode);
    setBulkCcCode(allSame ? ccCode : "");
  };

  // ── BUILD PAYLOAD ─────────────────────────────────────────────────────────────
  const buildPayload = () => {
    const v  = getValues();
    const fd = new FormData();

    if (mode === "create") fd.append("projectCode", projectCode);
    fd.append("ogSaleOrderDate", v.ogSaleOrderDate || "");
    fd.append("orderNo",         v.orderNo         || "");
    fd.append("orderValidity",   v.orderValidity   || "");
    fd.append("orderTitle",      v.orderTitle      || "");
    fd.append("debtorId",        debtorId ?? "");

    const allRows   = v.rows || [];
    const itemRows  = allRows.filter((r) => r.type === "non-boq");
    const boqRows   = allRows.filter((r) => r.type === "boq");

    const serializeRows = (rows, originalIndices) =>
      JSON.stringify(
        (rows || [])
          .map((it, i) => [it, originalIndices[i]])
          .filter(([it]) => (it.itemCode || "").trim() || (it.itemName || "").trim())
          .map(([it, origIdx], i) => {
            return {
              slNo:            i + 1,
              position:        origIdx + 1,   // place among all rows, BOQ and Non-BOQ together
              itemCode:        it.itemCode        || "",
              itemName:        it.itemName        || "",
              itemDescription: it.itemDescription || "",
              unit:            it.unit            || "",
              orderQty:        Number(it.orderQty   || 0),
              rate:            Number(it.rate       || 0),
              gstPercent:      Number(it.gstPercent || 0),
              ccCode:          itemCcCodes[origIdx] || bulkCcCode || (revenueCCs.length > 0 ? revenueCCs[0].ccCode : ""),
              amendmentId:     it.amendmentId || null,
            };
          }),
      );

    const itemIndices = [];
    const boqIndices  = [];
    allRows.forEach((r, i) => {
      if (r.type === "boq") boqIndices.push(i);
      else itemIndices.push(i);
    });

    fd.append("items",    serializeRows(itemRows, itemIndices));
    fd.append("boqItems", serializeRows(boqRows, boqIndices));

    if (files.att1) fd.append("attachment_1", files.att1);
    else if (mode === "edit" && !existingUrls.att1) fd.append("clearAttachment_1", "true");
    if (files.att2) fd.append("attachment_2", files.att2);
    else if (mode === "edit" && !existingUrls.att2) fd.append("clearAttachment_2", "true");
    if (files.att3) fd.append("attachment_3", files.att3);
    else if (mode === "edit" && !existingUrls.att3) fd.append("clearAttachment_3", "true");

    return fd;
  };

  // ── SAVE DRAFT / UPDATE ───────────────────────────────────────────────────────
  const onSave = async () => {
    if (!projectCode) { toast.error("Please select a project first"); return; }
    if (!debtorId) { toast.error("Sundry Debtor is required"); return; }
    const allRows = getValues("rows") || [];
    const defaultCc = revenueCCs.length > 0 ? revenueCCs[0].ccCode : "";
    const hasItemWithoutCc = allRows.some((r, i) => {
      if (!(r.itemCode || "").trim() && !(r.itemName || "").trim()) return false;
      return !(itemCcCodes[i] || bulkCcCode || defaultCc);
    });
    if (hasItemWithoutCc) { toast.error("CC Code is required for all items"); return; }
    let tid;
    try {
      tid = toast.loading(mode === "create" ? "Creating…" : "Saving…");
      const res = await apiRequest({
        url:    mode === "create"
          ? API_ENDPOINTS.PROJECT.OG_SALE_ORDER.CREATE
          : `${API_ENDPOINTS.PROJECT.OG_SALE_ORDER.UPDATE}${saleOrderId}`,
        method: mode === "create" ? "POST" : "PUT",
        data:   buildPayload(),
      });

      if (res?.data?.erpDocNumber)   setValue("erpDocNumber", res.data.erpDocNumber);
      if (res?.data?.ogSaleOrderUuid) onUuid?.(res.data.ogSaleOrderUuid);

      const urls = {
        att1: res.data?.attachment1 ?? existingUrls.att1,
        att2: res.data?.attachment2 ?? existingUrls.att2,
        att3: res.data?.attachment3 ?? existingUrls.att3,
      };
      setExistingUrls(urls);
      setInitialUrls(urls);
      setFiles({ att1: null, att2: null, att3: null });
      setFileResetKey((k) => k + 1);
      setInitialData(getValues());
      setIsEditing(false);
      setAllowSubmit(true);

      toast.success(
        mode === "create" ? "Sale Order created successfully" : "Sale Order updated successfully",
        { id: tid },
      );

      if (mode === "create") {
        const newId = res.data?.id;
        if (newId) setTimeout(() => router.push(`/project-management/contacts/sale-order/${newId}`), 400);
      }
    } catch (err) {
      toast.error(err.message || "Failed to save", { id: tid });
    }
  };

  // ── SUBMIT FOR APPROVAL ───────────────────────────────────────────────────────
  const onSubmitForApproval = async () => {
    if (!saleOrderId) { toast.error("Please save first"); return; }
    let tid;
    try {
      tid = toast.loading("Submitting for approval…");
      await apiRequest({
        url:    `${API_ENDPOINTS.PROJECT.OG_SALE_ORDER.SUBMIT}${saleOrderId}`,
        method: "POST",
      });
      toast.success("Sale Order submitted for approval", { id: tid });
      setIsSubmitted(true);
      setIsEditing(false);
      setAllowSubmit(false);
      onAfterSubmit?.();
    } catch (err) {
      toast.error(err.message || "Failed to submit", { id: tid });
    }
  };

  // full-page loader only on the first load — a reload (reloadKey) keeps the form
  // and its header widgets (e.g. the open Amendments drawer) mounted
  if (isLoading && !initialData) {
    return (
      <div className="flex justify-center items-center h-[300px]">
        <EdoxMark size={32} />
      </div>
    );
  }

  // ── RENDER ────────────────────────────────────────────────────────────────────
  return (
    <div className="p-3">
      <datalist id="unit-datalist">
        {unitOptions.map((u) => (
          <option key={u.unitId} value={u.unitName} />
        ))}
      </datalist>

      {/* PANEL TOGGLE */}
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

        {/* ── LEFT PANEL ─────────────────────────────────────────────────────── */}
        <div className={`w-full erp-split-panel space-y-2 ${!sidebarOpen ? "erp-split-closed" : ""}`} style={{ "--erp-panel-w": "385px" }}>

          {/* SECTION 1 — Order Details */}
          <PMSection title="Order Details:">
            <div className="hidden">
              <PMFormRow label="ERP Doc No" labelWidth="sm:w-[130px] sm:min-w-[130px]">
                <PMInput
                  {...register("erpDocNumber")}
                  disabled
                  placeholder="[Auto]"
                  expandable={false}
                  className="max-w-[160px]"
                />
              </PMFormRow>
            </div>

            <PMFormRow label="Customer Order Number" labelWidth="sm:w-[130px] sm:min-w-[130px]">
              <PMInput
                {...register("orderNo")}
                disabled={disabled}
                expandable={false}
                placeholder="Client PO / Work Order No."
              />
            </PMFormRow>

            <PMFormRow label="Order Date" required={!disabled} labelWidth="sm:w-[130px] sm:min-w-[130px]">
              <PMDateInput
                {...register("ogSaleOrderDate")}
                disabled={disabled}
                hasError={errors.ogSaleOrderDate}
                className="max-w-[200px]"
              />
            </PMFormRow>

            <PMFormRow label="Order Validity" labelWidth="sm:w-[130px] sm:min-w-[130px]">
              <PMDateInput
                {...register("orderValidity")}
                disabled={disabled}
                className="max-w-[200px]"
              />
            </PMFormRow>

            <PMFormRow label="Sundry Debtor" required={!disabled} labelWidth="sm:w-[130px] sm:min-w-[130px]">
              <div className="max-w-[300px] w-full">
                <SearchableSelect
                  options={debtorOptions}
                  value={debtorId}
                  onChange={(val) => setDebtorId(val)}
                  loading={debtorsLoading}
                  placeholder={noDebtor ? "No debtor linked to this project" : "Select Debtor"}
                  valueKey="id"
                  labelKey="name"
                  searchKeys={["code", "name"]}
                  disabled={disabled}
                />
              </div>
            </PMFormRow>

            <div>
              <span className="text-[13px] text-[#444444]">
                Order Title{!disabled && <span className="text-red-500 ml-0.5">*</span>}
              </span>
              <Controller
                name="orderTitle"
                control={control}
                render={({ field, fieldState }) => (
                  <PMTextarea
                    value={field.value || ""}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    hasError={fieldState.error}
                    disabled={disabled}
                    title="Order Title"
                    placeholder="Text"
                    rows={2}
                    maxRows={5}
                  />
                )}
              />
            </div>
          </PMSection>

          {/* SECTION 2 — Amount Summary */}
          <PMSection title="Amount Summary:">
            <PMFormRow label="Basic Amount" labelWidth="sm:w-[130px] sm:min-w-[130px]">
              <PMInput
                value={formatAmount(basicAmount)}
                readOnly
                disabled
                expandable={false}
                placeholder="0.00"
                className="max-w-[180px] text-right"
              />
            </PMFormRow>

            <PMFormRow label="GST Amount" labelWidth="sm:w-[130px] sm:min-w-[130px]">
              <div className="max-w-[180px]">
                <input
                  type="text"
                  value={formatAmount(gstAmount)}
                  disabled
                  readOnly
                  className="w-full h-[30px] text-[13px] rounded-sm border border-[#5f8fbe] bg-[#d6e8f9] text-right px-2 font-semibold text-[#1c3a5e] outline-none"
                />
              </div>
            </PMFormRow>

            <PMFormRow label="Total Amount" labelWidth="sm:w-[130px] sm:min-w-[130px]">
              <div className="max-w-[180px]">
                <input
                  type="text"
                  value={formatAmount(totalAmount)}
                  disabled
                  readOnly
                  className="w-full h-[30px] text-[13px] rounded-sm border border-[#5f8fbe] bg-[#d6e8f9] text-right px-2 font-semibold text-[#1c3a5e] outline-none"
                />
              </div>
            </PMFormRow>
          </PMSection>

          {/* SECTION 3 — Attachments */}
          <PMSection title="Attachments:">
            <div className="space-y-1.5">
              {[
                { key: "att1", label: "Attachment 1" },
                { key: "att2", label: "Attachment 2" },
                { key: "att3", label: "Attachment 3" },
              ].map(({ key, label }) => (
                <FileUploadInput
                  key={key}
                  label={label}
                  showLabel
                  disabled={disabled}
                  existingFileUrl={existingUrls[key]}
                  onFileChange={(file) => setFiles((prev) => ({ ...prev, [key]: file }))}
                  onClearExisting={() => setExistingUrls((prev) => ({ ...prev, [key]: "" }))}
                  resetKey={fileResetKey}
                />
              ))}
            </div>
          </PMSection>
        </div>

        {/* ── RIGHT PANEL: Unified Items Table ────────────────────────────────── */}
        <div className="w-full erp-split-main min-w-0 space-y-4">

          <div className="border border-[#b5b5b5]">
            <div className="bg-[#d6e4f5] px-3 py-1.5 border-b border-[#b5b5b5] font-bold text-[15px] text-[#1c3a5e] flex flex-wrap items-center gap-x-2 gap-y-1">
              Items
              {/* Bulk CC selector — applies same CC to all items */}
              {revenueCCs.length > 0 && (
                <div className="sm:ml-4 flex items-center gap-1.5 font-normal min-w-0 max-w-full">
                  <span className="text-[11px] text-[#1c3a5e] font-semibold whitespace-nowrap">CC for all:</span>
                  <div className="w-[260px] max-w-full min-w-0">
                    <SearchableSelect
                      options={revenueCCs}
                      value={bulkCcCode}
                      onChange={(val) => handleBulkCcChange(val)}
                      placeholder={bulkCcCode ? "" : "Mixed"}
                      valueKey="ccCode"
                      labelKey={["ccCode", "ccName"]}
                      labelSeparator=" — "
                      searchKeys={["ccCode", "ccName"]}
                      disabled={disabled}
                    />
                  </div>
                </div>
              )}
              {itemsHeaderExtra && <div className="ml-auto font-normal">{itemsHeaderExtra}</div>}
            </div>
            <div ref={scrollRef} className="overflow-x-auto overflow-y-auto lg:max-h-[calc(100vh-300px)]">
              <table ref={tableRef} className="w-full border-collapse text-sm" style={{ minWidth: 1405, tableLayout: "fixed" }}>
                <thead className="sticky top-0 z-20">
                  <tr className="bg-[#3b6ea5] text-white">
                    <th className="border border-[#2a5080] w-[44px] text-center text-[13px] py-1.5">SL No</th>
                    <th className="border border-[#2a5080] w-[100px] text-center text-[13px] py-1.5">Type</th>
                    <th className="border border-[#2a5080] w-[160px] text-center text-[13px] py-1.5">
                      CC Code{!disabled && <span className="text-red-300 ml-0.5">*</span>}
                    </th>
                    <th className="border border-[#2a5080] w-[100px] text-left px-2 text-[13px] py-1.5">Item Code</th>
                    <th className="border border-[#2a5080] w-[250px] text-left px-2 text-[13px] py-1.5">Item Name &amp; Description</th>
                    <th className="border border-[#2a5080] w-[110px] text-center text-[13px] py-1.5">Unit</th>
                    <th className="border border-[#2a5080] w-[110px] text-right px-2 text-[13px] py-1.5">
                      Order Qty{!disabled && <span className="text-red-300 ml-0.5">*</span>}
                    </th>
                    <th className="border border-[#2a5080] w-[110px] text-right px-2 text-[13px] py-1.5">
                      Rate{!disabled && <span className="text-red-300 ml-0.5">*</span>}
                    </th>
                    <th className="border border-[#2a5080] w-[100px] text-right px-2 text-[13px] py-1.5">Basic Amt</th>
                    <th className="border border-[#2a5080] w-[90px] text-right px-2 text-[13px] py-1.5">GST %</th>
                    <th className="border border-[#2a5080] w-[100px] text-right px-2 text-[13px] py-1.5 min-w-[120px]">GST Amt</th>
                    <th className="border border-[#2a5080] w-[110px] text-right px-2 text-[13px] py-1.5 min-w-[120px]">Amount</th>
                    {!disabled && (
                      <th className="border border-[#2a5080] sticky right-0 bg-[#3b6ea5] w-[64px] text-center text-[13px] py-1.5">Row</th>
                    )}
                    {rowButtons && (
                      <th className="border border-[#2a5080] sticky right-0 bg-[#3b6ea5] w-[64px] text-center text-[13px] py-1.5">Amend</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {fields.map((field, index) => {
                    const row    = watchedRows[index] || {};
                    const qty    = Number(row.orderQty || 0);
                    const rate   = Number(row.rate     || 0);
                    const basic  = qty * rate;
                    const gstAmt = basic * Number(row.gstPercent || 0) / 100;
                    const amount = basic + gstAmt;   // line total, GST included
                    return (
                      <Fragment key={field.id}>
                      {crossedBefore(index).map((r) => <CrossedRow key={`${r.type}-${r.slNo}`} r={r} buttons={rowButtons} />)}
                      <tr className={`${index % 2 === 0 ? "bg-white" : "bg-[#f5f8fc]"} transition-colors`}
                        data-so-line={row.slNo ? `${row.type}-${row.slNo}` : undefined}
                        data-amd={[row.amendmentNo, ...(row.changedBy || [])].filter(Boolean).join(" ") || undefined}>
                        {/* SL */}
                        <td className="border border-[#ccc] text-center bg-[#edf4fb] text-[13px] font-medium align-middle">
                          {(disabled && row.serial) || index + 1}
                          {row.amendmentNo && <div className="mt-0.5"><AmdBadge label={row.amendmentNo} /></div>}
                          {(row.changedBy || []).map((l) => <div key={l} className="mt-0.5"><AmdBadge label={l} action="Changed" /></div>)}
                        </td>

                        {/* TYPE */}
                        <td className="border border-[#ccc] p-0 align-middle">
                          <select
                            {...register(`rows.${index}.type`)}
                            disabled={disabled}
                            className={`${getInputClass(false, disabled)} border-0 rounded-none w-full h-[52px] text-[13px] text-center px-1 cursor-pointer`}
                          >
                            <option value="non-boq">Non-BOQ</option>
                            <option value="boq">BOQ</option>
                          </select>
                        </td>

                        {/* CC CODE */}
                        <td className="border border-[#ccc] p-0 align-middle">
                          {!disabled && revenueCCs.length > 0 ? (
                            <select
                              value={itemCcCodes[index] || bulkCcCode || revenueCCs[0]?.ccCode || ""}
                              onChange={(e) => handleItemCcChange(index, e.target.value)}
                              className={`${getInputClass(false, false)} border-0 rounded-none w-full h-[52px] text-[11px] text-center px-0.5 cursor-pointer`}
                            >
                              {revenueCCs.map((cc) => (
                                <option key={cc.ccCode} value={cc.ccCode}>{cc.ccCode} — {cc.ccName}</option>
                              ))}
                            </select>
                          ) : (
                            <span className="block text-[11px] text-center text-gray-600 px-1">
                              {(() => {
                                const code = itemCcCodes[index] || bulkCcCode || revenueCCs[0]?.ccCode || "";
                                const cc = revenueCCs.find((c) => c.ccCode === code);
                                return cc ? `${cc.ccCode} — ${cc.ccName}` : code || "—";
                              })()}
                            </span>
                          )}
                        </td>

                        {/* ITEM CODE */}
                        <td className="border border-[#ccc] p-0 align-middle">
                          <input
                            {...register(`rows.${index}.itemCode`)}
                            disabled={disabled}
                            placeholder="Code"
                            className={`${getInputClass(false, disabled)} border-0 rounded-none w-full h-[52px] text-[13px] px-1.5`}
                          />
                        </td>

                        {/* ITEM NAME + DESCRIPTION */}
                        <td className="border border-[#ccc] p-0 max-w-[280px]">
                          <Controller
                            name={`rows.${index}.itemName`}
                            control={control}
                            render={({ field: f }) => (
                              <ExpandableTextCell
                                value={f.value || ""}
                                onChange={f.onChange}
                                disabled={disabled}
                                label="Item Name"
                                placeholder="Item Name…"
                                textSize="text-[13px]"
                              />
                            )}
                          />
                          <div className="border-t border-[#e0e0e0]" />
                          <Controller
                            name={`rows.${index}.itemDescription`}
                            control={control}
                            render={({ field: f }) => (
                              <ExpandableTextCell
                                value={f.value || ""}
                                onChange={f.onChange}
                                disabled={disabled}
                                label="Item Description"
                                placeholder="Description…"
                              />
                            )}
                          />
                        </td>

                        {/* UNIT */}
                        <td className="border border-[#ccc] p-0 align-middle">
                          <input
                            {...register(`rows.${index}.unit`)}
                            list="unit-datalist"
                            disabled={disabled}
                            placeholder="Unit"
                            title={row.unit || ""}
                            className={`${getInputClass(false, disabled)} border-0 rounded-none w-full h-[52px] text-[13px] text-center px-1 truncate`}
                          />
                        </td>

                        {/* ORDER QTY */}
                        <td className="border border-[#ccc] p-0 align-middle">
                          <QtyInput
                            {...register(`rows.${index}.orderQty`)}
                            value={watchedRows[index]?.orderQty ?? ""}
                            disabled={disabled}
                            placeholder="0"
                            className={`${getInputClass(errors?.rows?.[index]?.orderQty, disabled)} border-0 rounded-none w-full h-[52px] text-[13px] text-right pr-2`}
                          />
                        </td>

                        {/* RATE */}
                        <td className="border border-[#ccc] p-0 align-middle">
                          <div className="flex items-center">
                          <AmountInput
                            {...register(`rows.${index}.rate`)}
                            value={watchedRows[index]?.rate ?? ""}
                            disabled={disabled}
                            placeholder="0"
                            className={`${getInputClass(errors?.rows?.[index]?.rate, disabled)} border-0 rounded-none w-full h-[52px] text-[13px] text-right pr-2`}
                          />
                          <HistorySuggestButton
                            context="item_sale"
                            required={(watchedRows[index]?.itemCode || "").trim() ? ["itemCode"] : ["itemName"]}
                            params={{
                              itemCode: (watchedRows[index]?.itemCode || "").trim() || undefined,
                              itemName: (watchedRows[index]?.itemCode || "").trim() ? undefined : (watchedRows[index]?.itemName || "").trim(),
                              projectCode,
                              vendorId: debtorId,
                              excludeId: mode === "create" ? undefined : saleOrderId,
                            }}
                            current={watchedRows[index]?.rate}
                            currentLabel="This order's rate"
                            title="Earlier sale-order rates for this item (Ctrl+Q)"
                            className="mr-1"
                          />
                          </div>
                        </td>

                        {/* BASIC AMOUNT — qty × rate */}
                        <td className="border border-[#ccc] bg-[#edf8ed] px-2 text-[13px] font-medium text-right align-middle whitespace-nowrap">
                          {formatAmount(basic)}
                        </td>

                        {/* GST % */}
                        <td className="border border-[#ccc] p-0 align-middle">
                          <GstInput
                            {...register(`rows.${index}.gstPercent`)}
                            value={watchedRows[index]?.gstPercent ?? ""}
                            disabled={disabled}
                            placeholder="0"
                            className={`${getInputClass(false, disabled)} border-0 rounded-none w-full h-[52px] text-[13px] text-right pr-2`}
                          />
                        </td>

                        {/* GST AMOUNT — basic × GST % */}
                        <td className="border border-[#ccc] bg-[#edf8ed] px-2 text-[13px] font-medium text-right align-middle whitespace-nowrap">
                          {formatAmount(gstAmt)}
                        </td>

                        {/* AMOUNT — basic + GST */}
                        <td className="border border-[#ccc] bg-[#edf8ed] px-2 text-[13px] font-medium text-right align-middle whitespace-nowrap">
                          {formatAmount(amount)}
                        </td>

                        {/* DELETE */}
                        {!disabled && (
                          <td className="sticky right-0 bg-white border border-[#ccc] text-center align-middle whitespace-nowrap">
                            <button
                              type="button"
                              disabled={fields.length === 1}
                              onClick={() => deleteRow(index)} title="Delete this item" aria-label="Delete this item"
                              className="inline-flex items-center justify-center disabled:opacity-30"
                            >
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </button>
                            <button type="button" onClick={() => insertRowUnder(index)} title="Add an item right under this one" aria-label="Add an item under this one"
                              className="ml-1.5 inline-flex items-center justify-center">
                              <CornerDownRight className="w-4 h-4 text-blue-600" />
                            </button>
                          </td>
                        )}
                        {rowButtons && (
                          <td className="sticky right-0 bg-white border border-[#ccc] text-center align-middle whitespace-nowrap">
                            {[["change", "Change this item", Pencil, "text-amber-700"], ["delete", "Delete this item", Trash2, "text-red-600"]].map(([action, label, Icon, color]) => (
                                <button key={action} type="button" onClick={() => onAmendRow(row, action)} title={`${label} (opens an amendment)`} aria-label={label}
                                  className={`h-6 w-6 inline-flex items-center justify-center rounded hover:bg-gray-100 ${color}`}>
                                  <Icon className="w-3.5 h-3.5" />
                                </button>
                            ))}
                          </td>
                        )}
                      </tr>
                      </Fragment>
                    );
                  })}
                  {crossedAfterLast.map((r) => <CrossedRow key={`${r.type}-${r.slNo}`} r={r} buttons={rowButtons} />)}
                </tbody>
                <tfoot className="sticky bottom-0 z-10 bg-[#b7d5f0]">
                  <tr className="font-bold">
                    <td className="border border-[#9ec5e0]" />
                    <td className="border border-[#9ec5e0]" />
                    <td className="border border-[#9ec5e0]" />
                    <td className="border border-[#9ec5e0]" />
                    <td className="border border-[#9ec5e0]" />
                    <td className="border border-[#9ec5e0]" />
                    <td className="border border-[#9ec5e0]" />
                    <td className="border border-[#9ec5e0] px-2 text-right text-[13px] whitespace-nowrap">TOTAL=</td>
                    <td className="border border-[#9ec5e0] px-2 text-right text-[13px] whitespace-nowrap">{formatAmount(basicAmount)}</td>
                    <td className="border border-[#9ec5e0]" />
                    <td className="border border-[#9ec5e0] px-2 text-right text-[13px] whitespace-nowrap">{formatAmount(gstAmount)}</td>
                    <td className="border border-[#9ec5e0] px-2 text-right text-[13px] whitespace-nowrap">{formatAmount(totalAmount)}</td>
                    {(!disabled || rowButtons) && <td className="sticky right-0 bg-[#b7d5f0] border border-[#9ec5e0]" />}
                  </tr>
                </tfoot>
              </table>
            </div>
            {!disabled && (
              <div className="mt-2 flex justify-end px-2 pb-2">
                <button data-shortcut="add-row" title="Shortcut: Alt+I"
                  type="button"
                  onClick={addRow}
                  className="px-4 py-1 bg-[#9fc5e8] border border-[#6d9dc5] rounded-sm text-sm font-medium hover:brightness-95 cursor-pointer"
                >
                  + Add Row
                </button>
              </div>
            )}
          </div>

          {/* ACTION BUTTONS */}
          {!isViewMode && (
            <div className="flex flex-wrap justify-end gap-3 pt-4 mt-4 border-t border-[#d8e6f0]">
              {isEditing && (
                <SaveDraftButton
                  onClick={() => handleSubmit(onSave, (bad) => toast.error(bad.orderTitle?.message || bad.orderNo?.message || "Please correct the fields marked in red"))()}
                  loading={isSubmitting}
                  disabled={isSubmitting}
                  requireConfirmation
                  confirmationTitle="Save Sale Order as Draft?"
                  confirmationMessage="This entry will be saved as a draft and can be edited or submitted later."
                >
                  Save as Draft
                </SaveDraftButton>
              )}

              <SaveButton
                onClick={onSubmitForApproval}
                loading={isSubmitting}
                disabled={!allowSubmit || isEditing || isSubmitted || isSubmitting || mode === "create"}
                requireConfirmation
                confirmationTitle="Submit Sale Order?"
                confirmationMessage="Once submitted, this entry will be sent for approval."
              >
                Submit
              </SaveButton>

              {mode === "edit" && !isSubmitted && (
                <EditButton onClick={handleEdit} disabled={isSubmitting}>
                  {isEditing ? "Cancel" : "Edit"}
                </EditButton>
              )}


          {mode === "edit" && !isEditing && (
            <DeleteRequestButton
              moduleCode="OG_SALE_ORDER"
              recordId={Number(saleOrderId)}
              onDeleted={() => goBack(router)}
            />
          )}            </div>
          )}
        </div>

      </div>
    </div>
  );
}
