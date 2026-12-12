"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/lib/apiClient";
import API_BASE_URL from "@/config/api.config";
import { toast } from "sonner";
import { Pencil } from "lucide-react";
import SaveButton from "@/components/common/SaveButton";
import { useColumnResize } from "@/hooks/useColumnResize";
import { createdOnText } from "@/lib/createdOn";
import { BUDGET_SECTIONS, budgetSectionLabel } from "./budgetSections";


export default function GroupCategorySection({
  title,
  listApi,
  createApi,
  updateApi,
  nameKey,          // groupName / categoryName
  idKey,            // groupId / categoryId
  headOptions,
  refreshTrigger,
}) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  const [open, setOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  const [form, setForm] = useState({
    name: "",
    headUnder: "",
    plSection: "",
    budgetSection: "",
  });

  const [saving, setSaving] = useState(false);
  const [structuralWarning, setStructuralWarning] = useState(null);
  const { tableRef } = useColumnResize();

  // 🔥 FETCH LIST
  const fetchList = async () => {
    try {
      setLoading(true);
      const res = await apiRequest({ url: listApi, method: "GET" });
      setData(res.data || []);
    } catch (err) {
      toast.error(err?.message || "Failed to load");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchList(); }, []);

  // re-fetch when parent signals a new entry was saved
  useEffect(() => {
    if (refreshTrigger > 0) fetchList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshTrigger]);

  // 🔥 OPEN ADD
  const handleAdd = () => {
    setEditingItem(null);
    setForm({ name: "", headUnder: "", plSection: "", budgetSection: "" });
    setOpen(true);
  };

  // 🔥 OPEN EDIT
  const handleEdit = (item) => {
    setEditingItem(item);
    setForm({
      name: item[nameKey],
      headUnder: item.headUnder,
      plSection: item.plSection || "",
      budgetSection: item.budgetSection || "",
    });
    setOpen(true);
  };

  //  SAVE
  const handleSave = async () => {
    if (!form.name.trim() || !form.headUnder) {
    toast.warning("All fields are required");
    return;
  }
    let toastId;
    try {
      setSaving(true);
      toastId = toast.loading("Saving...");

      if (editingItem) {
        const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
        const rawRes = await fetch(
          `${API_BASE_URL}${updateApi}/${editingItem[idKey]}`,
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              ...(token && { Authorization: `Bearer ${token}` }),
            },
            body: JSON.stringify({
              [nameKey]: form.name,
              headUnder: form.headUnder,
              ...(title === "Group" && form.headUnder === "Profit & Loss" && { plSection: form.plSection || null, budgetSection: form.budgetSection || null }),
            }),
          }
        );
        const body = await rawRes.json().catch(() => ({}));
        if (rawRes.status === 409 && body?.data?.[0]?.requiresConfirmation) {
          toast.dismiss(toastId);
          setStructuralWarning({
            message: body.message || "This change affects posted transactions.",
            count: body.data[0].affectedPostings || 0,
            itemId: editingItem[idKey],
            payload: {
              [nameKey]: form.name,
              headUnder: form.headUnder,
              ...(title === "Group" && form.headUnder === "Profit & Loss" && { plSection: form.plSection || null, budgetSection: form.budgetSection || null }),
            },
          });
          setSaving(false);
          return;
        }
        if (!rawRes.ok) throw new Error(body?.message || "Update failed");
      } else {
        await apiRequest({
          url: createApi,
          method: "POST",
          data: {
            [nameKey]: form.name,
            headUnder: form.headUnder,
            ...(title === "Group" && form.headUnder === "Profit & Loss" && { plSection: form.plSection || null, budgetSection: form.budgetSection || null }),
          },
        });
      }

      toast.success("Success", { id: toastId });
      setOpen(false);
      fetchList();

    } catch (err) {
      toast.error(err?.message || "Failed", { id: toastId });
    } finally {
      setSaving(false);
    }
  };

  const confirmStructuralChange = async () => {
    if (!structuralWarning) return;
    const toastId = toast.loading("Saving...");
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
      const rawRes = await fetch(
        `${API_BASE_URL}${updateApi}/${structuralWarning.itemId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            ...(token && { Authorization: `Bearer ${token}` }),
          },
          body: JSON.stringify({ ...structuralWarning.payload, confirmStructuralChange: true }),
        }
      );
      const body = await rawRes.json().catch(() => ({}));
      if (!rawRes.ok) throw new Error(body?.message || "Update failed");
      toast.success("Updated successfully", { id: toastId });
      setOpen(false);
      fetchList();
    } catch (e) {
      toast.error(e.message || "Failed", { id: toastId });
    } finally {
      setStructuralWarning(null);
    }
  };

  const isFormValid =
    form.name.trim() !== "" &&
    form.headUnder !== "" &&
    !(title === "Group" && form.headUnder === "Profit & Loss" && !form.plSection);

  return (
    <div className="w-full">

      {/* TABLE */}
      <div className="border rounded overflow-hidden max-h-[320px] overflow-y-auto">
        <table ref={tableRef} className="w-full text-sm">
          <thead className="bg-[#e8f4fd] text-[#1c3a5e] sticky top-0 z-10">
            <tr>
              <th className="border-b border-[#c5dbed] px-3 py-2 text-left font-semibold">{title} Name</th>
              <th className="border-b border-[#c5dbed] px-3 py-2 text-left font-semibold">Head Under</th>
              {title === "Group" && (
                <th className="border-b border-[#c5dbed] px-3 py-2 text-left font-semibold">P&amp;L Section</th>
              )}
              {title === "Group" && (
                <th className="border-b border-[#c5dbed] px-3 py-2 text-left font-semibold">Budget Section</th>
              )}
              <th className="border-b border-[#c5dbed] px-3 py-2 text-left font-semibold whitespace-nowrap">Created On</th>
              <th className="border-b border-[#c5dbed] px-3 py-2 w-12 text-center font-semibold">Edit</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr>
                <td colSpan={title === "Group" ? 6 : 4} className="text-center py-6 text-gray-400 text-xs">Loading…</td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={title === "Group" ? 6 : 4} className="text-center py-6 text-gray-400 text-xs">No {title.toLowerCase()}s yet</td>
              </tr>
            ) : (
              data.map((item) => (
                <tr key={item[idKey]} className="hover:bg-gray-50 transition-colors">
                  <td className="px-3 py-2 font-medium text-gray-800">{item[nameKey]}</td>
                  <td className="px-3 py-2 text-gray-500">{item.headUnder}</td>
                  {title === "Group" && (
                    <td className="px-3 py-2">
                      {item.plSection ? (
                        <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${
                          item.plSection === "Income"
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}>
                          {item.plSection}
                        </span>
                      ) : item.headUnder === "Profit & Loss" ? (
                        <span className="text-xs text-amber-600 italic">unset</span>
                      ) : (
                        <span className="text-xs text-gray-300">—</span>
                      )}
                    </td>
                  )}
                  {title === "Group" && (
                    <td className="px-3 py-2">
                      {item.budgetSection ? (
                        <span className="text-xs px-1.5 py-0.5 rounded font-medium bg-indigo-100 text-indigo-700">
                          {budgetSectionLabel(item.budgetSection)}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-300">—</span>
                      )}
                    </td>
                  )}
                  <td className="px-3 py-2 text-gray-500 whitespace-nowrap text-xs">{createdOnText(item)}</td>
                  <td className="px-3 py-2">
                    <div className="flex justify-center">
                      <Pencil
                        size={14}
                        className="cursor-pointer text-gray-400 hover:text-blue-600 transition-colors"
                        onClick={() => handleEdit(item)}
                      />
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL */}
      <Dialog open={open} onOpenChange={(v) => !saving && setOpen(v)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingItem ? "Edit" : "Add"} {title}</DialogTitle>
          </DialogHeader>

          <div className="space-y-3">

            {/* NAME */}
            <div className="flex gap-2 items-center">
              <div className="px-3 py-1 bg-[#d6e6f2] border w-[150px]">
                {title}
              </div>

              <Input
                value={form.name}
                onChange={(e) =>
                  setForm((p) => ({ ...p, name: e.target.value }))
                }
                disabled={saving}
                className={`${!form.name && "border-red-500"}`}
              />
            </div>

            {/* HEAD UNDER */}
            <div className="flex gap-2 items-center">
              <div className="px-3 py-1 bg-[#d6e6f2] border w-[150px]">
                Head Under
              </div>

              <select
                value={form.headUnder}
                onChange={(e) =>
                  setForm((p) => ({ ...p, headUnder: e.target.value, plSection: "", budgetSection: "" }))
                }
                disabled={saving}
                className={`border w-full p-2 ${!form.headUnder && "border-red-500"}`}
              >
                <option value="">Select</option>
                {headOptions.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </div>

            {/* P&L Section — Groups only */}
            {title === "Group" && form.headUnder === "Profit & Loss" && (
              <div className="flex gap-2 items-center">
                <div className="px-3 py-1 bg-[#d6e6f2] border w-[150px]">
                  P&amp;L Section
                </div>
                <select
                  value={form.plSection}
                  onChange={(e) => setForm((p) => ({ ...p, plSection: e.target.value }))}
                  disabled={saving}
                  className={`border w-full p-2 ${!form.plSection && "border-red-500"}`}
                >
                  <option value="">Select section</option>
                  <option value="Income">Income</option>
                  <option value="Expense">Expense</option>
                </select>
              </div>
            )}

            {/* Budget Section — P&L Groups only */}
            {title === "Group" && form.headUnder === "Profit & Loss" && (
              <div className="flex gap-2 items-start">
                <div className="px-3 py-1 bg-[#d6e6f2] border w-[150px] shrink-0">
                  Budget Section
                </div>
                <div className="flex-1">
                  <select
                    value={form.budgetSection}
                    onChange={(e) => setForm((p) => ({ ...p, budgetSection: e.target.value }))}
                    disabled={saving}
                    className="border w-full p-2"
                  >
                    <option value="">Not used in budgets</option>
                    {BUDGET_SECTIONS.map((s) => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>
                  <p className="text-[11px] text-gray-500 mt-1">
                    CCs in this group (and its sub-groups, unless a sub-group sets its own) appear in this Budget section.
                  </p>
                </div>
              </div>
            )}

            {/* BUTTONS */}
            <div className="flex justify-end gap-3 mt-4">
              <button
                onClick={() => setOpen(false)}
                disabled={saving}
                className="px-4 py-1 border rounded cursor-pointer"
              >
                Cancel
              </button>

              <SaveButton
                onClick={handleSave}
                disabled={!isFormValid || saving}
                // className="px-4 py-1 bg-[#f6c85f]"
              >
                Save
              </SaveButton>
            </div>

          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!structuralWarning} onOpenChange={(v) => { if (!v) setStructuralWarning(null); }}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[14px]">Confirm Structural Change</AlertDialogTitle>
            <AlertDialogDescription className="text-[12px]">
              {structuralWarning?.message || "This change affects existing accounting entries."}
              {structuralWarning?.count > 0 && (
                <span className="block mt-1 font-semibold text-orange-600">
                  {structuralWarning.count} posted transaction(s) will be affected retroactively.
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="text-[12px] h-8">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmStructuralChange}
              className="text-[12px] h-8 bg-orange-600 hover:bg-orange-700"
            >
              Confirm Change
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </div>
  );
}