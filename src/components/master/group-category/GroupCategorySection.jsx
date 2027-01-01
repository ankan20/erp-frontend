"use client";

import { EdoxMark } from "@/components/common/EdoxLoader";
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
import { Pencil, Trash2 } from "lucide-react";
import RowsAsNeeded from "@/components/common/RowsAsNeeded";
import SaveButton from "@/components/common/SaveButton";
import { useColumnResize } from "@/hooks/useColumnResize";
import { createdOnText } from "@/lib/createdOn";
import { budgetSectionLabel, BADGE, BADGE_TONE } from "./budgetSections";
import { JOURNAL_ADJUST, journalAdjustLabel } from "./journalAdjust";


export default function GroupCategorySection({
  title,
  listApi,
  createApi,
  updateApi,
  deleteApi,        // optional — shows a delete action (Groups)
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
    adjustWith: "",
  });

  const [saving, setSaving] = useState(false);
  const [structuralWarning, setStructuralWarning] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const toastId = toast.loading("Deleting...");
    try {
      setDeleting(true);
      await apiRequest({ url: `${deleteApi}/${deleteTarget[idKey]}`, method: "DELETE" });
      toast.success(`${title} deleted`, { id: toastId });
      setDeleteTarget(null);
      fetchList();
    } catch (e) {
      // the server explains what still uses it (CCs, sub groups, bank / cash, budget lock)
      toast.error(e?.message || "Delete failed", { id: toastId });
    } finally {
      setDeleting(false);
    }
  };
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
    setForm({ name: "", headUnder: "", plSection: "", adjustWith: "" });
    setOpen(true);
  };

  // 🔥 OPEN EDIT
  const handleEdit = (item) => {
    setEditingItem(item);
    setForm({
      name: item[nameKey],
      headUnder: item.headUnder,
      plSection: item.plSection || "",
      adjustWith: item.adjustWith || "",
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
              ...(title === "Group" && { adjustWith: form.adjustWith || null }),
              ...(title === "Group" && form.headUnder === "Profit & Loss" && { plSection: form.plSection || null }),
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
              ...(title === "Group" && { adjustWith: form.adjustWith || null }),
              ...(title === "Group" && form.headUnder === "Profit & Loss" && { plSection: form.plSection || null }),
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
            ...(title === "Group" && { adjustWith: form.adjustWith || null }),
              ...(title === "Group" && form.headUnder === "Profit & Loss" && { plSection: form.plSection || null }),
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
        <table ref={tableRef} className="erp-skin w-full text-sm">
          <thead className="bg-[#e8f4fd] text-[#1c3a5e] sticky top-0 z-10">
            <tr>
              <th className="border-b border-[#c5dbed] px-3 py-2 text-left font-semibold whitespace-nowrap">{title} Name</th>
              <th className="border-b border-[#c5dbed] px-3 py-2 text-left font-semibold whitespace-nowrap">Head Under</th>
              {title === "Group" && (
                <th className="border-b border-[#c5dbed] px-3 py-2 text-left font-semibold whitespace-nowrap">P&amp;L Section</th>
              )}
              {title === "Group" && (
                <th className="border-b border-[#c5dbed] px-3 py-2 text-left font-semibold whitespace-nowrap">Budget Section</th>
              )}
              <th className="border-b border-[#c5dbed] px-3 py-2 text-left font-semibold whitespace-nowrap">Created On</th>
              <th className="border-b border-[#c5dbed] px-3 py-2 w-16 text-center font-semibold">{deleteApi ? "Action" : "Edit"}</th>
            </tr>
          </thead>

          {loading || data.length === 0 ? (
            <tbody>
            {loading ? (
              <tr>
                <td colSpan={title === "Group" ? 6 : 4} className="py-10"><div className="flex justify-center"><EdoxMark size={32} /></div></td>
              </tr>
            ) : (
              <tr>
                <td colSpan={title === "Group" ? 6 : 4} className="text-center py-6 text-gray-400 text-xs">No {title.toLowerCase()}s yet</td>
              </tr>
            )}
            </tbody>
          ) : (
            <RowsAsNeeded rows={data} rowHeight={37} className="divide-y divide-gray-100 border-b border-gray-100">
              {(item) => (
                <tr key={item[idKey]} className="hover:bg-gray-50 transition-colors">
                  <td className="px-3 py-2 font-medium text-gray-800 whitespace-nowrap">{item[nameKey]}{item.adjustWith && <span className={`${BADGE} ${BADGE_TONE.muted} ml-2`} title="Journal adjust with">{journalAdjustLabel(item.adjustWith)}</span>}</td>
                  <td className="px-3 py-2 text-gray-500 whitespace-nowrap">{item.headUnder}</td>
                  {title === "Group" && (
                    <td className="px-3 py-2">
                      {item.plSection ? (
                        <span className={`${BADGE} ${item.plSection === "Income" ? BADGE_TONE.income : BADGE_TONE.expense}`}>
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
                        <span className={`${BADGE} ${BADGE_TONE.budget}`} title="Set by the system — feeds this Budget section">
                          {budgetSectionLabel(item.budgetSection)}
                        </span>
                      ) : (
                        <span className="text-xs text-gray-300">—</span>
                      )}
                    </td>
                  )}
                  <td className="px-3 py-2 text-gray-500 whitespace-nowrap text-xs">{createdOnText(item)}</td>
                  <td className="px-3 py-2">
                    <div className="flex justify-center gap-3">
                      <Pencil
                        size={14}
                        className="cursor-pointer text-gray-400 hover:text-blue-600 transition-colors"
                        onClick={() => handleEdit(item)}
                      />
                      {deleteApi && (item.budgetSection ? (
                        <Trash2 size={14} className="text-gray-200 cursor-not-allowed" title="Feeds a Budget section — cannot be deleted" />
                      ) : (
                        <Trash2
                          size={14}
                          className="cursor-pointer text-gray-400 hover:text-red-600 transition-colors"
                          onClick={() => setDeleteTarget(item)}
                        />
                      ))}
                    </div>
                  </td>
                </tr>
              )}
            </RowsAsNeeded>
          )}
        </table>
      </div>

      {/* MODAL */}
      <Dialog open={open} onOpenChange={(v) => !saving && setOpen(v)}>
        <DialogContent className="erp-dialog erp-dialog-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingItem ? "Edit" : "Add"} {title}</DialogTitle>
          </DialogHeader>

          <div className="erp-dialog-form">

            {/* NAME */}
            <div className="flex flex-col sm:flex-row gap-1 sm:gap-2 sm:items-center">
              <div className="erp-label px-3 py-1 text-[#1c3a5e] border-b border-[#c2cdd4] flex items-center gap-0.5 after:content-[':'] after:ml-auto after:pl-1 after:shrink-0 w-full sm:w-[150px] shrink-0 text-sm">
                {title}
              </div>

              <Input
                value={form.name}
                onChange={(e) =>
                  setForm((p) => ({ ...p, name: e.target.value }))
                }
                disabled={saving}
                required
              />
            </div>

            {/* HEAD UNDER */}
            <div className="flex flex-col sm:flex-row gap-1 sm:gap-2 sm:items-center">
              <div className="erp-label px-3 py-1 text-[#1c3a5e] border-b border-[#c2cdd4] flex items-center gap-0.5 after:content-[':'] after:ml-auto after:pl-1 after:shrink-0 w-full sm:w-[150px] shrink-0 text-sm">
                Head Under
              </div>

              <select
                value={form.headUnder}
                onChange={(e) =>
                  setForm((p) => ({ ...p, headUnder: e.target.value, plSection: "" }))
                }
                disabled={saving}
                required className="w-full min-w-0"
              >
                <option value="">Select</option>
                {headOptions.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </div>

            {/* P&L Section — Groups only */}
            {title === "Group" && form.headUnder === "Profit & Loss" && (
              <div className="flex flex-col sm:flex-row gap-1 sm:gap-2 sm:items-center">
                <div className="erp-label px-3 py-1 text-[#1c3a5e] border-b border-[#c2cdd4] flex items-center gap-0.5 after:content-[':'] after:ml-auto after:pl-1 after:shrink-0 w-full sm:w-[150px] shrink-0 text-sm">
                  P&amp;L Section
                </div>
                <select
                  value={form.plSection}
                  onChange={(e) => setForm((p) => ({ ...p, plSection: e.target.value }))}
                  disabled={saving}
                  required className="w-full min-w-0"
                >
                  <option value="">Select section</option>
                  <option value="Income">Income</option>
                  <option value="Expense">Expense</option>
                </select>
              </div>
            )}

            {/* Journal adjustment — Groups only */}
            {title === "Group" && (
              <div className="flex flex-col sm:flex-row gap-1 sm:gap-2 sm:items-start">
                <div className="erp-label px-3 py-1 text-[#1c3a5e] border-b border-[#c2cdd4] flex items-center gap-0.5 after:content-[':'] after:ml-auto after:pl-1 after:shrink-0 w-full sm:w-[150px] shrink-0 text-sm">
                  Journal Adjust
                </div>
                <div className="flex-1 min-w-0">
                  <select value={form.adjustWith} disabled={saving} className="w-full min-w-0"
                    onChange={(e) => setForm((p) => ({ ...p, adjustWith: e.target.value }))}>
                    <option value="">Not set</option>
                    {JOURNAL_ADJUST.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                  <p className="text-[11px] text-gray-500 mt-1">
                    Every CC of this group is offered first when a journal adjusts this kind of invoice. A sub group or CC can choose differently.
                  </p>
                </div>
              </div>
            )}

            {/* Budget Section — read-only, set by the system */}
            {title === "Group" && editingItem?.budgetSection && (
              <div className="flex flex-col sm:flex-row gap-1 sm:gap-2 sm:items-start">
                <div className="erp-label px-3 py-1 text-[#1c3a5e] border-b border-[#c2cdd4] flex items-center gap-0.5 after:content-[':'] after:ml-auto after:pl-1 after:shrink-0 w-full sm:w-[150px] shrink-0 text-sm">
                  Budget Section
                </div>
                <div className="flex-1 min-w-0 pt-0.5">
                  <span className={`${BADGE} ${BADGE_TONE.budget}`}>{budgetSectionLabel(editingItem.budgetSection)}</span>
                  <p className="text-[11px] text-gray-500 mt-1">
                    Set by the system. CCs placed in this group appear in this Budget section; it must stay under Profit &amp; Loss.
                  </p>
                </div>
              </div>
            )}

            {/* BUTTONS */}            {/* BUTTONS */}
            <div className="flex erp-dialog-actions">
              <button
                onClick={() => setOpen(false)}
                disabled={saving}
                className="erp-btn-quiet"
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

      <AlertDialog open={!!deleteTarget} onOpenChange={(v) => { if (!v && !deleting) setDeleteTarget(null); }}>
        <AlertDialogContent className="erp-dialog erp-dialog-sm">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[14px]">Delete {title}?</AlertDialogTitle>
            <AlertDialogDescription className="text-[12px]">
              “{deleteTarget?.[nameKey]}” will be removed. It can only be deleted when no CC code, sub group or
              bank / cash account uses it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="text-[12px] h-8" disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => { e.preventDefault(); handleDelete(); }}
              disabled={deleting}
              className="text-[12px] h-8 bg-red-600 hover:bg-red-700"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!structuralWarning} onOpenChange={(v) => { if (!v) setStructuralWarning(null); }}>
        <AlertDialogContent className="erp-dialog erp-dialog-sm">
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