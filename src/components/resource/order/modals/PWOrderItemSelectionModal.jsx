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
import ExpandableTextField from "@/components/common/ExpandableTextField";
import { useColumnResize } from "@/hooks/useColumnResize";

export default function PWOrderItemSelectionModal({ open, onClose, form }) {
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [items, setItems] = useState([]);
  const [tempRows, setTempRows] = useState([]);
  const { tableRef } = useColumnResize();

  const projectInfo = getLocalStorage("projectInfo");
  const projectCode = projectInfo?.projectCode;

  // PW uses subCategoryCodes (array), comma-joined for API query
  const subCategoryCodes = form.watch("subCategoryCodes") || [];
  const existingItems = form.watch("items") || [];

  // LOAD ITEMS
  useEffect(() => {
    if (!open) return;

    if (!subCategoryCodes.length) {
      toast.error("Please select at least one sub category first");
      onClose?.();
      return;
    }

    const fetchItems = async () => {
      try {
        setLoading(true);

        const subCodesParam = subCategoryCodes.join(",");

        const res = await apiRequest({
          url: `${API_ENDPOINTS.RESOURCE.PROCUREMENT.ORDER.PROJECT_WORK.GET_ITEM_LIST}?projectCode=${projectCode}&subCodes=${subCodesParam}`,
          method: "GET",
        });

        const apiItems = res.data || [];

        // Merge with already-selected items to preserve selections on reopen
        const merged = apiItems.map((item) => {
          const existing = existingItems.find(
            (ex) => String(ex.itemCode) === String(item.itemCode)
          );

          // balanceQty = maxQty - orderedQty (null maxQty means unlimited)
          const balanceQty =
            item.maxQty !== null && item.maxQty !== undefined
              ? Number(item.maxQty) - Number(item.orderedQty || 0)
              : null;

          return {
            ...item,
            balanceQty,
            selected: !!existing,
            orderQty: existing?.qty ?? item.orderQty ?? "",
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // SEARCH FILTER
  const filteredItems = useMemo(() => {
    if (!search) return tempRows;
    return tempRows.filter((item) =>
      Object.values(item).some((v) =>
        String(v).toLowerCase().includes(search.toLowerCase())
      )
    );
  }, [search, tempRows]);

  // SELECT ALL
  const allSelected =
    filteredItems.length > 0 && filteredItems.every((i) => i.selected);

  const handleSelectAll = (checked) => {
    setTempRows((prev) => prev.map((i) => ({ ...i, selected: checked })));
  };

  // SINGLE SELECT
  const handleSelect = (itemCode, checked) => {
    setTempRows((prev) =>
      prev.map((i) =>
        String(i.itemCode) === String(itemCode)
          ? { ...i, selected: checked }
          : i
      )
    );
  };

  // ORDER QTY CHANGE
  const handleQtyChange = (itemCode, value) => {
    setTempRows((prev) =>
      prev.map((i) =>
        String(i.itemCode) === String(itemCode)
          ? { ...i, orderQty: value }
          : i
      )
    );
  };

  // SUBMIT — validate then push to form items
  const handleSubmit = () => {
    const selectedRows = tempRows.filter((i) => i.selected);

    for (const item of selectedRows) {
      const qty = Number(item.orderQty);

      if (!qty || qty <= 0) {
        toast.error(`${item.itemName}: Qty must be greater than 0`);
        return;
      }

      // Only validate max if balanceQty is defined (not null = unlimited)
      if (item.balanceQty !== null && qty > item.balanceQty) {
        toast.error(
          `${item.itemName}: Qty exceeds balance qty (${item.balanceQty})`
        );
        return;
      }
    }

    // Build items — rate/gstPercent/note/location filled in the table
    const formatted = selectedRows.map((item) => {
      const existing = existingItems.find(
        (ex) => String(ex.itemCode) === String(item.itemCode)
      );
      return {
        itemCode: item.itemCode,
        itemName: item.itemName,
        itemUnit: item.itemUnit || "",
        qty: Number(item.orderQty),
        rate: existing?.rate ?? "",
        gstPercent: existing?.gstPercent ?? "",
        amount: Number(
          (Number(item.orderQty) * Number(existing?.rate || 0)).toFixed(3)
        ),
        gstAmount: Number(
          (
            (Number(item.orderQty) *
              Number(existing?.rate || 0) *
              Number(existing?.gstPercent || 0)) /
            100
          ).toFixed(3)
        ),
        note: existing?.note || "",
        location: existing?.location || "",
      };
    });

    // Keep items not in current modal list (different subCode items), replace matched ones
    const untouched = existingItems.filter(
      (ex) => !tempRows.some((r) => String(r.itemCode) === String(ex.itemCode))
    );

    form.setValue("items", [...untouched, ...formatted], {
      shouldValidate: true,
      shouldDirty: true,
    });

    onClose?.();
  };

  // QTY error helper
  const getQtyError = (item) => {
    const qty = Number(item.orderQty);
    if (!item.selected) return false;
    if (!qty || qty <= 0) return true;
    if (item.balanceQty !== null && qty > item.balanceQty) return true;
    return false;
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(val) => { if (!val) onClose?.(); }}
    >
      <DialogContent
        className="
          min-w-[95vw] max-w-[95vw]
          lg:min-w-[min(1360px,96vw)] lg:max-w-[min(1360px,96vw)]
          p-0 gap-0
        "
      >
        {/* HEADER */}
        <DialogHeader className="px-6 py-4 border-b bg-slate-50">
          <DialogTitle className="text-lg font-semibold">
            Select Project Work Items
          </DialogTitle>
        </DialogHeader>

        {/* SEARCH */}
        <div className="p-4 border-b">
          <div className="relative w-full max-w-[350px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Items"
              className="pl-9"
            />
          </div>
        </div>

        {/* TABLE */}
        <div className="overflow-auto max-h-[65vh]">
          <table ref={tableRef} className="erp-skin w-full border-collapse">
            <thead className="sticky top-0 z-10 bg-gray-100">
              <tr>
                <th className="border p-2 min-w-[60px]">
                  <div className="flex justify-center">
                    <Checkbox
                      checked={allSelected}
                      onCheckedChange={handleSelectAll}
                    />
                  </div>
                </th>
                <th className="border p-2 min-w-[120px] text-sm">Item Code</th>
                <th className="border p-2 min-w-[220px] text-sm">Item Name</th>
                <th className="border p-2 min-w-[80px] text-sm">Unit</th>
                <th className="border p-2 min-w-[110px] text-sm">Sub Category</th>
                <th className="border p-2 min-w-[110px] text-sm">Ordered Qty</th>
                <th className="border p-2 min-w-[110px] text-sm">Max Qty</th>
                <th className="border p-2 min-w-[110px] text-sm">Balance Qty</th>
                {/* Only orderQty is editable in modal */}
                <th className="border p-2 min-w-[140px] text-sm">Order Qty</th>
              </tr>
            </thead>

            <tbody>
              {loading && (
                <tr>
                  <td colSpan={9} className="h-[200px] text-center">
                    <div className="flex items-center justify-center">
                      <EdoxMark size={32} />
                    </div>
                  </td>
                </tr>
              )}

              {!loading && !filteredItems.length && (
                <tr>
                  <td colSpan={9} className="h-[140px] text-center text-gray-500">
                    No Items Found
                  </td>
                </tr>
              )}

              {!loading &&
                filteredItems.map((item) => {
                  const qtyError = getQtyError(item);

                  return (
                    <tr key={item.itemCode}>
                      {/* SELECT */}
                      <td className="border p-2">
                        <div className="flex justify-center">
                          <Checkbox
                            checked={item.selected}
                            onCheckedChange={(checked) =>
                              handleSelect(item.itemCode, checked)
                            }
                          />
                        </div>
                      </td>

                      {/* ITEM CODE */}
                      <td className="border p-2 text-sm">{item.itemCode}</td>

                      {/* ITEM NAME */}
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
                      <td className="border p-2 text-sm">{item.itemUnit || "-"}</td>

                      {/* SUB CODE NAME */}
                      <td className="border p-2 text-sm">{item.subCodeName || item.subCode || "-"}</td>

                      {/* ORDERED QTY */}
                      <td className="border p-2 text-sm text-center">
                        {item.orderedQty ?? "-"}
                      </td>

                      {/* MAX QTY */}
                      <td className="border p-2 text-sm text-center">
                        {item.maxQty ?? "Unlimited"}
                      </td>

                      {/* BALANCE QTY */}
                      <td className="border p-2 text-sm text-center">
                        {item.balanceQty !== null ? item.balanceQty : "Unlimited"}
                      </td>

                      {/* ORDER QTY — only editable field in modal */}
                      <td className="border p-2">
                        <QtyInput
                          value={item.orderQty}
                          disabled={!item.selected}
                          onChange={(e) =>
                            handleQtyChange(item.itemCode, e.target.value)
                          }
                          className={getInputClass(qtyError, !item.selected)}
                        />
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>

        {/* FOOTER */}
        <div className="flex justify-end gap-3 border-t px-6 py-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="button" data-shortcut="primary" title="Ctrl+Enter" onClick={handleSubmit}>
            <Check className="w-4 h-4 mr-1" />
            Add Selected Items
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
