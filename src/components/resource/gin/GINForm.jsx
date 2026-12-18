"use client";

import { useEffect, useState } from "react";
import { useFormWithToast as useForm } from "@/hooks/useFormWithToast";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { useRouter } from "next/navigation";

import SaveButton from "@/components/common/SaveButton";
import SaveDraftButton from "@/components/common/SaveDraftButton";
import EditButton from "@/components/common/EditButton";
import DeleteRequestButton from "@/components/common/DeleteRequestButton";

import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { getLocalStorage } from "@/lib/localStorage";

import Link from "next/link";
import GINLeftPanel, { isPoRequired, isAssetLoan } from "./GINLeftPanel";
import GINItemsTable from "./GINItemsTable";
import GINAssetLines, { assetLineProblem } from "./GINAssetLines";
import { zodDate } from "@/lib/dateUtils";
import { useCopySource, forCopy, copyLoadedToast } from "@/lib/copyRecord";

// ── ZOD SCHEMA ────────────────────────────────────────────────────────────────
// vendorId and orderId are required only for PO-based categories
const ginSchema = z.object({
  ginDate: zodDate(z, "ginDate", true),
  vendorId:         z.string().optional(),
  orderId:          z.string().optional(),
  ginNo:            z.string().optional(),
  issueCategory:    z.string().optional(),
  itemCategory:     z.string().optional(),
  costHead:         z.string().optional(),
  costFactor:       z.string().optional(),
  partyAddress:     z.string().optional(),
  partyGstn:        z.string().optional(),
  orderDate: zodDate(z, "orderDate"),
  despatchFrom:     z.string().optional(),
  shippingTo:       z.string().optional(),
  recommendationBy: z.string().optional(),
  issueSlipNo:      z.string().optional(),
  handedOverTo:     z.string().optional(),
  storeLocation:    z.string().optional(),
  toProjectCode:    z.string().optional(),
  expectedReturnDate: z.string().optional(),
});

const defaultValues = {
  ginNo:            "",
  ginDate:          "",
  vendorId:         "",
  orderId:          "",
  issueCategory:    "",
  itemCategory:     "",
  costHead:         "",
  costFactor:       "",
  partyAddress:     "",
  partyGstn:        "",
  orderDate:        "",
  despatchFrom:     "",
  shippingTo:       "",
  recommendationBy: "",
  issueSlipNo:      "",
  handedOverTo:     "",
  storeLocation:    "",
  toProjectCode:    "",
  expectedReturnDate: "",
};

// ── COMPONENT ─────────────────────────────────────────────────────────────────
export default function GINForm({ mode = "create", ginId, onUuid, onAfterSubmit }) {
  // Copy: /new?copy=<id> pre-fills this create form from that record.
  const copyFromId = useCopySource();
  const isCopy = mode === "create" && !!copyFromId;

  const isViewMode = mode === "view" || mode === "approver";
  const router     = useRouter();

  const projectInfo = getLocalStorage("projectInfo");
  const projectCode = projectInfo?.projectCode || "";

  // ── STATE ──────────────────────────────────────────────────────────────────
  const [isEditing,       setIsEditing]       = useState(mode === "create");
  const [isSubmitted,     setIsSubmitted]     = useState(false);
  const [allowSubmit,     setAllowSubmit]     = useState(mode === "edit");
  const [isLoading,       setIsLoading]       = useState(false);
  const [items,           setItems]           = useState([]);
  const [initialItems,    setInitialItems]    = useState([]);
  const [attachedFile,    setAttachedFile]    = useState(null);
  const [existingFileUrl, setExistingFileUrl] = useState("");
  const [initialFileUrl,  setInitialFileUrl]  = useState("");
  const [fileResetKey,    setFileResetKey]    = useState(0);
  const [initialFormData, setInitialFormData] = useState(null);
  const [sidebarOpen,    setSidebarOpen]    = useState(true);
  const [storeLocations, setStoreLocations] = useState([]);
  const [availMap,       setAvailMap]       = useState({});   // asset loan: free stock per Asset Code
  const [loanInfo,       setLoanInfo]       = useState(null); // asset loan made by this GIN

  // ── FORM ───────────────────────────────────────────────────────────────────
  const form = useForm({
    resolver: zodResolver(ginSchema),
    defaultValues,
    mode: "onChange",
  });

  const { reset, getValues, handleSubmit, formState: { isSubmitting } } = form;

  const disabled = isViewMode || !isEditing || isSubmitting || isSubmitted;

  // ── LOAD GIN DETAILS (edit / view / approver) ──────────────────────────────
  useEffect(() => {
    if (!projectCode) return;
    apiRequest({
      url: `${API_ENDPOINTS.SETTINGS.PROJECT_LOCATION.LIST}/${projectCode}`,
      method: "GET",
    })
      .then((res) => {
        const data = Array.isArray(res.data) ? res.data : [];
        setStoreLocations(data.filter((l) => l.locationType === "Store"));
      })
      .catch(() => setStoreLocations([]));
  }, [projectCode]);

  useEffect(() => {
    const loadId = isCopy ? copyFromId : ginId;
    if ((mode === "create" && !isCopy) || !loadId) return;

    const fetchGIN = async () => {
      setIsLoading(true);
      try {
        const res = await apiRequest({
          url: `${API_ENDPOINTS.RESOURCE.MATERIAL_MANAGEMENT.GIN.GET_GIN_BY_ID}/${loadId}`,
        });
        const d = res.data;

        const formData = {
          ginNo:            d.ginNo            || "",
          ginDate:          d.ginDate          || "",
          vendorId:         String(d.vendorId  || ""),
          orderId:          String(d.orderId   || ""),
          issueCategory:    d.issueCategory    || "",
          itemCategory:     d.itemCategory     || "",
          costHead:         d.costHead         || "",
          costFactor:       d.costFactor       || "",
          partyAddress:     d.partyAddress     || "",
          partyGstn:        d.partyGstn        || "",
          orderDate:        d.orderDate        || "",
          despatchFrom:     d.despatchFrom     || "",
          shippingTo:       d.shippingTo       || "",
          recommendationBy: d.recommendationBy || "",
          issueSlipNo:      d.issueSlipNo      || "",
          handedOverTo:     d.handedOverTo     || "",
          storeLocation:    "",
          toProjectCode:    d.toProjectCode      || "",
          expectedReturnDate: d.expectedReturnDate || "",
        };
        setLoanInfo(d.loanId ? { id: d.loanId, no: d.loanNo, status: d.loanStatus } : null);

        reset(formData);
        setInitialFormData(formData);

        // Populate items from details
        const mappedItems = (d.items || []).map((it) => it.isAsset && isAssetLoan(d.issueCategory) ? ({
          key:          `a${it.id}`,
          isAsset:      true,
          assetCode:    it.assetCode    || "",
          assetName:    it.assetName    || "",
          trackingMode: it.trackingMode || "BATCH",
          assetBatchId: it.assetBatchId ? String(it.assetBatchId) : "",
          assetBatchNo: it.assetBatchNo || "",
          unitIds:      it.unitIds      || [],
          units:        it.units        || [],
          issueQty:     it.issueQty     ?? "",
        }) : ({
          orderItemId:      it.orderItemId,
          itemId:           it.itemId,
          ginl:             it.ginl          || "",
          itemCode:         it.itemCode      || "",
          itemName:         it.itemName      || "",
          itemUnit:         it.itemUnit      || "",
          stockQty:         it.stockQty      ?? 0,
          issueQty:         it.issueQty      ?? 0,
          rate:             it.rate          ?? 0,
          amount:           it.amount        ?? 0,
          stockLocation:    it.stockLocation    || "",
          itemUsedLocation: it.itemUsedLocation || "",
        }));
        if (isAssetLoan(d.issueCategory)) {
          // asset lines first, then item loan lines (the two tables index into one list)
          mappedItems.sort((x, y) => Number(!!y.isAsset) - Number(!!x.isAsset));
        }
        setItems(mappedItems);
        setInitialItems(mappedItems);

        if (isCopy) {
          reset({ ...formData, ginNo: "" });
          const fresh = mappedItems.map((it) => ({ ...it, ginl: "" }));
          setItems(fresh);
          setInitialItems(fresh);
          copyLoadedToast(d.ginNo);
          return;
        }

        // File
        const furl = d.attachedDoc || "";
        setExistingFileUrl(furl);
        setInitialFileUrl(furl);

        if (d.uuid && onUuid) onUuid(d.uuid);

        // Lock state based on workflowStatus
        const editable = ["draft", "reback"].includes(
          (d.workflowStatus || "").toLowerCase(),
        );
        if (mode === "edit" && !editable) {
          setIsSubmitted(true);
          const st = d.workflowStatus || "";
          if      (st === "Approved") toast.info("GIN already Approved");
          else if (st === "Rejected") toast.info("GIN already Rejected");
          else                         toast.info("GIN already Submitted");
        } else {
          setIsEditing(false);
          setAllowSubmit(true);
        }
      } catch (err) {
        toast.error(err.message || "Failed to load GIN");
      } finally {
        setIsLoading(false);
      }
    };

    fetchGIN();
  }, [copyFromId, ginId, mode]);

  // ── ORDER ITEMS CALLBACK (PO-based, from GINLeftPanel) ─────────────────────
  const handleOrderItemsFetched = (orderData) => {
    if (!orderData) {
      setItems([]);
      setInitialItems([]);
      return;
    }
    const mapped = (orderData.items || []).map((it) => ({
      orderItemId:      it.orderItemId,
      itemId:           it.itemId,
      ginl:             "",
      itemCode:         it.itemCode   || "",
      itemName:         it.itemName   || "",
      itemUnit:         it.itemUnit   || "",
      stockQty:         it.stockQty   ?? 0,
      issueQty:         0,
      rate:             it.wacRate    ?? 0,
      amount:           0,
      stockLocation:    "",
      itemUsedLocation: "",
    }));
    setItems(mapped);
    setInitialItems(mapped);
  };

  // ── STOCK ITEMS CALLBACK (stock-based, from GINLeftPanel) ─────────────────
  const handleStockItemsFetched = (stockData) => {
    const mapped = (stockData || []).map((it) => ({
      orderItemId:      null,
      itemId:           it.itemId,
      ginl:             "",
      itemCode:         it.itemCode   || "",
      itemName:         it.itemName   || "",
      itemUnit:         it.itemUnit   || "",
      stockQty:         it.stockQty   ?? 0,
      issueQty:         0,
      rate:             it.wacRate    ?? 0,
      amount:           0,
      stockLocation:    it.locationId || "",
      itemUsedLocation: "",
    }));
    if (isAssetLoan(getValues("issueCategory"))) {
      // loan GIN: asset lines stay, the stock rows are refreshed (item loans)
      setItems((prev) => [...prev.filter((it) => it.isAsset), ...mapped]);
      return;
    }
    setItems(mapped);
    setInitialItems(mapped);
  };

  // ── ITEM CELL CHANGE ───────────────────────────────────────────────────────
  const handleItemChange = (index, field, value) => {
    setItems((prev) => {
      const next = [...prev];
      const updated = { ...next[index], [field]: value };
      if (field === "issueQty") {
        const qty = Number(value) || 0;
        const rate = Number(updated.rate) || 0;
        updated.amount = +(qty * rate).toFixed(2);
      }
      next[index] = updated;
      return next;
    });
  };

  // ── VALIDATE ITEMS ─────────────────────────────────────────────────────────
  const validateItems = () => {
    const v = getValues();
    const needsPO = isPoRequired(v.issueCategory);

    if (isAssetLoan(v.issueCategory)) {
      if (!v.toProjectCode) {
        toast.error("To Project is required for an inter-project loan");
        return false;
      }
      if (v.toProjectCode === projectCode) {
        toast.error("A project cannot lend to itself");
        return false;
      }
      const rows = items.filter((it) => it.isAsset && it.assetCode);
      const stockRows = items.filter((it) => !it.isAsset && Number(it.issueQty) > 0);
      if (!rows.length && !stockRows.length) {
        toast.error("Add at least one Asset Code line or enter a quantity on a stock item");
        return false;
      }
      const bad = rows.map((it, i) => [i, assetLineProblem(it, availMap[it.assetCode])]).find(([, p]) => p);
      if (bad) {
        toast.error(`Line ${bad[0] + 1}: ${bad[1]}`);
        return false;
      }
      if (stockRows.some((it) => Number(it.issueQty) > Number(it.stockQty))) {
        toast.error("One or more items exceed the available stock quantity");
        return false;
      }
      if (stockRows.some((it) => !it.stockLocation)) {
        toast.error("Store location is required for all lent items");
        return false;
      }
      return true;
    }

    if (needsPO) {
      if (!v.vendorId) {
        toast.error("Party Name is required for this issue category");
        return false;
      }
      if (!v.orderId) {
        toast.error("Order No is required for this issue category");
        return false;
      }
    }
    if (!items.length) {
      toast.error(needsPO
        ? "Please select an Order No to load items"
        : "No stock items available. Check store location or stock balance.");
      return false;
    }
    const hasQty = items.some((it) => Number(it.issueQty) > 0);
    if (!hasQty) {
      toast.error("Please enter an issue quantity for at least one item");
      return false;
    }
    const exceeded = items.some(
      (it) => Number(it.issueQty) > Number(it.stockQty),
    );
    if (exceeded) {
      toast.error("One or more items exceed the available stock quantity");
      return false;
    }
    const missingStore = items.some(
      (it) => Number(it.issueQty) > 0 && !it.stockLocation,
    );
    if (missingStore) {
      toast.error("Store location is required for all issued items");
      return false;
    }
    return true;
  };

  // ── BUILD FORMDATA PAYLOAD ─────────────────────────────────────────────────
  const buildPayload = () => {
    const v  = getValues();
    const fd = new FormData();
    const needsPO = isPoRequired(v.issueCategory);

    fd.append("projectCode", projectCode);
    fd.append("ginDate",     v.ginDate);
    if (needsPO && v.orderId)  fd.append("orderId",  v.orderId);
    if (needsPO && v.vendorId) fd.append("vendorId", v.vendorId);
    if (v.issueCategory)    fd.append("issueCategory",    v.issueCategory);
    if (v.itemCategory)     fd.append("itemCategory",     v.itemCategory);
    if (v.costHead)         fd.append("costHead",         v.costHead);
    if (v.costFactor)       fd.append("costFactor",       v.costFactor);
    if (v.despatchFrom)     fd.append("despatchFrom",     v.despatchFrom);
    if (v.shippingTo)       fd.append("shippingTo",       v.shippingTo);
    if (v.recommendationBy) fd.append("recommendationBy", v.recommendationBy);
    if (v.issueSlipNo)      fd.append("issueSlipNo",      v.issueSlipNo);
    if (v.handedOverTo)     fd.append("handedOverTo",     v.handedOverTo);

    if (isAssetLoan(v.issueCategory)) {
      fd.append("toProjectCode", v.toProjectCode || "");
      fd.append("expectedReturnDate", v.expectedReturnDate || "");
      fd.append("items", JSON.stringify([
        ...items.filter((it) => it.isAsset && it.assetCode).map((it) => ({
          assetCode:    it.assetCode,
          issueQty:     Number(it.issueQty) || (it.unitIds || []).length,
          assetBatchId: it.assetBatchId ? Number(it.assetBatchId) : null,
          unitIds:      it.unitIds || [],
        })),
        // item loan lines: lent from stock, repaid in kind
        ...items.filter((it) => !it.isAsset && it.itemId && Number(it.issueQty) > 0).map((it) => ({
          itemId:        it.itemId,
          issueQty:      Number(it.issueQty),
          stockLocation: it.stockLocation || "",
        })),
      ]));
      if (attachedFile) fd.append("attachedDoc", attachedFile);
      else if (mode === "edit" && !existingFileUrl) fd.append("clearAttachedDoc", "true");
      return fd;
    }

    const itemsPayload = items
      .filter((it) => Number(it.issueQty) > 0)
      .map((it) => ({
        orderItemId:      it.orderItemId || null,
        itemId:           it.itemId      || null,
        issueQty:         Number(it.issueQty),
        stockLocation:    it.stockLocation    || "",
        itemUsedLocation: it.itemUsedLocation || "",
      }));
    fd.append("items", JSON.stringify(itemsPayload));

    if (attachedFile) fd.append("attachedDoc", attachedFile);
    else if (mode === "edit" && !existingFileUrl) fd.append("clearAttachedDoc", "true");
    return fd;
  };

  // ── SAVE DRAFT ─────────────────────────────────────────────────────────────
  const handleSaveDraft = async () => {
    if (!projectCode) {
      toast.error("Please select a project first");
      return;
    }
    if (!validateItems()) return;
    if (mode === "create" && !attachedFile) {
      toast.error("Please attach the document before saving");
      return;
    }

    let toastId;
    try {
      toastId = toast.loading(
        mode === "create" ? "Creating GIN..." : "Updating GIN...",
      );

      const res = await apiRequest({
        url:
          mode === "create"
            ? API_ENDPOINTS.RESOURCE.MATERIAL_MANAGEMENT.GIN.CREATE_GIN
            : `${API_ENDPOINTS.RESOURCE.MATERIAL_MANAGEMENT.GIN.UPDATE_GIN_BY_ID}/${ginId}`,
        method: mode === "create" ? "POST" : "PUT",
        data:   buildPayload(),
      });

      if (res?.data?.ginNo) form.setValue("ginNo", res.data.ginNo);
      if (res?.data?.uuid && onUuid) onUuid(res.data.uuid);

      {
        const url = res?.data?.attachedDoc ?? existingFileUrl;
        setExistingFileUrl(url);
        setInitialFileUrl(url);
        setAttachedFile(null);
        setFileResetKey((k) => k + 1);
      }

      setInitialFormData(getValues());
      setInitialItems([...items]);
      setIsEditing(false);
      setAllowSubmit(true);

      toast.success(
        mode === "create" ? "GIN created successfully" : "GIN updated successfully",
        { id: toastId },
      );

      // First-time create → navigate to edit/detail page
      if (mode === "create") {
        const newId = res.data?.ginId || res.data?.id;
        if (newId) {
          setTimeout(() => {
            router.push(`/resource-management/material/gin/${newId}`);
          }, 400);
        }
      }
    } catch (err) {
      toast.error(err.message || "Failed to save GIN", { id: toastId });
    }
  };

  // ── SUBMIT ─────────────────────────────────────────────────────────────────
  const handleSubmitGIN = async () => {
    if (!ginId) {
      toast.error("Please save as Draft first");
      return;
    }
    let toastId;
    try {
      toastId = toast.loading("Submitting GIN...");
      await apiRequest({
        url:    `${API_ENDPOINTS.RESOURCE.MATERIAL_MANAGEMENT.GIN.SUBMIT_GIN_BY_ID}/${ginId}`,
        method: "POST",
      });
      toast.success("GIN submitted successfully", { id: toastId });
      setIsSubmitted(true);
      setIsEditing(false);
      setAllowSubmit(false);
      onAfterSubmit?.();
    } catch (err) {
      toast.error(err.message || "Failed to submit GIN", { id: toastId });
    }
  };

  // ── EDIT / CANCEL ──────────────────────────────────────────────────────────
  const handleEdit = () => {
    if (isEditing) {
      // CANCEL — restore everything to last-saved state
      if (initialFormData) reset(initialFormData);
      setItems([...initialItems]);
      setAttachedFile(null);
      setExistingFileUrl(initialFileUrl);
      setFileResetKey((k) => k + 1);
      setIsEditing(false);
      setAllowSubmit(true);
      return;
    }
    setIsEditing(true);
    setAllowSubmit(false);
  };


  // ── LOADING STATE ──────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-[300px]">
        <EdoxMark size={32} />
      </div>
    );
  }

  // ── RENDER ─────────────────────────────────────────────────────────────────
  return (
    <div className="p-3">
      {/* ── MAIN BODY: LEFT + RIGHT ──────────────────────────────────────── */}
      <div className="erp-split-row-xl flex flex-col items-start gap-4">

        {/* LEFT PANEL */}
        {sidebarOpen && (
          <GINLeftPanel
            form={form}
            disabled={disabled}
            mode={mode}
            onOrderItemsFetched={handleOrderItemsFetched}
            onStockItemsFetched={handleStockItemsFetched}
            onVendorClear={() => {
              setItems([]);
              setInitialItems([]);
            }}
            storeLocations={storeLocations}
            existingFileUrl={existingFileUrl}
            onFileChange={(file) => setAttachedFile(file)}
            onClearExisting={() => setExistingFileUrl("")}
            fileResetKey={fileResetKey}
          />
        )}

        {/* DIVIDER + COLLAPSE BUTTON — xl only */}
        <div className="erp-split-divider-xl flex-col items-center self-stretch">
          <div className="flex-1 w-px bg-sky-300" />
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            data-shortcut="panel"
            title={sidebarOpen ? "Collapse details panel (Alt+P)" : "Expand details panel (Alt+P)"}
            className={`flex items-center justify-center w-5 h-10 rounded border transition shrink-0 my-1 ${
              sidebarOpen
                ? "bg-sky-100 border-sky-300 hover:bg-sky-200 text-sky-600"
                : "bg-[#7fc3d4] border-[#4a9fb5] hover:bg-[#6ab8cb] text-white"
            }`}
          >
            {sidebarOpen ? <PanelLeftClose className="w-3.5 h-3.5" /> : <PanelLeftOpen className="w-3.5 h-3.5" />}
          </button>
          <div className="flex-1 w-px bg-sky-300" />
        </div>

        {/* RIGHT PANEL — items table */}
        <div className="w-full flex-1 min-w-0">
          {/* BASIC SECTION HEADER */}
          <div className="bg-[#d6e4f5] border border-[#b5b5b5] text-[#1c3a5e] px-3 py-1">
            <h2 className="text-[15px] font-semibold text-[#1a3a5c]">BASIC</h2>
          </div>

          {loanInfo && (
            <div className="border border-t-0 border-[#c7cfbf] bg-white px-3 py-1.5 text-[13px]">
              Asset loan{" "}
              <Link className="font-semibold text-blue-700 hover:underline" href={`/asset-management/loans/${loanInfo.id}`}>
                {loanInfo.no}
              </Link>{" "}
              · {String(loanInfo.status || "").toLowerCase().replace(/_/g, " ")}
            </div>
          )}

          {isAssetLoan(form.watch("issueCategory")) ? (
            <div className="pt-2">
              <GINAssetLines
                lines={items.filter((it) => it.isAsset)}
                onChange={(lines) => setItems((prev) => [...lines, ...prev.filter((it) => !it.isAsset)])}
                disabled={disabled}
                projectCode={projectCode}
                availMap={availMap}
                setAvailMap={setAvailMap}
              />
              <div className="mt-3 border border-b-0 border-[#b5b5b5] bg-[#eef3ea] px-3 py-1 text-[13px] font-semibold text-[#2f4a1f]">
                Items lent from stock
                <span className="ml-2 font-normal text-[12px] text-gray-600">
                  cement, steel… — {form.watch("toProjectCode") || "the borrower"} repays the same item in kind, in parts;
                  pick a Store Location on the left to load stock
                </span>
              </div>
              <GINItemsTable
                items={items.filter((it) => !it.isAsset)}
                onItemChange={(i, field, value) => {
                  const offset = items.filter((it) => it.isAsset).length;
                  handleItemChange(offset + i, field, value);
                }}
                disabled={disabled}
                storeLocations={storeLocations}
                isPoRequired={false}
                projectCode={projectCode}
              />
            </div>
          ) : (
            <GINItemsTable
              items={items}
              onItemChange={handleItemChange}
              disabled={disabled}
              storeLocations={storeLocations}
              isPoRequired={isPoRequired(form.watch("issueCategory"))}
              projectCode={projectCode}
            />
          )}
        </div>

      </div>

      {/* ── ACTION BUTTONS ────────────────────────────────────────────────── */}
      {!isViewMode && (
        <div className="flex justify-end gap-3 mt-5 pt-3 flex-wrap">
          {/* Save as Draft — while actively editing */}
          {((mode === "create" && isEditing) ||
            (mode === "edit" && isEditing && !isSubmitted)) && (
            <SaveDraftButton
              onClick={() => handleSubmit(handleSaveDraft)()}
              loading={isSubmitting}
              disabled={isSubmitting}
              requireConfirmation
              confirmationTitle="Save as Draft?"
              confirmationMessage="The GIN will be saved as a draft. You can edit and submit later."
            />
          )}

          {/* Submit — only after draft saved, not while editing */}
          <SaveButton
            onClick={() => handleSubmit(handleSubmitGIN)()}
            loading={isSubmitting}
            disabled={
              !allowSubmit || isEditing || isSubmitted || isSubmitting || mode === "create"
            }
            requireConfirmation
            confirmationTitle="Submit GIN?"
            confirmationMessage="Once submitted, this GIN will go for approval."
          >
            Submit
          </SaveButton>

          {/* Edit / Cancel — only in edit mode */}
          {mode === "edit" && !isSubmitted && (
            <EditButton onClick={handleEdit} disabled={isSubmitting}>
              {isEditing ? "Cancel" : "Edit"}
            </EditButton>
          )}

          {mode === "edit" && !isEditing && (
            <DeleteRequestButton
              moduleCode="GIN"
              recordId={Number(ginId)}
              onDeleted={() => router.back()}
            />
          )}
        </div>
      )}
    </div>
  );
}
