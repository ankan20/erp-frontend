"use client";

import { useEffect, useRef, useState } from "react";

import { Input } from "@/components/ui/input";
import { Route, Trash2 } from "lucide-react";
import { getInputClass } from "@/lib/formStyles";
import SearchableSelect from "@/components/common/SearchableSelect";
import ExpandableTextField from "@/components/common/ExpandableTextField";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { formatQtyDisplay } from "@/helper/numberFormatter";
import QtyInput from "@/components/common/QtyInput";
import { useColumnResize } from "@/hooks/useColumnResize";
import HistorySuggestButton from "@/components/common/history-suggest/HistorySuggestButton";
import ItemTraceModal from "@/components/resource/indent/item-trace/ItemTraceModal";

export default function IndentItemsTable({
  fields,
  register,
  setValue,
  watch,
  append,
  remove,
  errors,
  isEditing,
  isSubmitting,
  itemsOptions,
  projectCode,
  indentId,
}) {
  const defaultItemRow = {
    itemCode: "",
    itemDisplayCode: "",
    itemName: "",
    note: "",
    unit: "",
    qty: "",
    ammenmendQty: "",
    location: "",
    isAsset: false,
  };

  const scrollRef = useRef(null);

  const [useLocations, setUseLocations] = useState([]);
  const { tableRef } = useColumnResize();

  // Track Item: only for saved rows, and only while not editing
  // (unsaved rows have no indent_item_id yet).
  const [traceRow, setTraceRow] = useState(null);
  const showTrack = !isEditing && fields.some((_, i) => watch(`items.${i}.indentItemId`));

  useEffect(() => {
    if (!projectCode) return;
    apiRequest({
      url: `${API_ENDPOINTS.SETTINGS.PROJECT_LOCATION.LIST}/${projectCode}`,
      method: "GET",
    })
      .then((res) => {
        const data = Array.isArray(res.data) ? res.data : [];
        setUseLocations(data.filter((l) => l.locationType === "Use"));
      })
      .catch(() => setUseLocations([]));
  }, [projectCode]);

  const totalQty = watch("items")?.reduce(
    (sum, item) => sum + Number(item.qty || 0),
    0,
  );

  const totalAmmenmendQty = watch("items")?.reduce(
    (sum, item) => sum + Number(item?.ammenmendQty || 0),
    0,
  );

  const handleItemSelect = (rowIndex, value, item) => {
    setValue(`items.${rowIndex}.itemCode`, item?.itemCode || "");
    setValue(`items.${rowIndex}.itemDisplayCode`, item?.itemDisplayCode || "");
    setValue(`items.${rowIndex}.itemName`, item?.itemName || "");
    setValue(`items.${rowIndex}.unit`, item?.unit || "");
    setValue(`items.${rowIndex}.isAsset`, item?.isAsset ?? false);
  };


  return (
    <div className="flex-1 min-w-0">
      <div className="border border-[#b5b5b5]">
        {/* HEADER */}
        <div className="bg-[#e8f0df] px-2 py-1 border-b border-[#b5b5b5] font-bold text-[18px]">
          BASIC
        </div>

        {/* TABLE */}
        <div
          ref={scrollRef}
          className="overflow-auto max-h-[calc(100vh-300px)]"
        >
          <table ref={tableRef} className="w-full border-collapse text-sm min-w-[1000px]">
            {/* HEADER */}
            <thead className="sticky top-0 z-20 bg-[#d9d9d9]">
              <tr>
                <th className="border border-[#b5b5b5] px-2 py-1 text-sm min-w-[50px] text-center">Sl no</th>
                <th className="border border-[#b5b5b5] px-2 py-1 text-sm min-w-[100px] text-left">Item Code</th>
                <th className="border border-[#b5b5b5] px-2 py-1 text-sm min-w-[160px] text-left">Item Name</th>
                <th className="border border-[#b5b5b5] px-2 py-1 text-sm min-w-[100px] text-left">Note</th>
                <th className="border border-[#b5b5b5] px-2 py-1 text-sm min-w-[70px] text-center">Unit</th>
                <th className="border border-[#b5b5b5] px-2 py-1 text-sm min-w-[90px] text-center">Qty</th>
                {/* <th className="border border-[#b5b5b5] px-2 py-1 text-sm min-w-[140px] text-center">Ammenmend Qty</th> */}
                <th className="border border-[#b5b5b5] px-2 py-1 text-sm min-w-[130px] text-left">Use To</th>
                {isEditing && (
                  <th className="border border-[#b5b5b5] px-2 py-1 text-sm min-w-[50px] text-center">Action</th>
                )}
                {showTrack && (
                  <th
                    data-col-resize-last="true"
                    data-col-min="108"
                    className="border border-[#b5b5b5] px-2 py-1 text-sm w-[112px] min-w-[112px] text-center"
                  >
                    Track
                  </th>
                )}
              </tr>
            </thead>

            {/* BODY */}
            <tbody>
              {fields.map((field, index) => {
                const selectedItemDisplayCode = watch(`items.${index}.itemDisplayCode`);
                const noteValue = watch(`items.${index}.note`);
                const locationValue = watch(`items.${index}.location`);
                const isAsset = watch(`items.${index}.isAsset`);

                return (
                  <tr key={field.id}>
                    {/* SL */}
                    <td className="border border-[#b5b5b5] px-2 py-[2px] text-center bg-[#f7f7f7]">
                      {index + 1}
                    </td>

                    {/* ITEM CODE */}
                    <td className="border border-[#b5b5b5] px-2 py-[2px] overflow-hidden">
                      <div className="flex items-center gap-1">
                        <Input
                          {...register(`items.${index}.itemCode`)}
                          disabled
                          className={getInputClass(false, true)}
                        />
                        {isAsset && (
                          <span className="shrink-0 px-1 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-300 rounded">
                            FA
                          </span>
                        )}
                      </div>
                    </td>

                    {/* ITEM NAME */}
                    <td className="border border-[#b5b5b5] p-0">
                      <SearchableSelect
                        options={itemsOptions}
                        value={selectedItemDisplayCode}
                        disabled={!isEditing || isSubmitting}
                        onChange={(value, item) => handleItemSelect(index, value, item)}
                        placeholder="Select Item"
                        labelKey="itemName"
                        valueKey="itemDisplayCode"
                        searchKeys={["itemName", "itemDisplayCode"]}
                      />
                    </td>

                    {/* NOTE */}
                    <td className="border border-[#b5b5b5] p-0 align-top overflow-hidden">
                      <div className="min-w-[80px] overflow-hidden">
                        <ExpandableTextField
                          value={noteValue || ""}
                          onChange={(v) => setValue(`items.${index}.note`, v, { shouldDirty: true })}
                          disabled={!isEditing || isSubmitting}
                          title="Note"
                          placeholder="Enter detailed note..."
                          subHeader="Add detailed note information below."
                          minHeight="min-h-[36px]"
                          modalHeight="min-h-[220px]"
                        />
                      </div>
                    </td>

                    {/* UNIT */}
                    <td className="border border-[#b5b5b5] px-2 py-[2px] text-center">
                      <Input
                        {...register(`items.${index}.unit`)}
                        disabled
                        className={getInputClass(false, true)}
                      />
                    </td>

                    {/* QTY */}
                    <td className="border border-[#b5b5b5] px-2 py-[2px]">
                      <div className="flex items-center gap-1">
                      <QtyInput
                        {...register(`items.${index}.qty`)}
                        value={watch(`items.${index}.qty`)}
                        disabled={!isEditing || isSubmitting}
                        className={getInputClass(errors?.items?.[index]?.qty, !isEditing || isSubmitting)}
                      />
                      <HistorySuggestButton
                        context="item_indent"
                        params={{ itemCode: watch(`items.${index}.itemCode`), projectCode, excludeId: indentId }}
                        current={watch(`items.${index}.qty`)}
                        currentLabel="Qty on this indent"
                        title="Earlier indents, purchase rates and stock (Ctrl+Q)"
                      />
                      </div>
                    </td>

                    {/* AMMENDMENT */}
                    {/* <td className="border border-[#b5b5b5] px-2 py-[2px] text-center">
                      <Input
                        value={watch(`items.${index}.ammenmendQty`) || ""}
                        disabled
                        className={getInputClass(false, true)}
                      />
                    </td> */}

                    {/* USE TO (LOCATION) */}
                    <td className="border border-[#b5b5b5] p-0">
                      <SearchableSelect
                        options={useLocations}
                        value={locationValue}
                        disabled={!isEditing || isSubmitting}
                        onChange={(value) =>
                          setValue(`items.${index}.location`, value, { shouldDirty: true })
                        }
                        placeholder="Select location"
                        labelKey="locationName"
                        valueKey="locationName"
                        searchKeys={["locationName"]}
                      />
                    </td>

                    {/* TRACK ITEM */}
                    {showTrack && (
                      <td className="border border-[#b5b5b5] px-1.5 py-[2px] text-center whitespace-nowrap overflow-hidden">
                        {watch(`items.${index}.indentItemId`) ? (
                          <button
                            type="button"
                            onClick={() =>
                              setTraceRow({
                                indentItemId: watch(`items.${index}.indentItemId`),
                                itemName: watch(`items.${index}.itemName`),
                                itemCode: watch(`items.${index}.itemCode`),
                                unit: watch(`items.${index}.unit`),
                              })
                            }
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-sm border border-[#6d9dc5] bg-[#e8f2ff] px-2 py-[2px] text-xs font-medium text-[#144664] hover:brightness-95 cursor-pointer"
                            title="Track this item through orders, receipts, issues, billing and payments"
                          >
                            <Route className="w-3.5 h-3.5" />
                            Track Item
                          </button>
                        ) : (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </td>
                    )}

                    {/* DELETE */}
                    {isEditing && (
                      <td className="border border-[#b5b5b5] px-2 py-[2px] text-center">
                        <button
                          type="button"
                          disabled={fields.length === 1}
                          onClick={() => remove(index)}
                          className="inline-flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}

              {/* TOTAL ROW */}
              <tr className="bg-[#d9d9d9] font-semibold">
                <td colSpan={4} className="border border-[#b5b5b5] px-2 py-1 text-sm text-center">TOTAL</td>
                <td className="border border-[#b5b5b5]" />
                <td className="border border-[#b5b5b5] px-2 py-1 text-sm text-center">
                  {formatQtyDisplay(totalQty)}
                </td>
                {/* <td className="border border-[#b5b5b5] px-2 py-1 text-sm text-center">
                  {formatQtyDisplay(totalAmmenmendQty)}
                </td> */}
                <td className="border border-[#b5b5b5]" />
                {isEditing && <td className="border border-[#b5b5b5]" />}
                {showTrack && <td className="border border-[#b5b5b5]" />}
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <ItemTraceModal
        open={!!traceRow}
        onClose={() => setTraceRow(null)}
        indentItemId={traceRow?.indentItemId}
        fallbackItem={traceRow}
      />

      {/* ADD ROW */}
      {isEditing && (
        <div className="mt-5 flex justify-end">
          <button data-shortcut="add-row" title="Shortcut: Alt+I"
            type="button"
            onClick={() => {
              append(defaultItemRow);
              setTimeout(() => {
                if (scrollRef.current) {
                  scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
                }
              }, 50);
            }}
            className="
              px-4
              py-1
              bg-[#9fc5e8]
              border
              border-[#6d9dc5]
              rounded-sm
              text-sm
              font-medium
              hover:brightness-95
              cursor-pointer
            "
          >
            Add Row
          </button>
        </div>
      )}

    </div>
  );
}
