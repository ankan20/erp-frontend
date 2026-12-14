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
import ErpTableShell, {
  ERP_TABLE, ERP_THEAD, ERP_HEAD_ROW, ERP_TH, ERP_TH_C, ERP_TH_R,
  ERP_TD, ERP_TD_PAD, ERP_TD_SL, ERP_TD_RO, ERP_FOOT_ROW, ERP_TD_FOOT, erpRowClass,
} from "@/components/common/erp-form/ErpTableShell";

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
      <ErpTableShell ref={scrollRef} title="Items" extra={isEditing ? "Enter: next cell · Alt+I: add line · Alt+R: remove line" : null}>
          <table ref={tableRef} className={`${ERP_TABLE} min-w-[1000px]`}>
            {/* HEADER */}
            <thead className={ERP_THEAD}>
              <tr className={ERP_HEAD_ROW}>
                <th className={`${ERP_TH_C} w-[52px] min-w-[52px]`}>Sl No</th>
                <th className={`${ERP_TH} min-w-[110px]`}>Item Code</th>
                <th className={`${ERP_TH} min-w-[300px]`}>
                  Item Name{isEditing && <span className="text-red-300 ml-0.5">*</span>}
                  <span className="font-normal text-white/80"> &amp; Note</span>
                </th>
                <th className={`${ERP_TH_C} min-w-[70px]`}>Unit</th>
                <th className={`${ERP_TH_R} min-w-[110px]`}>
                  Qty{isEditing && <span className="text-red-300 ml-0.5">*</span>}
                </th>
                {/* <th className="border border-[#b5b5b5] px-2 py-1 text-sm min-w-[140px] text-center">Ammenmend Qty</th> */}
                <th className={`${ERP_TH} min-w-[150px]`}>
                  Use To{isEditing && <span className="text-red-300 ml-0.5">*</span>}
                </th>
                {isEditing && (
                  <th className={`${ERP_TH_C} w-[46px] min-w-[46px]`}>Del</th>
                )}
                {showTrack && (
                  <th
                    data-col-resize-last="true"
                    data-col-min="108"
                    className={`${ERP_TH_C} w-[112px] min-w-[112px]`}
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
                  <tr key={field.id} className={erpRowClass(index)}>
                    {/* SL */}
                    <td className={ERP_TD_SL} title="Click to select the line (Shift+click for more)">
                      {index + 1}
                    </td>

                    {/* ITEM CODE */}
                    <td className={`${ERP_TD_RO} overflow-hidden`}>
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

                    {/* ITEM NAME + NOTE — one column (item on top, note under it, like Sale Order) */}
                    <td className={`${ERP_TD} align-top`}>
                      <SearchableSelect
                        options={itemsOptions}
                        value={selectedItemDisplayCode}
                        disabled={!isEditing || isSubmitting}
                        onChange={(value, item) => handleItemSelect(index, value, item)}
                        placeholder="Select Item"
                        hasError={!!errors?.items?.[index]?.itemCode}
                        labelKey="itemName"
                        valueKey="itemDisplayCode"
                        searchKeys={["itemName", "itemDisplayCode"]}
                      />
                      <div className="border-t border-[#e0e0e0]" />
                      <div className="min-w-0 overflow-hidden">
                        <ExpandableTextField
                          value={noteValue || ""}
                          onChange={(v) => setValue(`items.${index}.note`, v, { shouldDirty: true })}
                          disabled={!isEditing || isSubmitting}
                          title="Note"
                          placeholder={!isEditing || isSubmitting ? "" : "Note (optional)…"}
                          subHeader="Add detailed note information below."
                          minHeight="min-h-[26px]"
                          modalHeight="min-h-[220px]"
                          className="!py-1 !text-[12px] text-gray-600"
                        />
                      </div>
                    </td>

                    {/* UNIT */}
                    <td className={`${ERP_TD_RO} text-center`}>
                      <Input
                        {...register(`items.${index}.unit`)}
                        disabled
                        className={getInputClass(false, true)}
                      />
                    </td>

                    {/* QTY */}
                    <td className={ERP_TD_PAD}>
                      <div className="flex items-center gap-1">
                      <QtyInput
                        {...register(`items.${index}.qty`)}
                        value={watch(`items.${index}.qty`)}
                        disabled={!isEditing || isSubmitting}
                        className={`${getInputClass(errors?.items?.[index]?.qty, !isEditing || isSubmitting)} text-right`}
                        aria-label={`Qty line ${index + 1}`}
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
                    <td className={ERP_TD}>
                      <SearchableSelect
                        options={useLocations}
                        value={locationValue}
                        disabled={!isEditing || isSubmitting}
                        onChange={(value) =>
                          setValue(`items.${index}.location`, value, { shouldDirty: true })
                        }
                        placeholder="Select location"
                        hasError={!!errors?.items?.[index]?.location}
                        labelKey="locationName"
                        valueKey="locationName"
                        searchKeys={["locationName"]}
                      />
                    </td>

                    {/* TRACK ITEM */}
                    {showTrack && (
                      <td className={`${ERP_TD_PAD} text-center whitespace-nowrap overflow-hidden`}>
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
                      <td className={`${ERP_TD_PAD} text-center`}>
                        <button
                          type="button"
                          data-shortcut="delete-row"
                          disabled={fields.length === 1}
                          onClick={() => remove(index)}
                          title="Remove this line (Alt+R)"
                          aria-label={`Remove line ${index + 1}`}
                          className="inline-flex items-center justify-center p-1 rounded hover:bg-red-50 disabled:opacity-30 disabled:cursor-not-allowed"
                        >
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}

              {/* TOTAL ROW */}
              <tr className={ERP_FOOT_ROW}>
                <td colSpan={3} className={`${ERP_TD_FOOT} text-center`}>TOTAL</td>
                <td className={ERP_TD_FOOT} />
                <td className={`${ERP_TD_FOOT} text-right`}>
                  {formatQtyDisplay(totalQty)}
                </td>
                {/* <td className="border border-[#b5b5b5] px-2 py-1 text-sm text-center">
                  {formatQtyDisplay(totalAmmenmendQty)}
                </td> */}
                <td className={ERP_TD_FOOT} />
                {isEditing && <td className={ERP_TD_FOOT} />}
                {showTrack && <td className={ERP_TD_FOOT} />}
              </tr>
            </tbody>
          </table>
      </ErpTableShell>

      <ItemTraceModal
        open={!!traceRow}
        onClose={() => setTraceRow(null)}
        indentItemId={traceRow?.indentItemId}
        fallbackItem={traceRow}
      />

      {/* ADD ROW */}
      {isEditing && (
        <div className="mt-3 flex justify-end">
          <button data-shortcut="add-row" title="Add a line (Alt+I, or Enter at the end of the last line)"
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
