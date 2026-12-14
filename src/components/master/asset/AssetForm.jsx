"use client";

import { useEffect, useState } from "react";
import { useFormWithToast as useForm } from "@/hooks/useFormWithToast";
import { Input } from "@/components/ui/input";
import SaveButton from "@/components/common/SaveButton";
import EditButton from "@/components/common/EditButton";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { toast } from "sonner";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import SearchableSelect from "@/components/common/SearchableSelect";
import { getInputClass } from "@/lib/formStyles";
import AmountInput from "@/components/common/AmountInput";

const assetSchema = z.object({
  itemCategoryId: z.string().min(1, "Item Category is required"),
  ccCodeId: z.string().min(1, "CC Category is required"),
  assetName: z.string().min(1, "Asset Name is required"),
  assetDescription: z.string().min(1, "Asset Description is required"),
  unit: z.string().min(1, "Unit is required"),
  hsnSac: z.string().min(1, "HSN/SAC is required"),
  gstPercentage: z.string().min(1, "GST % is required"),
  trackingMode: z.enum(["BATCH", "INDIVIDUAL"]),
  unitPrefix: z.string().max(10, "Up to 10 characters").regex(/^[A-Za-z0-9-]*$/, "Letters, digits and - only").optional(),
  serialRequired: z.boolean().optional(),
});

export default function AssetForm({
  mode = "create",
  disabled = false,
  assetId,
  initialData,
  categories = [],
}) {
  const [isEditing, setIsEditing] = useState(mode === "create");
  const [ccList, setCcList] = useState([]);
  const [loadingCc, setLoadingCc] = useState(false);
  const [unitList, setUnitList] = useState([]);
  const [loadingUnits, setLoadingUnits] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    getValues,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(assetSchema),
    defaultValues: {
      assetDisplayCode: "",
      itemCategoryId: "",
      ccCodeId: "",
      assetName: "",
      assetDescription: "",
      unit: "",
      hsnSac: "",
      gstPercentage: "",
      trackingMode: "BATCH",
      unitPrefix: "",
      serialRequired: false,
    },
  });

  const selectedCategory = watch("itemCategoryId");
  const isViewMode = disabled;

  const fieldDisabled = isViewMode || !isEditing || isSubmitting;
  // once assets of this code are registered, what classifies them is fixed
  const hasReceipts = !!initialData?.hasReceipts;
  const lockedDisabled = fieldDisabled || hasReceipts;
  const trackingMode = watch("trackingMode");

  //  FETCH CC LIST BASED ON CATEGORY
  useEffect(() => {
    if (!selectedCategory) return;

    const fetchCC = async () => {
      try {
        setLoadingCc(true);

        const res = await apiRequest({
          url: `${API_ENDPOINTS.MASTER.GET_ALL_CC_CODE}?categoryId=${selectedCategory}&key=asset`,
        });

        setCcList(res.data || []);

        // clear only in create mode
        if (mode === "create") {
          setValue("ccCodeId", "");
        }
      } catch {
        setCcList([]);
      } finally {
        setLoadingCc(false);
      }
    };

    fetchCC();
  }, [selectedCategory]);
  // FETCH UNIT LIST
  useEffect(() => {
    const fetchUnitList = async () => {
      try {
        setLoadingUnits(true);

        const res = await apiRequest({
          url: API_ENDPOINTS.MASTER.GET_ALL_UNIT,
        });

        setUnitList(res.data || []);
      } catch (err) {
        console.log(err);
        setUnitList([]);
      } finally {
        setLoadingUnits(false);
      }
    };

    fetchUnitList();
  }, []);

  //  SET EDIT DATA
  useEffect(() => {
    if (
      initialData && // edit, view or copy
      categories.length &&
      unitList.length
    ) {
      reset({
        ...initialData,
        itemCategoryId: String(initialData.itemCategoryId),
        ccCodeId: String(initialData.ccCodeId || ""),
        unit: String(initialData.unit || ""),
        trackingMode: initialData.trackingMode || "BATCH",
        unitPrefix: initialData.unitPrefix || "",
        serialRequired: !!initialData.serialRequired,
      });
    }
  }, [initialData, categories, unitList]);

  //  CANCEL
  const handleCancel = () => {
    if (!initialData) return;

    reset({
      ...initialData,
      itemCategoryId: String(initialData.itemCategoryId),
      ccCodeId: String(initialData.ccCodeId),
      trackingMode: initialData.trackingMode || "BATCH",
      unitPrefix: initialData.unitPrefix || "",
      serialRequired: !!initialData.serialRequired,
    });

    setIsEditing(false);
  };

  //  SUBMIT
  const onSubmit = async () => {
    let toastId;

    try {
      toastId = toast.loading("Saving...");

      const v = getValues();

      const payload = {
        itemCategoryId: v.itemCategoryId,
        ccCodeId: Number(v.ccCodeId),
        assetName: v.assetName,
        assetDescription: v.assetDescription,
        unit: Number(v.unit),
        hsnSac: v.hsnSac,
        gstPercentage: Number(v.gstPercentage),
        trackingMode: v.trackingMode,
        unitPrefix: v.trackingMode === "INDIVIDUAL" ? (v.unitPrefix || "").toUpperCase() : "",
        serialRequired: v.trackingMode === "INDIVIDUAL" && !!v.serialRequired,
      };

      if (mode === "create") {
        const res = await apiRequest({
          url: API_ENDPOINTS.MASTER.CREATE_ASSET,
          method: "POST",
          data: payload,
        });

        const d = res.data[0];
        setValue("assetDisplayCode", d.assetDisplayCode);
        setIsEditing(false);

        toast.success("Created", { id: toastId });
      } else {
        const res = await apiRequest({
          url: `${API_ENDPOINTS.MASTER.UPDATE_ASSET_BY_ID}/${assetId}`,
          method: "PUT",
          data: payload,
        });

        const d = res.data[0];
        setValue("assetDisplayCode", d.assetDisplayCode);
        setIsEditing(false);

        toast.success("Updated", { id: toastId });
      }
    } catch (err) {
      toast.error(err?.message || "Failed", { id: toastId });
    }
  };

  const label =
    "erp-label w-[220px] h-[30px] flex items-center px-3 justify-start gap-0.5 text-[#1c3a5e] border-b border-[#c2cdd4] after:content-[':'] after:ml-auto after:pl-1 after:shrink-0 text-sm";

  return (
    // PM-style panel (same look as every other module's forms), Save under it
    <div className="p-3 flex flex-col gap-3 w-full max-w-[860px]">
    <div className="erp-panel flex flex-col gap-1">
      {/* CODE */}
      <div className="flex gap-2">
        <div className={label}>Asset Code</div>
        <Input
          {...register("assetDisplayCode")}
          disabled
          className={`${getInputClass(false, true)} w-[200px]`}
          placeholder="[Auto]"
        />
      </div>
      <div className="space-y-1">
        {/* CATEGORY */}
        <div className="flex gap-2">
          <div className={label}>Item Category</div>
          <select
            {...register("itemCategoryId")}
            disabled={lockedDisabled}
            className={`flex-1 ${getInputClass(errors.itemCategoryId, fieldDisabled)}`}
          >
            <option value="">Select</option>
            {categories.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        {/* CC */}
        <div className="flex gap-2 items-start">
          <div className={label}>CC Category</div>

          <div className="flex-1">
            <SearchableSelect
              options={ccList}
              value={watch("ccCodeId")}
              onChange={(value) => setValue("ccCodeId", String(value))}
              placeholder={loadingCc ? "Loading..." : "Select CC"}
              disabled={lockedDisabled || loadingCc}
              labelKey="ccName"
              valueKey="ccId"
              searchKeys={["ccName", "ccCode"]}
            />
          </div>
        </div>
      </div>
      <div className="space-y-1">
        {/* NAME */}
        <div className="flex gap-2">
          <div className={label}>Asset Name</div>
          <Input
            {...register("assetName")}
            disabled={fieldDisabled}
            className={`flex-1 ${getInputClass(errors.assetName, fieldDisabled)}`}
          />
        </div>

        {/* DESC */}
        <div className="flex gap-2 items-start">
          <div className={label}>Asset Description</div>
          <textarea
            {...register("assetDescription")}
            disabled={fieldDisabled}
            className={`flex-1 ${getInputClass(errors.assetDescription, fieldDisabled)}  px-2 py-1 min-h-[80px] resize-none
                 disabled:cursor-not-allowed `}
          />
        </div>
      </div>

      {/* BOTTOM */}
      <div className="grid grid-cols-1 gap-y-1 mt-1">
        <div className="space-y-1">
          {/* <div className="flex gap-2">
            <div className={label}>Unit</div>
            <Input
              {...register("unit")}
              disabled={fieldDisabled}
              className={`flex-1 ${errors.unit && "border-red-500"} ${inputClass}`}
            />
          </div> */}
          <div className="flex gap-2 items-start">
            <div className={label + " h-[30px]"}>Unit</div>

            <div className="flex-1">
              <SearchableSelect
                options={unitList}
                value={watch("unit")}
                onChange={(value) => setValue("unit", String(value))}
                placeholder={loadingUnits ? "Loading..." : "SingleSelect Unit"}
                searchPlaceholder="Search by short/unit/parent/category name"
                disabled={fieldDisabled || loadingUnits}
                labelKey="shortName"
                valueKey="unitId"
                dropdownPosition="up"
                searchKeys={[
                  "shortName",
                  "unitName",
                  "parentUnitName",
                  "categoryName",
                ]}
                className={`
                    ${
                      errors.unit &&
                      "border-red-500 bg-red-50 focus-visible:ring-red-500"
                    }
                    
                  `}
              />
            </div>
          </div>

          <div className="flex gap-2">
            <div className={label}>HSN/SAC</div>
            <Input
              {...register("hsnSac")}
              disabled={fieldDisabled}
              className={`flex-1 ${getInputClass(errors.hsnSac, fieldDisabled)}`}
            />
          </div>

          <div className="flex gap-2">
            <div className={label}>GST %</div>
            <AmountInput
              {...register("gstPercentage")}
              value={watch("gstPercentage")}
              disabled={fieldDisabled}
              className={`flex-1 ${getInputClass(errors.gstPercentage, fieldDisabled)}`}
            />
          </div>
        </div>

        {/* ASSET MANAGEMENT: how units of this code are tracked */}
        <div className="space-y-1">
          <div className="flex gap-2">
            <div className={label}>Tracking</div>
            <select
              {...register("trackingMode")}
              disabled={lockedDisabled}
              className={`flex-1 ${getInputClass(errors.trackingMode, lockedDisabled)}`}
            >
              <option value="BATCH">By quantity (batch) — pipes, props, shuttering</option>
              <option value="INDIVIDUAL">Each unit tagged — laptops, machines, tools</option>
            </select>
          </div>
          {trackingMode === "INDIVIDUAL" && (
            <>
              <div className="flex gap-2">
                <div className={label}>Tag Prefix</div>
                <Input
                  {...register("unitPrefix")}
                  disabled={lockedDisabled}
                  placeholder="Blank = asset code (e.g. LAP → LAP-0001)"
                  className={`flex-1 uppercase ${getInputClass(errors.unitPrefix, lockedDisabled)}`}
                />
              </div>
              <div className="flex gap-2 items-center">
                <div className={label}>Serial No. Required</div>
                <input
                  type="checkbox"
                  {...register("serialRequired")}
                  disabled={fieldDisabled}
                  className="h-4 w-4"
                />
              </div>
            </>
          )}
          {hasReceipts && (
            <p className="text-xs text-amber-700 pl-1">
              Assets of this code are already registered, so category, CC, tracking and tag prefix are locked.
            </p>
          )}
        </div>
      </div>

      {/* BUTTONS */}
      </div>

      <div className="flex justify-end gap-3 mt-1">
        {!isViewMode && (
          <SaveButton
            onClick={() => handleSubmit(onSubmit)()}
            loading={isSubmitting}
            disabled={!isEditing || isSubmitting}
          />
        )}

        {mode === "edit" && !isViewMode && (
          <EditButton
            onClick={isEditing ? handleCancel : () => setIsEditing(true)}
            disabled={isSubmitting}
          >
            {isEditing ? "Cancel" : "Edit"}
          </EditButton>
        )}
      </div>
    </div>
  );
}
