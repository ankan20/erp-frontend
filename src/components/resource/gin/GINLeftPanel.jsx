"use client";

import DateField from "@/components/common/DateField";
import { useEffect, useRef, useState } from "react";
import { Controller } from "react-hook-form";
import { toast } from "sonner";
import FileUpload, { ACCEPT_DOC, TYPES_DOC } from "@/components/common/FileUpload";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import ExpandableTextField from "@/components/common/ExpandableTextField";
import SearchableSelect from "@/components/common/SearchableSelect";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { getInputClass, labelClass } from "@/lib/formStyles";
import { getLocalStorage } from "@/lib/localStorage";

// ── GIN CATEGORY CONFIG — underscore keys (URL-safe), label for display ──────
// needsPO: true → requires vendor + purchase order selection
// needsPO: false → stock-based flow, items come from stock_ledger
const GIN_CATEGORY_CONFIG = {
  Project_Consumption: {
    label: "Project Consumption",
    needsPO: false,
    costHeads: [
      { label: "Project Work", value: "Project_Work" },
      { label: "Fixed Asset", value: "Fixed_Asset" },
    ],
  },
  Return_to_Vendor: {
    label: "Return to Vendor",
    needsPO: true,
    costHeads: [
      { label: "Project Work", value: "Project_Work" },
      { label: "Fixed Asset", value: "Fixed_Asset" },
    ],
  },
  Return_to_Customer: {
    label: "Return to Customer",
    needsPO: false,
    costHeads: [
      { label: "Project Work", value: "Project_Work" },
      { label: "Fixed Asset", value: "Fixed_Asset" },
    ],
  },
  Site_Transfer_Order: {
    label: "Site Transfer Order",
    needsPO: true,
    costHeads: [
      { label: "Project Work", value: "Project_Work" },
      { label: "Fixed Asset", value: "Fixed_Asset" },
    ],
  },
  Returnable_Inventory: {
    label: "Returnable Inventory",
    needsPO: false,
    costHeads: [
      { label: "Fixed Asset", value: "Fixed_Asset" },
    ],
  },
  Loan_to_Others: {
    label: "Loan to Others",
    needsPO: false,
    costHeads: [
      { label: "Project Work", value: "Project_Work" },
      { label: "Fixed Asset", value: "Fixed_Asset" },
    ],
  },
  Chargeable_to_Vendor: {
    label: "Chargeable to Vendor",
    needsPO: true,
    costHeads: [
      { label: "Project Work", value: "Project_Work" },
      { label: "Fixed Asset", value: "Fixed_Asset" },
    ],
  },
  // Asset Management: lend Asset Codes (asset register) and stock items (repaid in kind) to another project
  Inter_Project_Loan: {
    label: "Inter-Project Loan (Assets & Items)",
    needsPO: false,
    assetLoan: true,
    costHeads: [
      { label: "Fixed Asset", value: "Fixed_Asset" },
    ],
  },
};

export const ISSUE_CATEGORY_OPTIONS = Object.entries(GIN_CATEGORY_CONFIG).map(
  ([value, config]) => ({ label: config.label, value }),
);

export function isPoRequired(issueCategory) {
  return GIN_CATEGORY_CONFIG[issueCategory]?.needsPO ?? false;
}

export function isAssetLoan(issueCategory) {
  return GIN_CATEGORY_CONFIG[issueCategory]?.assetLoan ?? false;
}

// Item category is always "Material" for GIN
const ITEM_CATEGORY = "Material";

const COST_FACTOR_OPTIONS = [
  { label: "Chargeable", value: "Chargeable" },
  { label: "Non Chargeable", value: "Non_Chargeable" },
];

// Convert YYYYMMDD → YYYY-MM-DD for date inputs
const fmt = (d) => {
  if (!d) return "";
  const s = String(d).replace(/-/g, "");
  if (s.length === 8)
    return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
  return d;
};

const LABEL = `${labelClass} w-[180px] min-w-[180px] max-w-[180px]`;

// ── COMPONENT ─────────────────────────────────────────────────────────────────
export default function GINLeftPanel({
  form,
  disabled,
  mode,
  onOrderItemsFetched,
  onStockItemsFetched,
  onVendorClear,
  storeLocations = [],
  existingFileUrl,
  onFileChange,
  onClearExisting,
  fileResetKey,
}) {
  const {
    register,
    control,
    setValue,
    watch,
    formState: { errors },
  } = form;

  const projectInfo = getLocalStorage("projectInfo");
  const projectCode = projectInfo?.projectCode || "";
  const projectId = projectInfo?.projectId;

  const vendorId = watch("vendorId");
  const issueCategory = watch("issueCategory");
  const costHead = watch("costHead");
  const storeLocation = watch("storeLocation");

  const userChangedRef = useRef(false);

  const [ledgerList, setLedgerList] = useState([]);
  const [projects, setProjects] = useState([]);
  const [despatchOptions, setDespatchOptions] = useState([]);
  const [vendorOrders, setVendorOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [loadingItems, setLoadingItems] = useState(false);
  const [loadingStock, setLoadingStock] = useState(false);

  const categoryConfig = GIN_CATEGORY_CONFIG[issueCategory] || { costHeads: [], needsPO: false };
  const costHeadOptions = categoryConfig.costHeads;
  const needsPO = categoryConfig.needsPO;
  const assetLoan = !!categoryConfig.assetLoan;

  // ── LOAD LEDGER LIST (vendors / parties) ──────────────────────────────────
  useEffect(() => {
    const fetch = async () => {
      try {
        const res = await apiRequest({
          url: API_ENDPOINTS.MASTER.GET_ALL_LEDGER,
        });
        setLedgerList((res.data || []).slice().sort((a, b) => (a.ledgerName || "").localeCompare(b.ledgerName || "")));
      } catch (err) {
        toast.error(err?.message || "Failed to load vendor list");
      }
    };
    fetch();
  }, []);

  // ── LOAD PROJECT ADDRESSES (for Despatch From) ────────────────────────────
  useEffect(() => {
    if (!projectId) return;
    const fetch = async () => {
      try {
        const res = await apiRequest({
          url: `${API_ENDPOINTS.SETTINGS.GET_PROJECT_BY_ID}/${projectId}`,
        });
        const d = res.data?.[0];
        if (!d) return;
        const despatch = [
          d.shippingAddress,
          d.shippingAddress2,
          d.shippingAddress3,
          d.billingAddress,
        ].filter(Boolean);
        setDespatchOptions(despatch);
      } catch (err) {
        toast.error(err?.message || "Failed to load project addresses");
      }
    };
    fetch();
  }, [projectId]);

  // ── FETCH VENDOR ORDERS (PO-based categories only) ────────────────────────
  useEffect(() => {
    if (!needsPO || !vendorId || !projectCode) {
      setVendorOrders([]);
      return;
    }
    const fetch = async () => {
      setLoadingOrders(true);
      try {
        let url = `${API_ENDPOINTS.RESOURCE.MATERIAL_MANAGEMENT.GIN.GET_VENDOR_ORDERS}?vendorId=${vendorId}&projectCode=${projectCode}`;
        if (issueCategory)
          url += `&issueCategory=${encodeURIComponent(issueCategory)}`;
        if (costHead) url += `&costHead=${encodeURIComponent(costHead)}`;
        const res = await apiRequest({ url });
        const orders = res.data || [];
        setVendorOrders(orders);
        if (orders.length === 0 && userChangedRef.current) {
          toast.info("No approved orders found for the selected party / category filters");
        }
        userChangedRef.current = false;
      } catch {
        setVendorOrders([]);
      } finally {
        setLoadingOrders(false);
      }
    };
    fetch();
  }, [vendorId, issueCategory, costHead, projectCode, needsPO]);

  // ── FETCH STOCK ITEMS (stock-based categories, no PO) ────────────────────
  useEffect(() => {
    // a loan GIN lends stock items too (item loans) — its cost head is not a stock filter
    if (needsPO || !projectCode || !issueCategory) return;
    if (mode !== "create") return;
    const fetch = async () => {
      setLoadingStock(true);
      try {
        let url = `${API_ENDPOINTS.RESOURCE.MATERIAL_MANAGEMENT.GIN.GET_STOCK_ITEMS}?projectCode=${projectCode}`;
        if (storeLocation)
          url += `&locationId=${encodeURIComponent(storeLocation)}`;
        if (costHead && !assetLoan)
          url += `&costHead=${encodeURIComponent(costHead)}`;
        const res = await apiRequest({ url });
        onStockItemsFetched?.(res.data || []);
      } catch {
        onStockItemsFetched?.([]);
      } finally {
        setLoadingStock(false);
      }
    };
    fetch();
  }, [issueCategory, projectCode, storeLocation, costHead, needsPO, assetLoan]);

  // ── PROJECTS (To Project of an inter-project loan) ────────────────────────
  useEffect(() => {
    if (!assetLoan || !projectCode) return;
    apiRequest({ url: `${API_ENDPOINTS.SETTINGS.GET_ALL_PROJECTS}?excludeCurrent=true&currentProjectCode=${projectCode}` })
      .then((res) =>
        setProjects(
          (res.data || [])
            .filter((p) => p.projectCode !== projectCode)
            .map((p) => ({ ...p, label: `${p.projectCode} · ${p.projectName || ""}` })),
        ),
      )
      .catch(() => setProjects([]));
  }, [assetLoan, projectCode]);

  // ── HANDLE VENDOR CHANGE ──────────────────────────────────────────────────
  const handleVendorChange = (val) => {
    userChangedRef.current = true;
    if (!val) {
      setValue("partyAddress", "");
      setValue("partyGstn", "");
    } else {
      const vendor = ledgerList.find((l) => String(l.ledgerId) === String(val));
      if (vendor) {
        setValue("partyAddress", vendor.registeredAddress || vendor.corporateAddress || "");
        setValue("partyGstn", vendor.gstin || "");
      }
    }
    if (mode === "create") {
      setValue("orderId", "");
      setValue("orderDate", "");
      onVendorClear?.();
    }
  };

  // ── HANDLE ISSUE CATEGORY CHANGE ─────────────────────────────────────────
  const handleIssueCategoryChange = (val) => {
    userChangedRef.current = true;
    setValue("issueCategory", val);
    setValue("itemCategory", ITEM_CATEGORY);
    const config = GIN_CATEGORY_CONFIG[val];
    if (config?.costHeads.length === 1) {
      setValue("costHead", config.costHeads[0].value);
    } else {
      const cur = watch("costHead");
      if (cur && !config?.costHeads.some((h) => h.value === cur))
        setValue("costHead", "");
    }
    if (mode === "create") {
      setValue("orderId", "");
      setValue("orderDate", "");
      setValue("storeLocation", "");
      onVendorClear?.();
    }
  };

  // ── HANDLE ORDER SELECT ───────────────────────────────────────────────────
  const handleOrderSelect = async (val) => {
    setValue("orderId", val);
    const order = vendorOrders.find((o) => String(o.id) === String(val));
    setValue("orderDate", order?.orderDate ? fmt(order.orderDate) : "");

    if (!val) {
      onOrderItemsFetched(null);
      return;
    }

    setLoadingItems(true);
    try {
      const res = await apiRequest({
        url: `${API_ENDPOINTS.RESOURCE.MATERIAL_MANAGEMENT.GIN.GET_ORDER_ITEMS}/${val}`,
      });
      onOrderItemsFetched(res.data || null);
    } catch (err) {
      toast.error(err.message || "Failed to load order items");
      onOrderItemsFetched(null);
    } finally {
      setLoadingItems(false);
    }
  };

  // ── RENDER ────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-y-4 w-full erp-split-panel-xl shrink-0 erp-split-scroll-xl pr-1">
      {/* Groups: 1-col on mobile, 2-col on lg (tablet/laptop), 1-col on xl (side panel) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-1 gap-4">
        {/* ── GROUP 1: GIN INFO ────────────────────────────────────────────── */}
        <div className="erp-panel flex flex-col gap-[2px]">
          <span className="erp-panel-title">GIN Details:</span>
          {/* GIN No */}
          <div className="flex items-center">
            <div className={LABEL}>GIN No</div>
            <Input
              {...register("ginNo")}
              disabled
              placeholder="[Auto]"
              className={`${getInputClass(false, true)} w-[220px] h-[30px]`}
            />
          </div>

          {/* GIN Date */}
          <div className="flex items-center">
            <div className={LABEL}>GIN Date</div>
            <DateField
              {...register("ginDate")}
              disabled={disabled}
              className={`${getInputClass(!!errors.ginDate, disabled)} w-[220px] h-[30px]`}
            />
          </div>
          {/* {errors.ginDate && (
          <p className="text-red-500 text-[11px] ml-[184px]">{errors.ginDate.message}</p>
        )} */}
        </div>

        {/* ── GROUP 2: CATEGORY ────────────────────────────────────────────── */}
        <div className="erp-panel flex flex-col gap-[2px]">
          <span className="erp-panel-title">Category:</span>
          {/* Issue Category */}
          <div className="flex items-center">
            <div className={LABEL}>Issue Category</div>
            <div className="w-[220px]">
              <Controller
                control={control}
                name="issueCategory"
                render={({ field }) => (
                  <Select
                    value={field.value || ""}
                    onValueChange={(v) => {
                      field.onChange(v);
                      handleIssueCategoryChange(v);
                    }}
                    disabled={disabled}
                  >
                    <SelectTrigger
                      className={`${getInputClass(false, disabled)} w-full h-[30px]`}
                    >
                      <SelectValue placeholder="As per List" />
                    </SelectTrigger>
                    <SelectContent>
                      {ISSUE_CATEGORY_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          {/* Item Category — always Material, shown as disabled */}
          <div className="flex items-center">
            <div className={LABEL}>Item Category</div>
            <Input
              value={ITEM_CATEGORY}
              disabled
              className={`${getInputClass(false, true)} w-[220px] h-[30px]`}
            />
          </div>

          {/* Cost Head */}
          <div className="flex items-center">
            <div className={LABEL}>Cost Head</div>
            <div className="w-[220px]">
              <Controller
                control={control}
                name="costHead"
                render={({ field }) => (
                  <Select
                    value={field.value || ""}
                    onValueChange={(v) => {
                      userChangedRef.current = true;
                      field.onChange(v);
                    }}
                    disabled={disabled || costHeadOptions.length === 0}
                  >
                    <SelectTrigger
                      className={`${getInputClass(false, disabled)} w-full h-[30px]`}
                    >
                      <SelectValue placeholder="Project Work / Fixed Asset" />
                    </SelectTrigger>
                    <SelectContent>
                      {costHeadOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          {/* Cost Factor */}
          <div className="flex items-center">
            <div className={LABEL}>Cost Factor</div>
            <div className="w-[220px]">
              <Controller
                control={control}
                name="costFactor"
                render={({ field }) => (
                  <Select
                    value={field.value || ""}
                    onValueChange={field.onChange}
                    disabled={disabled}
                  >
                    <SelectTrigger
                      className={`${getInputClass(false, disabled)} w-full h-[30px]`}
                    >
                      <SelectValue placeholder="Chargeable / Non Chargeable" />
                    </SelectTrigger>
                    <SelectContent>
                      {COST_FACTOR_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>
        </div>

        {/* ── LOAN: TO PROJECT + EXPECTED RETURN (Inter_Project_Loan) ─────── */}
        {assetLoan && (
          <div className="flex flex-col gap-[2px]">
            <div className="flex items-center">
              <div className={LABEL}>To Project *</div>
              <div className="w-[220px]">
                <Controller
                  control={control}
                  name="toProjectCode"
                  render={({ field }) =>
                    projects.length ? (
                      <SearchableSelect
                        options={projects}
                        value={field.value || ""}
                        onChange={(val) => field.onChange(val || "")}
                        disabled={disabled}
                        placeholder="Borrowing project"
                        labelKey="label"
                        valueKey="projectCode"
                        searchKeys={["projectCode", "projectName"]}
                      />
                    ) : (
                      <Input
                        value={field.value || ""}
                        onChange={(e) => field.onChange(e.target.value.trim().toUpperCase())}
                        disabled={disabled}
                        placeholder="Project code"
                        className={`${getInputClass(false, disabled)} w-full h-[30px]`}
                      />
                    )
                  }
                />
              </div>
            </div>
            <div className="flex items-center">
              <div className={LABEL}>Expected Return</div>
              <DateField
                {...register("expectedReturnDate")}
                disabled={disabled}
                className={`${getInputClass(false, disabled)} w-[220px] h-[30px]`}
              />
            </div>
          </div>
        )}

        {/* ── GROUP 3: STORE LOCATION (stock-based categories) ────────────── */}
        {!needsPO && issueCategory && (
          <div className="erp-panel flex flex-col gap-[2px]">
          <span className="erp-panel-title">{assetLoan ? "Store Location (items lent from stock):" : "Store Location:"}</span>
            <div className="flex items-center">
              <div className={LABEL}>Store Location</div>
              <div className="w-[220px]">
                <Controller
                  control={control}
                  name="storeLocation"
                  render={({ field }) => (
                    <SearchableSelect
                      options={storeLocations}
                      value={field.value || ""}
                      onChange={(val) => field.onChange(val || "")}
                      disabled={disabled}
                      placeholder="All Locations"
                      labelKey="locationName"
                      valueKey="locationName"
                      searchKeys={["locationName"]}
                    />
                  )}
                />
              </div>
            </div>
            {loadingStock && (
              <p className="text-[11px] text-gray-400 ml-[184px]">Loading stock items…</p>
            )}
          </div>
        )}

        {/* ── GROUP 3b: PARTY (PO-based categories) ──────────────────────── */}
        {needsPO && (
          <div className="erp-panel flex flex-col gap-[2px]">
          <span className="erp-panel-title">Party:</span>
            <div className="flex items-center">
              <div className={LABEL}>Party Name</div>
              <div className="w-[220px]">
                <Controller
                  control={control}
                  name="vendorId"
                  render={({ field }) => (
                    <SearchableSelect
                      options={ledgerList}
                      value={field.value ? String(field.value) : ""}
                      onChange={(val) => {
                        field.onChange(val ? String(val) : "");
                        handleVendorChange(val ? String(val) : "");
                      }}
                      disabled={disabled}
                      placeholder="Select from Vendor List"
                      labelKey="ledgerName"
                      valueKey="ledgerId"
                      searchKeys={["ledgerName"]}
                      className={errors.vendorId ? "border-red-500" : ""}
                    />
                  )}
                />
              </div>
            </div>

            <div className="flex items-center">
              <div className={LABEL}>Party Address</div>
              <div className="w-[220px]">
                <Controller
                  control={control}
                  name="partyAddress"
                  render={({ field }) => (
                    <ExpandableTextField
                      value={field.value}
                      onChange={field.onChange}
                      disabled
                      title="Party Address"
                      placeholder="[Auto]"
                      minHeight="min-h-[30px]"
                      modalHeight="min-h-[180px]"
                    />
                  )}
                />
              </div>
            </div>

            <div className="flex items-center">
              <div className={LABEL}>Party GSTN</div>
              <div className="w-[220px]">
                <Controller
                  control={control}
                  name="partyGstn"
                  render={({ field }) => (
                    <ExpandableTextField
                      value={field.value}
                      onChange={field.onChange}
                      disabled
                      title="Party GSTN"
                      placeholder="[Auto]"
                      minHeight="min-h-[30px]"
                      modalHeight="min-h-[140px]"
                    />
                  )}
                />
              </div>
            </div>
          </div>
        )}

        {/* ── GROUP 4: ORDER (PO-based categories only) ────────────────────── */}
        {needsPO && (
          <div className="erp-panel flex flex-col gap-[2px]">
          <span className="erp-panel-title">Order:</span>
            <div className="flex items-center">
              <div className={LABEL}>Order No</div>
              <div className="w-[220px]">
                <Controller
                  control={control}
                  name="orderId"
                  render={({ field }) => (
                    <Select
                      value={field.value ? String(field.value) : ""}
                      onValueChange={(v) => {
                        field.onChange(v);
                        handleOrderSelect(v);
                      }}
                      disabled={disabled || loadingOrders || loadingItems}
                    >
                      <SelectTrigger
                        className={`
                        ${getInputClass(!!errors.orderId, disabled)}
                        w-full h-[30px]
                        ${!disabled && !errors.orderId ? "bg-[#fff8c5] border-[#c9a800]" : ""}
                      `}
                      >
                        <SelectValue
                          placeholder={
                            loadingOrders
                              ? "Loading orders..."
                              : loadingItems
                                ? "Loading items..."
                                : "Select from Filter Order List"
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {vendorOrders.map((o) => (
                          <SelectItem key={o.id} value={String(o.id)}>
                            {o.orderNo}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>

            <div className="flex items-center">
              <div className={LABEL}>Order Date</div>
              <Input
                {...register("orderDate")}
                disabled
                placeholder="[Auto]"
                className={`${getInputClass(false, true)} w-[220px] h-[30px]`}
              />
            </div>
          </div>
        )}

        {/* ── GROUP 5: SITE & ADDRESSES ─────────────────────────────────────── */}
        <div className="erp-panel flex flex-col gap-[2px]">
          <span className="erp-panel-title">Site & Addresses:</span>
          {/* Site — auto */}
          <div className="flex items-center">
            <div className={LABEL}>Site</div>
            <Input
              value={projectCode}
              disabled
              placeholder="[Auto]"
              className={`${getInputClass(false, true)} w-[220px] h-[30px]`}
            />
          </div>

          {/* Despatch From — select from store locations */}
          <div className="flex items-center">
            <div className={LABEL}>Despatch From</div>
            <div className="w-[220px]">
              <Controller
                control={control}
                name="despatchFrom"
                render={({ field }) => (
                  <SearchableSelect
                    options={storeLocations}
                    value={field.value || ""}
                    onChange={field.onChange}
                    disabled={disabled}
                    placeholder="Select Store Location"
                    labelKey="locationName"
                    valueKey="locationName"
                    searchKeys={["locationName"]}
                  />
                )}
              />
            </div>
          </div>

          {/* Shipping To — expandable text */}
          <div className="flex items-center">
            <div className={LABEL}>Shipping To</div>
            <div className="w-[220px]">
              <Controller
                control={control}
                name="shippingTo"
                render={({ field }) => (
                  <ExpandableTextField
                    value={field.value}
                    onChange={field.onChange}
                    disabled={disabled}
                    title="Shipping To"
                    placeholder="Text"
                    minHeight="min-h-[30px]"
                    modalHeight="min-h-[200px]"
                  />
                )}
              />
            </div>
          </div>
        </div>

        {/* ── GROUP 6: ADDITIONAL DETAILS ───────────────────────────────────── */}
        <div className="erp-panel flex flex-col gap-[2px]">
          <span className="erp-panel-title">Additional Details:</span>
          {/* Recommendation By */}
          <div className="flex items-center">
            <div className={LABEL}>Recommendation By</div>
            <Input
              {...register("recommendationBy")}
              disabled={disabled}
              placeholder="Text"
              className={`${getInputClass(false, disabled)} w-[220px] h-[30px]`}
            />
          </div>

          {/* Issue Slip No */}
          <div className="flex items-center">
            <div className={LABEL}>Issue Slip No</div>
            <Input
              {...register("issueSlipNo")}
              disabled={disabled}
              placeholder="Text"
              className={`${getInputClass(false, disabled)} w-[220px] h-[30px]`}
            />
          </div>

          {/* Handed Over To */}
          <div className="flex items-center">
            <div className={LABEL}>Handed Over To</div>
            <Input
              {...register("handedOverTo")}
              disabled={disabled}
              placeholder="Text"
              className={`${getInputClass(false, disabled)} w-[220px] h-[30px]`}
            />
          </div>
        </div>
      </div>
      {/* end groups grid */}

      {/* ── DOCUMENT ATTACHMENT ───────────────────────────────────────────── */}
      <div className="pb-2">
        <FileUpload
          label="Attached Doc"
          onChange={onFileChange}
          existingUrl={existingFileUrl}
          onClearExisting={onClearExisting}
          disabled={disabled}
          resetKey={fileResetKey}
          required={mode === "create"}
          accept={ACCEPT_DOC}
          allowedTypes={TYPES_DOC}
          showImagePreview
        />
      </div>
    </div>
  );
}
