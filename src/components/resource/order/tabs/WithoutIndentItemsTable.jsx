"use client";

import { useEffect, useRef, useState } from "react";
import HistorySuggestButton from "@/components/common/history-suggest/HistorySuggestButton";
// itemOptions fetched once in OrderForm and passed as prop to avoid re-fetching on tab switch
import { useFieldArray, Controller } from "react-hook-form";
import { Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import SearchableSelect from "@/components/common/SearchableSelect";
import ExpandableTextField from "@/components/common/ExpandableTextField";
import { getInputClass } from "@/lib/formStyles";
import AmountInput from "@/components/common/AmountInput";
import QtyInput from "@/components/common/QtyInput";
import { formatAmount, formatQtyDisplay } from "@/helper/numberFormatter";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { useColumnResize } from "@/hooks/useColumnResize";


const defaultRow = {
  itemCode: "",
  itemName: "",
  unit: "",
  qty: "",
  rate: "",
  amount: 0,
  gstPercent: "",
  gstAmount: 0,
  note: "",
  location: "",
  isAsset: false,
};

export default function WithoutIndentItemsTable({ form, disabled, itemOptions = [], projectCode, orderId }) {
  const { control, watch, setValue, formState: { errors } } = form;
  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const scrollRef = useRef(null);

  const [useLocations, setUseLocations] = useState([]);
  const { tableRef } = useColumnResize();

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

  const items = watch("items") || [];

  const handleItemSelect = (index, _value, item) => {
    setValue(`items.${index}.itemCode`, item?.itemCode  || "");
    setValue(`items.${index}.itemName`, item?.itemName  || "");
    setValue(`items.${index}.unit`,     item?.unit      || "");
    setValue(`items.${index}.qty`,      "");
    setValue(`items.${index}.rate`,     "");
    setValue(`items.${index}.amount`,   0);
    setValue(`items.${index}.gstPercent`, "");
    setValue(`items.${index}.gstAmount`,  0);
    setValue(`items.${index}.isAsset`, item?.isAsset ?? false);
  };

  const recalc = (index, qty, rate, gstPercent) => {
    const amount    = Number(qty || 0) * Number(rate || 0);
    const gstAmount = (amount * Number(gstPercent || 0)) / 100;
    setValue(`items.${index}.amount`,    Number(amount.toFixed(3)));
    setValue(`items.${index}.gstAmount`, Number(gstAmount.toFixed(3)));
  };

  const totalAmount    = items.reduce((s, i) => s + Number(i?.amount    || 0), 0);
  const totalGstAmount = items.reduce((s, i) => s + Number(i?.gstAmount || 0), 0);

  return (
    <div className="flex-1 min-w-0">
      <div className="border border-gray-300">
        <div className="w-full bg-[#DCE8D2] border-b border-gray-300 px-4 py-1">
          <h2 className="text-[15px] font-semibold text-black">Order Items List</h2>
        </div>

        {!fields.length && (
          <div className="h-[140px] flex items-center justify-center text-sm text-gray-500">
            No Items Added
          </div>
        )}

        {!!fields.length && (
          <div ref={scrollRef} className="overflow-auto max-h-[680px]">
            <table ref={tableRef} className="erp-skin w-full border-collapse min-w-[900px]">
              <thead className="sticky top-0 z-10 bg-[#D3D3D3]">
                <tr>
                  <th className="border px-2 py-1 text-sm w-[44px]">Sl no</th>
                  <th className="border px-2 py-1 text-sm min-w-[90px]">Item Code</th>
                  <th className="border px-2 py-1 text-sm min-w-[260px]">Item Name &amp; Note</th>
                  <th className="border px-2 py-1 text-sm min-w-[70px]">Unit</th>
                  <th className="border px-2 py-1 text-sm min-w-[90px]">Qty</th>
                  <th className="border px-2 py-1 text-sm min-w-[110px]">Rate</th>
                  <th className="border px-2 py-1 text-sm min-w-[120px]">Amount</th>
                  <th className="border px-2 py-1 text-sm min-w-[80px]">GST %</th>
                  <th className="border px-2 py-1 text-sm min-w-[120px]">GST Amount</th>
                  <th className="border px-2 py-1 text-sm min-w-[130px]">Use To</th>
                  {!disabled && <th className="border px-2 py-1 text-sm w-[60px]">Action</th>}
                </tr>
              </thead>
              <tbody>
                {fields.map((field, index) => {
                  const selectedCode = watch(`items.${index}.itemCode`);
                  const isAsset = watch(`items.${index}.isAsset`);
                  return (
                    <tr key={field.id}>
                      <td className="border px-2 py-[2px] text-center text-sm">{index + 1}</td>

                      {/* ITEM CODE */}
                      <td className="border px-2 py-[2px] text-sm bg-[#edf8ed]">
                        <div className="flex items-center gap-1">
                          <span>{items[index]?.itemCode || ""}</span>
                          {isAsset && (
                            <span className="shrink-0 px-1 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-300 rounded">FA</span>
                          )}
                        </div>
                      </td>

                      {/* ITEM NAME — searchable select */}
                      <td className="border p-0">
                        <SearchableSelect
                          options={itemOptions}
                          value={selectedCode}
                          disabled={disabled}
                          onChange={(value, item) => handleItemSelect(index, value, item)}
                          placeholder="Select Item"
                          labelKey="itemName"
                          valueKey="itemCode"
                          searchKeys={["itemName", "itemCode"]}
                          className="rounded-none"
                        />
                        {/* NOTE — under the item name, same cell (like Indent) */}
                        <div className="border-t border-[#e0e0e0] overflow-hidden"><div className="overflow-hidden">
                          <Controller
                            control={control}
                            name={`items.${index}.note`}
                            render={({ field: f }) => (
                              <ExpandableTextField
                                value={f.value}
                                onChange={f.onChange}
                                disabled={disabled}
                                title="Note"
                                placeholder="Note"
                                minHeight="min-h-0"
                                className="!h-[22px] !min-h-0 !py-0 !text-[12px] text-gray-600"
                                modalHeight="min-h-[180px]"
                              />
                            )}
                          />
                        </div></div>
                      </td>

                      {/* UNIT */}
                      <td className="border px-2 py-[2px] align-top overflow-hidden">
                        <ExpandableTextField
                          value={items[index]?.unit || ""}
                          onChange={() => {}}
                          disabled
                          title="Unit"
                          placeholder=""
                          minHeight="min-h-[34px]"
                          modalHeight="min-h-[120px]"
                        />
                      </td>

                      {/* QTY */}
                      {disabled ? (
                        <td className="border px-2 py-[2px] text-sm bg-[#edf8ed] text-center whitespace-nowrap">
                          {formatQtyDisplay(items[index]?.qty) || ""}
                        </td>
                      ) : (
                        <td className="border px-2 py-[2px]">
                          <Controller
                            control={control}
                            name={`items.${index}.qty`}
                            render={({ field: f }) => (
                              <QtyInput
                                {...f}
                                onChange={(e) => {
                                  f.onChange(e.target.value);
                                  recalc(index, e.target.value, items[index]?.rate, items[index]?.gstPercent);
                                }}
                                className={getInputClass(errors?.items?.[index]?.qty, false)}
                              />
                            )}
                          />
                        </td>
                      )}

                      {/* RATE */}
                      {disabled ? (
                        <td className="border px-2 py-[2px] text-sm bg-[#edf8ed] text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            {formatAmount(items[index]?.rate) || ""}
                            <HistorySuggestButton
                            context="item_purchase"
                            params={{ itemCode: items[index]?.itemCode, projectCode, vendorId: watch("vendorId"), excludeId: orderId }}
                            current={items[index]?.rate}
                            currentLabel="This order's rate"
                          />
                          </div>
                        </td>
                      ) : (
                        <td className="border px-2 py-[2px]">
                          <div className="flex items-center gap-1">
                          <Controller
                            control={control}
                            name={`items.${index}.rate`}
                            render={({ field: f }) => (
                              <AmountInput
                                {...f}
                                onChange={(e) => {
                                  f.onChange(e.target.value);
                                  recalc(index, items[index]?.qty, e.target.value, items[index]?.gstPercent);
                                }}
                                className={getInputClass(errors?.items?.[index]?.rate, false)}
                              />
                            )}
                          />
                          <HistorySuggestButton
                            context="item_purchase"
                            params={{ itemCode: items[index]?.itemCode, projectCode, vendorId: watch("vendorId"), excludeId: orderId }}
                            current={items[index]?.rate}
                            currentLabel="This order's rate"
                          />
                          </div>
                        </td>
                      )}

                      {/* AMOUNT */}
                      <td className="border px-2 py-[2px] text-sm bg-[#edf8ed] text-right whitespace-nowrap">
                        {formatAmount(items[index]?.amount) || "0.00"}
                      </td>

                      {/* GST % */}
                      {disabled ? (
                        <td className="border px-2 py-[2px] text-sm bg-[#edf8ed] text-right whitespace-nowrap">
                          {formatAmount(items[index]?.gstPercent) || ""}
                        </td>
                      ) : (
                        <td className="border px-2 py-[2px]">
                          <Controller
                            control={control}
                            name={`items.${index}.gstPercent`}
                            render={({ field: f }) => (
                              <AmountInput
                                {...f}
                                onChange={(e) => {
                                  f.onChange(e.target.value);
                                  recalc(index, items[index]?.qty, items[index]?.rate, e.target.value);
                                }}
                                className={getInputClass(errors?.items?.[index]?.gstPercent, false)}
                              />
                            )}
                          />
                        </td>
                      )}

                      {/* GST AMOUNT */}
                      <td className="border px-2 py-[2px] text-sm bg-[#edf8ed] text-right whitespace-nowrap">
                        {formatAmount(items[index]?.gstAmount) || "0.00"}
                      </td>

                      


                      {/* USE TO (LOCATION) */}
                      <td className="border p-0">
                        <SearchableSelect
                          options={useLocations}
                          value={watch(`items.${index}.location`)}
                          disabled={disabled}
                          onChange={(value) =>
                            setValue(`items.${index}.location`, value, { shouldDirty: true })
                          }
                          placeholder="Select location"
                          labelKey="locationName"
                          valueKey="locationName"
                          searchKeys={["locationName"]}
                          className="rounded-none"
                        />
                      </td>

                      {!disabled && (
                        <td className="border px-2 py-[2px] text-center">
                          <button type="button" onClick={() => remove(index)} className="text-red-500 hover:text-red-700">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}

                {/* TOTAL ROW */}
                <tr className="bg-[#D3D3D3] font-semibold">
                  <td colSpan={6} className="border px-2 py-1 text-center text-sm">TOTAL</td>
                  <td className="border px-2 py-1 text-sm text-right">{formatAmount(totalAmount)}</td>
                  <td className="border px-2 py-1" />
                  <td className="border px-2 py-1 text-sm text-right">{formatAmount(totalGstAmount)}</td>
                  <td className="border px-2 py-1" colSpan={disabled ? 1 : 2} />
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ADD ROW */}
      {!disabled && (
        <div className="mt-3 flex justify-end">
          <button data-shortcut="add-row" title="Shortcut: Alt+I"
            type="button"
            onClick={() => {
              append({ ...defaultRow });
              setTimeout(() => {
                if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
              }, 50);
            }}
            className="px-4 py-1 bg-[#9fc5e8] border border-[#6d9dc5] rounded-sm text-sm font-medium hover:brightness-95 cursor-pointer"
          >
            + Add Item
          </button>
        </div>
      )}

    </div>
  );
}
