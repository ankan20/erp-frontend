"use client";

import { useEffect, useMemo, useState } from "react";

import { Check, Search } from "lucide-react";
import { EdoxMark } from "@/components/common/EdoxLoader";

import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { Button } from "@/components/ui/button";

import { Checkbox } from "@/components/ui/checkbox";

import { Input } from "@/components/ui/input";
import QtyInput from "@/components/common/QtyInput";

import { apiRequest } from "@/lib/apiClient";

import { API_ENDPOINTS } from "@/config/api.config";

import { getLocalStorage } from "@/lib/localStorage";

import { getInputClass } from "@/lib/formStyles";

import { formatQtyDisplay } from "@/helper/numberFormatter";

import ExpandableTextField from "@/components/common/ExpandableTextField";
import { useColumnResize } from "@/hooks/useColumnResize";

export default function OrderItemSelectionModal({
  open,

  onClose,

  form,
}) {
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");

  const [items, setItems] = useState([]);

  const [tempRows, setTempRows] = useState([]);

  const projectInfo = getLocalStorage("projectInfo");

  const projectCode = projectInfo?.projectCode;

  const costHead = form.watch("costHead");
  const subCategoryCode = form.watch("subCategoryCode") || "MAT_001";
  const existingItems = form.watch("items") || [];

  // LOAD ITEMS

  useEffect(() => {
    if (!open) {
      return;
    }

    if (!costHead) return;

    const fetchItems = async () => {
      try {
        setLoading(true);

        const assetOnly = costHead === "Fixed_Asset";

        const res = await apiRequest({
          url: `${API_ENDPOINTS.RESOURCE.PROCUREMENT.ORDER.GET_INDENT_LIST}?projectCode=${projectCode}&subCategoryCode=${subCategoryCode}&assetOnly=${assetOnly}`,
          method: "GET",
        });

        const apiItems = res.data || [];

        // MERGE PREVIOUS SELECTED ITEMS

        const merged = apiItems.map((item) => {
          const existing = existingItems.find(
            (ex) => String(ex.indentItemId) === String(item.indentItemId),
          );

          const myCurrentQty = existing ? Number(existing.qty || 0) : 0;
          const effectiveBalance = parseFloat(
            (Number(item.balanceQty) + myCurrentQty).toFixed(3),
          );
          const roundedApiQty = parseFloat(
            Number(item.orderQty ?? item.balanceQty ?? 0).toFixed(3),
          );

          return {
            ...item,

            selected: !!existing,

            orderQty: existing ? existing.qty : roundedApiQty,

            effectiveBalance,

            note: existing?.note || item.note || "",

            location: existing?.location || item.location || "",

            rate: existing?.rate || "",

            gstPercent: existing?.gstPercent || "",
          };
        });

        setItems(merged);

        setTempRows(merged);
      } catch (err) {
        toast.error(err?.message || "Failed to load items");
      } finally {
        setLoading(false);
      }
    };

    fetchItems();
  }, [open, costHead, projectCode, existingItems, onClose]);

  // SEARCH FILTER

  const { tableRef } = useColumnResize();

  const filteredItems = useMemo(() => {
    if (!search) {
      return tempRows;
    }

    return tempRows.filter((item) =>
      Object.values(item).some((value) =>
        String(value)
          .toLowerCase()

          .includes(search.toLowerCase()),
      ),
    );
  }, [search, tempRows]);

  // SELECT ALL

  const allSelected =
    filteredItems.length > 0 && filteredItems.every((item) => item.selected);

  const handleSelectAll = (checked) => {
    setTempRows((prev) =>
      prev.map((item) => ({
        ...item,

        selected: checked,
      })),
    );
  };

  // SINGLE SELECT

  const handleSelect = (id, checked) => {
    setTempRows((prev) =>
      prev.map((item) =>
        String(item.indentItemId) === String(id)
          ? {
              ...item,

              selected: checked,
            }
          : item,
      ),
    );
  };

  // QTY CHANGE

  const handleQtyChange = (id, value) => {
    setTempRows((prev) =>
      prev.map((item) => {
        if (String(item.indentItemId) !== String(id)) {
          return item;
        }

        return {
          ...item,

          orderQty: value,
        };
      }),
    );
  };

  // SUBMIT

  const handleSubmit = () => {
    const selectedRows = tempRows.filter((item) => item.selected);

    // VALIDATIONS

    for (const item of selectedRows) {
      const qty = Number(item.orderQty);

      const balance = Number(item.effectiveBalance ?? item.balanceQty);

      if (qty < 0.001) {
        toast.error(`${item.itemName} qty must be greater than 0`);

        return;
      }

      if (qty > balance) {
        toast.error(`${item.itemName} qty exceeds balance qty`);

        return;
      }
    }

    // BUILD FINAL ITEMS
    //change
    
    const formatted = selectedRows.map((item) => ({
      indentItemId: item.indentItemId,

      indentNo: item.indentNo,

      itemCode: item.itemCode,

      itemName: item.itemName,

      itemUnit: item.itemUnit || "",

      isAsset: item.isAsset ?? false,

      qty: item.orderQty,

      rate: item.rate || "",

      gstPercent: item.gstPercent || "",

      amount: Number(
        (Number(item.orderQty || 0) * Number(item.rate || 0)).toFixed(3),
      ),

      gstAmount: Number(
        (
          (Number(item.orderQty || 0) *
            Number(item.rate || 0) *
            Number(item.gstPercent || 0)) /
          100
        ).toFixed(3),
      ),

      location: item.location || "",

      note: item.note || "",
    }));

    const existingSavedItems = existingItems.filter(
      (existing) =>
        !formatted.some(
          (newItem) =>
            String(newItem.indentItemId) === String(existing.indentItemId),
        ),
    );

    form.setValue(
      "items",

      [...existingSavedItems, ...formatted],

      {
        shouldValidate: true,
        shouldDirty: true,
      },
    );

    // form.setValue("items", formatted);

    onClose?.();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) {
          onClose?.();
        }
      }}
    >
      <DialogContent
        className="
          min-w-[95vw]
          max-w-[95vw]

          lg:min-w-[1400px]
          lg:max-w-[1400px]

          p-0
          gap-0
        "
      >
        {/* HEADER */}

        <DialogHeader
          className="
            px-6
            py-4

            border-b

            bg-slate-50
          "
        >
          <DialogTitle
            className="
              text-lg
              font-semibold
            "
          >
            Select Order Items
          </DialogTitle>
        </DialogHeader>

        {/* SEARCH */}

        <div
          className="
            p-4
            border-b
            flex
            flex-wrap
            items-center
            gap-x-4
            gap-y-2
          "
        >
          <div
            className="
              relative
              w-full
              max-w-[350px]
            "
          >
            <Search
              className="
                absolute
                left-3
                top-1/2
                -translate-y-1/2

                w-4
                h-4

                text-gray-400
              "
            />

            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Items"
              className="
                pl-9
              "
            />
          </div>

          {/* Fixed Asset indent lines are listed only under Cost Head "Fixed Asset" */}
          {costHead === "Fixed_Asset" ? (
            <p className="text-sm text-amber-800 bg-amber-50 border border-amber-300 rounded px-3 py-1.5">
              Showing <b>Fixed Asset</b> indent lines only. For material / item indent lines, set Cost Head to{" "}
              <b>Project Work</b>.
            </p>
          ) : tempRows.some((r) => r.isAsset) ? null : (
            // Backend toggle PO_SHOW_ASSET_INDENT_ITEMS decides whether asset lines come back here;
            // keep the hint only when none came back.
            <p className="text-sm text-amber-800 bg-amber-50 border border-amber-300 rounded px-3 py-1.5">
              Fixed Asset indent lines are not listed here. To order them, set Cost Head to{" "}
              <b>Fixed Asset</b>.
            </p>
          )}
        </div>

        {/* TABLE */}

        <div
          className="
            overflow-auto

            max-h-[65vh]
          "
        >
          <table
          ref={tableRef}
            className="erp-skin 
              w-full
              border-collapse
            "
          >
            <thead
              className="
                sticky
                top-0
                z-10

                bg-gray-100
              "
            >
              <tr>
                {/* SELECT */}

                <th className="border p-2 min-w-[70px]">
                  <div
                    className="
                      flex
                      justify-center
                    "
                  >
                    <Checkbox
                      checked={allSelected}
                      onCheckedChange={handleSelectAll}
                    />
                  </div>
                </th>

                <th className="border p-2 min-w-[130px] text-sm">Indent No</th>

                <th className="border p-2 min-w-[130px] text-sm">Item Code</th>

                <th className="border p-2 min-w-[220px] text-sm">Item Name</th>

                <th className="border p-2 min-w-[100px] text-sm">Unit</th>

                <th className="border p-2 min-w-[120px] text-sm">Indent Qty</th>

                <th className="border p-2 min-w-[120px] text-sm">Used Qty</th>

                <th className="border p-2 min-w-[120px] text-sm">
                  Balance Qty
                </th>

                <th className="border p-2 min-w-[140px] text-sm">Order Qty</th>

                <th className="border p-2 min-w-[200px] text-sm">Note</th>

                <th className="border p-2 min-w-[200px] text-sm">Location</th>
              </tr>
            </thead>

            <tbody>
              {loading && (
                <tr>
                  <td
                    colSpan={11}
                    className="
                      h-[200px]
                      text-center
                    "
                  >
                    <div
                      className="
                        flex
                        items-center
                        justify-center
                      "
                    >
                      <EdoxMark size={32} />
                    </div>
                  </td>
                </tr>
              )}

              {!loading && !filteredItems.length && (
                <tr>
                  <td
                    colSpan={9}
                    className="
                      h-[140px]
                      text-center
                      text-gray-500
                    "
                  >
                    No Items Found
                  </td>
                </tr>
              )}

              {!loading &&
                filteredItems.map((item) => {
                  const qtyError =
                    Number(item.orderQty) < 0.001 ||
                    Number(item.orderQty) > Number(item.effectiveBalance ?? item.balanceQty);

                  return (
                    <tr key={item.indentItemId}>
                      {/* SELECT */}

                      <td className="border p-2">
                        <div
                          className="
                              flex
                              justify-center
                            "
                        >
                          <Checkbox
                            checked={item.selected}
                            onCheckedChange={(checked) =>
                              handleSelect(
                                item.indentItemId,

                                checked,
                              )
                            }
                          />
                        </div>
                      </td>

                      {/* INDENT */}

                      <td className="border p-2 text-sm">{item.indentNo}</td>

                      {/* CODE */}

                      <td className="border p-2 text-sm">
                        <div className="flex items-center gap-1">
                          <span>{item.itemCode}</span>
                          {item.isAsset && (
                            <span className="shrink-0 px-1 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-300 rounded">FA</span>
                          )}
                        </div>
                      </td>

                      {/* NAME */}

                      <td className="border p-2">
                        <ExpandableTextField
                          value={item.itemName}
                          disabled
                          title="Item Name"
                          placeholder="Item Name"
                          minHeight="min-h-[38px]"
                          modalHeight="min-h-[180px]"
                        />
                      </td>

                      {/* UNIT */}

                      <td className="border p-2 text-sm">
                        {item.itemUnit || "-"}
                      </td>

                      {/* INDENT QTY */}

                      <td className="border p-2 text-sm">{formatQtyDisplay(item.indentQty)}</td>

                      {/* USED */}

                      <td className="border p-2 text-sm">{formatQtyDisplay(item.usedQty)}</td>

                      {/* BAL */}

                      <td className="border p-2 text-sm">{formatQtyDisplay(item.balanceQty)}</td>

                      {/* ORDER QTY */}

                      <td className="border p-2">
                        <QtyInput
                          value={item.orderQty}
                          disabled={!item.selected}
                          onChange={(e) =>
                            handleQtyChange(item.indentItemId, e.target.value)
                          }
                          className={getInputClass(qtyError, !item.selected)}
                        />
                      </td>

                      {/* NOTE */}

                      <td className="border p-2">
                        <ExpandableTextField
                          value={item.note}
                          disabled
                          title="Note"
                          placeholder="Note"
                          minHeight="min-h-[38px]"
                          modalHeight="min-h-[180px]"
                        />
                      </td>

                      {/* LOCATION */}

                      <td className="border p-2">
                        <ExpandableTextField
                          value={item.location}
                          disabled
                          title="Location"
                          placeholder="Location"
                          minHeight="min-h-[38px]"
                          modalHeight="min-h-[180px]"
                        />
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>

        {/* FOOTER */}

        <div
          className="
            flex
            justify-end
            gap-3

            border-t

            px-6
            py-4
          "
        >
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>

          <Button type="button" data-shortcut="primary" title="Ctrl+Enter" onClick={handleSubmit}>
            <Check
              className="
                w-4
                h-4
                mr-1
              "
            />
            Add Selected Items
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
