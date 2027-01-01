"use client";

import DialogField from "@/components/common/erp-form/DialogField";
import { EdoxMark } from "@/components/common/EdoxLoader";
import RowsAsNeeded from "@/components/common/RowsAsNeeded";
import { useEffect, useMemo, useRef, useState } from "react";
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
import { toast } from "sonner";
import { Pencil, Trash2, Plus, ChevronRight, ChevronDown } from "lucide-react";
import SaveButton from "@/components/common/SaveButton";
import SearchableSelect from "@/components/common/SearchableSelect";
import { useColumnResize } from "@/hooks/useColumnResize";
import { createdOnText } from "@/lib/createdOn";
import { API_ENDPOINTS } from "@/config/api.config";
import { budgetSectionLabel, BADGE, BADGE_TONE } from "./budgetSections";
import { JOURNAL_ADJUST, journalAdjustLabel } from "./journalAdjust";

const LEVEL_LABELS = ["Sub Group", "Sub Group 1", "Sub Group 2"];

const EMPTY_FORM = {
  groupId: "",
  parentId: "",
  subGroupName: "",
  subGroupCode: "",
  status: "Active",
  adjustWith: "",
};

// Typed code: trim, spaces -> "_", CAPITALS
const normalizeCode = (v) => (v || "").replace(/\s+/g, "_").toUpperCase();

// One form row (shared dialog row: label column, "*", red after leaving empty)
const Field = DialogField;

// Sub Group tree: Group -> Sub Group -> Sub Group 1 -> Sub Group 2.
// Category is chosen on the CC code, not here.
export default function SubGroupSection({ refreshTrigger }) {
  const [data, setData] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterGroupId, setFilterGroupId] = useState("");

  const [open, setOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [parentOptions, setParentOptions] = useState([]);
  const [saving, setSaving] = useState(false);

  // collapsible tree: ids of open rows
  const [expanded, setExpanded] = useState(() => new Set());

  // delete confirmation
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // live code check: idle | checking | ok | taken | invalid
  const [codeState, setCodeState] = useState({ status: "idle", message: "" });
  const [autoCode, setAutoCode] = useState("");
  const checkId = useRef(0);
  const suggestId = useRef(0);

  const { tableRef } = useColumnResize();

  const fetchList = async (groupId = filterGroupId) => {
    try {
      setLoading(true);
      const res = await apiRequest({
        url: API_ENDPOINTS.MASTER.GET_ALL_SUB_GROUP,
        params: groupId ? { groupId } : undefined,
      });
      setData(res?.data || []);
    } catch (e) {
      toast.error(e.message || "Failed to load sub groups");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    apiRequest({ url: API_ENDPOINTS.MASTER.GET_ALL_GROUP })
      .then((g) => setGroups(g?.data || []))
      .catch(() => toast.error("Failed to load groups"));
    fetchList("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // re-fetch when parent signals a new entry was saved
  useEffect(() => {
    if (refreshTrigger > 0) fetchList(filterGroupId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshTrigger]);

  // "Under" options = sub groups of the chosen group that can still have children
  useEffect(() => {
    if (!open || !form.groupId) {
      setParentOptions([]);
      return;
    }
    apiRequest({ url: API_ENDPOINTS.MASTER.GET_ALL_SUB_GROUP, params: { groupId: form.groupId } })
      .then((r) => {
        const blocked = new Set();
        // when editing, the item itself and its children cannot be its parent
        if (editingItem) {
          (r?.data || []).forEach((s) => {
            if (s.pathIds?.includes(editingItem.subGroupId)) blocked.add(s.subGroupId);
          });
        }
        setParentOptions((r?.data || []).filter((s) => s.canHaveChildren && !blocked.has(s.subGroupId)));
      })
      .catch(() => setParentOptions([]));
  }, [open, form.groupId, editingItem]);

  // Live check of a typed code (waits 400 ms after typing stops)
  useEffect(() => {
    if (!open) return;
    const code = normalizeCode(form.subGroupCode);
    if (!code) {
      setCodeState({ status: "idle", message: "" });
      return;
    }
    if (editingItem && code === editingItem.subGroupCode) {
      setCodeState({ status: "ok", message: "Current code" });
      return;
    }
    const myId = ++checkId.current;
    setCodeState({ status: "checking", message: "Checking..." });
    const t = setTimeout(async () => {
      try {
        const r = await apiRequest({
          url: API_ENDPOINTS.MASTER.CHECK_SUB_GROUP_CODE,
          params: { code, ...(editingItem && { excludeId: editingItem.subGroupId }) },
        });
        if (myId !== checkId.current) return;
        const d = r?.data?.[0] || {};
        if (!d.valid) setCodeState({ status: "invalid", message: r.message });
        else if (d.exists) setCodeState({ status: "taken", message: `${code} already exists` });
        else setCodeState({ status: "ok", message: `${code} is available` });
      } catch {
        if (myId === checkId.current) setCodeState({ status: "idle", message: "" });
      }
    }, 400);
    return () => clearTimeout(t);
  }, [form.subGroupCode, open, editingItem]);

  // Preview of the auto code when code is left empty (new sub group only)
  useEffect(() => {
    if (!open || editingItem || normalizeCode(form.subGroupCode) || !form.subGroupName.trim()) {
      setAutoCode("");
      return;
    }
    const myId = ++suggestId.current;
    const t = setTimeout(async () => {
      try {
        const r = await apiRequest({
          url: API_ENDPOINTS.MASTER.SUGGEST_SUB_GROUP_CODE,
          params: { name: form.subGroupName.trim(), ...(form.parentId && { parentId: form.parentId }) },
        });
        if (myId === suggestId.current) setAutoCode(r?.data?.[0]?.code || "");
      } catch {
        if (myId === suggestId.current) setAutoCode("");
      }
    }, 400);
    return () => clearTimeout(t);
  }, [form.subGroupName, form.subGroupCode, form.parentId, open, editingItem]);

  const openForm = (item, preset = {}) => {
    setEditingItem(item);
    setForm(
      item
        ? {
            groupId: String(item.groupId),
            parentId: item.parentId ? String(item.parentId) : "",
            subGroupName: item.subGroupName || "",
            subGroupCode: item.subGroupCode || "",
            status: item.status || "Active",
            adjustWith: item.adjustWith || "",
          }
        : { ...EMPTY_FORM, groupId: filterGroupId, ...preset }
    );
    setCodeState({ status: "idle", message: "" });
    setAutoCode("");
    setOpen(true);
  };

  const handleFilter = (groupId) => {
    setFilterGroupId(groupId);
    fetchList(groupId);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      setDeleteLoading(true);
      await apiRequest({
        url: `${API_ENDPOINTS.MASTER.DELETE_SUB_GROUP_BY_ID}/${deleteTarget.subGroupId}`,
        method: "DELETE",
      });
      toast.success("Sub Group deleted");
      setDeleteTarget(null);
      fetchList();
    } catch (e) {
      toast.error(e.message || "Failed to delete");
    } finally {
      setDeleteLoading(false);
    }
  };

  // ---- tree (parent > child > grand child) ----
  const childrenByParent = useMemo(() => {
    const map = new Map();
    const ids = new Set(data.map((d) => d.subGroupId));
    data.forEach((d) => {
      // if the parent is not in the list, show the row at top level
      const key = d.parentId && ids.has(d.parentId) ? d.parentId : "root";
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(d);
    });
    return map;
  }, [data]);

  const parentIds = useMemo(
    () => data.filter((d) => childrenByParent.has(d.subGroupId)).map((d) => d.subGroupId),
    [data, childrenByParent]
  );

  const toggle = (id) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const expandAll = () => setExpanded(new Set(parentIds));
  const collapseAll = () => setExpanded(new Set());

  // the open part of the tree, top to bottom: each row once, its children right below it
  const shownRows = useMemo(() => {
    const out = [];
    const add = (items) => (items || []).forEach((item) => {
      out.push(item);
      if (expanded.has(item.subGroupId)) add(childrenByParent.get(item.subGroupId));
    });
    add(childrenByParent.get("root"));
    return out;
  }, [childrenByParent, expanded]);

  const renderRow = (item) => {
      const kids = childrenByParent.get(item.subGroupId) || [];
      const isOpen = expanded.has(item.subGroupId);
      return (
          <tr key={item.subGroupId} className={`hover:bg-blue-50/30 transition-colors ${item.level > 0 ? "bg-gray-50/60" : ""}`}>
            <td className="px-3 py-2 font-mono text-xs text-gray-500">{item.subGroupCode}</td>
            <td className="px-3 py-2 text-gray-700">{item.groupName}</td>
            <td className="px-3 py-2" title={item.path}>
              <div className="flex items-center gap-1" style={{ paddingLeft: item.level > 0 ? (item.level - 1) * 22 + 8 : 0 }}>
                {item.level > 0 && (
                  <span className="text-gray-400 select-none font-mono leading-none" aria-hidden="true">
                    └─
                  </span>
                )}
                {kids.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => toggle(item.subGroupId)}
                    className="cursor-pointer text-gray-600 hover:text-black"
                    aria-label={isOpen ? "Collapse" : "Expand"}
                    aria-expanded={isOpen}
                  >
                    {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                  </button>
                ) : item.level === 0 ? (
                  <span className="inline-block w-[15px]" />
                ) : null}
                <span className={item.level === 0 ? "font-medium" : ""}>{item.subGroupName}</span>
                {kids.length > 0 && <span className="text-xs text-gray-500">({kids.length})</span>}
                {item.adjustWith && <span className={`${BADGE} ${BADGE_TONE.muted}`} title="Journal adjust with">{journalAdjustLabel(item.adjustWith)}</span>}
              </div>
            </td>
            <td className="px-3 py-2 text-gray-500 text-xs">{item.levelLabel}</td>
            <td className="px-3 py-2 text-gray-500">{item.headUnder}</td>
            <td className="px-3 py-2">
              {item.budgetSection ? (
                <span className={`${BADGE} ${BADGE_TONE.budget}`} title="Set by the system">
                  {item.budgetSectionLabel || budgetSectionLabel(item.budgetSection)}
                </span>
              ) : item.budgetSectionInherited ? (
                <span className="text-[11px] text-indigo-500 whitespace-nowrap" title="Inherited from the parent / group">
                  ↳ {item.budgetSectionInherited}
                </span>
              ) : (
                <span className="text-xs text-gray-300">—</span>
              )}
            </td>
            <td className="px-3 py-2">
              <span className={`${BADGE} ${item.status === "Active" ? BADGE_TONE.active : BADGE_TONE.muted}`}>
                {item.status}
              </span>
            </td>
            <td className="px-3 py-2 text-gray-500 text-xs whitespace-nowrap">{createdOnText(item)}</td>
            <td className="px-3 py-2">
              <div className="flex items-center justify-center gap-3">
                {item.canHaveChildren && (
                  <Plus
                    size={14}
                    className="cursor-pointer text-blue-500 hover:text-blue-700 transition-colors"
                    title={`Add ${LEVEL_LABELS[item.level + 1]} under ${item.subGroupName}`}
                    onClick={() => openForm(null, { groupId: String(item.groupId), parentId: String(item.subGroupId) })}
                  />
                )}
                <Pencil size={13} className="cursor-pointer text-gray-400 hover:text-blue-600 transition-colors" onClick={() => openForm(item)} />
                {item.budgetSection ? (
                  <Trash2 size={13} className="text-gray-200 cursor-not-allowed" title="Feeds a Budget section — cannot be deleted" />
                ) : (
                  <Trash2 size={13} className="cursor-pointer text-gray-400 hover:text-red-600 transition-colors" onClick={() => setDeleteTarget(item)} />
                )}
              </div>
            </td>
          </tr>
      );
  };

  const parent = parentOptions.find((p) => String(p.subGroupId) === form.parentId);
  const newLevel = parent ? parent.level + 1 : 0;

  const selectedGroup = groups.find((g) => String(g.groupId) === String(form.groupId));
  const isPlGroup = selectedGroup?.headUnder === "Profit & Loss";
  // what this sub-group gets when it sets nothing: nearest flagged parent, else its group
  const inheritedSection = (() => {
    let node = parent;
    while (node) {
      if (node.budgetSection) return budgetSectionLabel(node.budgetSection);
      node = parentOptions.find((p) => p.subGroupId === node.parentId);
    }
    return budgetSectionLabel(selectedGroup?.budgetSection);
  })();

  const codeBlocked = ["checking", "taken", "invalid"].includes(codeState.status);
  // what applies when this sub group has no choice of its own
  const inheritedAdjust = parentOptions.find((o) => String(o.subGroupId) === String(form.parentId))?.adjustWith
    || parentOptions.find((o) => String(o.subGroupId) === String(form.parentId))?.adjustWithInherited
    || groups.find((x) => String(x.groupId) === String(form.groupId))?.adjustWith || "";

  const isFormValid = form.subGroupName.trim() !== "" && form.groupId !== "" && !codeBlocked;

  const handleSave = async () => {
    if (!isFormValid) {
      toast.warning(codeBlocked ? codeState.message || "Fix the code" : "Group and Sub Group name are required");
      return;
    }
    const payload = {
      subGroupName: form.subGroupName.trim(),
      subGroupCode: normalizeCode(form.subGroupCode) || null, // empty -> auto code
      groupId: Number(form.groupId),
      parentId: form.parentId ? Number(form.parentId) : null,
      adjustWith: form.adjustWith || null,
      ...(editingItem && { status: form.status }),
    };
    let toastId;
    try {
      setSaving(true);
      toastId = toast.loading("Saving...");
      const r = await apiRequest({
        url: editingItem
          ? `${API_ENDPOINTS.MASTER.UPDATE_SUB_GROUP_BY_ID}/${editingItem.subGroupId}`
          : API_ENDPOINTS.MASTER.CREATE_SUB_GROUP,
        method: editingItem ? "PUT" : "POST",
        data: payload,
      });
      const saved = r?.data?.[0];
      toast.success(saved ? `Saved with code ${saved.subGroupCode}` : "Saved", { id: toastId });
      if (saved?.pathIds?.length > 1) {
        setExpanded((prev) => new Set([...prev, ...saved.pathIds.slice(0, -1)]));
      }
      setOpen(false);
      fetchList();
    } catch (e) {
      toast.error(e.message || "Failed", { id: toastId });
    } finally {
      setSaving(false);
    }
  };

  const set = (key) => (e) => {
    const value = key === "subGroupCode" ? normalizeCode(e.target.value) : e.target.value;
    setForm((p) => ({
      ...p,
      [key]: value,
      // changing group resets the parent
      ...(key === "groupId" && { parentId: "" }),
    }));
  };

  // for SearchableSelect (gives the value, not an event)
  const setSelect = (key) => (value) => set(key)({ target: { value: value ? String(value) : "" } });

  const codeColor = {
    ok: "text-green-700",
    taken: "text-red-600",
    invalid: "text-red-600",
    checking: "text-gray-500",
  }[codeState.status];

  return (
    <div className="w-full">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-end gap-3 mb-3">
        <div className="flex items-center gap-2 text-sm">
          <button type="button" onClick={expandAll} className="px-3 py-1 border border-gray-300 rounded text-gray-600 hover:bg-gray-50 transition-colors cursor-pointer">
            Expand all
          </button>
          <button type="button" onClick={collapseAll} className="px-3 py-1 border border-gray-300 rounded text-gray-600 hover:bg-gray-50 transition-colors cursor-pointer">
            Collapse all
          </button>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-gray-500 text-xs">Filter by Group</span>
          <div className="w-[200px]">
            <SearchableSelect
              options={groups}
              value={filterGroupId}
              onChange={(v) => handleFilter(v ? String(v) : "")}
              placeholder="All groups"
              clearLabel="All groups"
              labelKey="groupName"
              valueKey="groupId"
              searchKeys={["groupName", "headUnder"]}
            />
          </div>
        </div>
      </div>

      {/* TABLE */}
      <div className="border rounded overflow-hidden max-h-[460px] overflow-y-auto">
        <table ref={tableRef} className="erp-skin w-full text-sm">
          <thead className="bg-[#e8f4fd] text-[#1c3a5e] sticky top-0 z-10">
            <tr>
              <th className="border-b border-[#c5dbed] px-3 py-2 text-left font-semibold whitespace-nowrap">Code</th>
              <th className="border-b border-[#c5dbed] px-3 py-2 text-left font-semibold whitespace-nowrap">Group</th>
              <th className="border-b border-[#c5dbed] px-3 py-2 text-left font-semibold whitespace-nowrap">Sub Group</th>
              <th className="border-b border-[#c5dbed] px-3 py-2 text-left font-semibold whitespace-nowrap">Level</th>
              <th className="border-b border-[#c5dbed] px-3 py-2 text-left font-semibold whitespace-nowrap">Head Under</th>
              <th className="border-b border-[#c5dbed] px-3 py-2 text-left font-semibold whitespace-nowrap">Budget Section</th>
              <th className="border-b border-[#c5dbed] px-3 py-2 text-left font-semibold whitespace-nowrap">Status</th>
              <th className="border-b border-[#c5dbed] px-3 py-2 text-left font-semibold whitespace-nowrap">Created On</th>
              <th className="border-b border-[#c5dbed] px-3 py-2 w-20 text-center font-semibold">Action</th>
            </tr>
          </thead>
          {loading || data.length === 0 ? (
            <tbody>
              <tr>
                {loading ? (
                  <td colSpan={9} className="py-10"><div className="flex justify-center"><EdoxMark size={32} /></div></td>
                ) : (
                  <td colSpan={9} className="text-center py-8 text-gray-400 text-xs">No sub groups yet</td>
                )}
              </tr>
            </tbody>
          ) : (
            <RowsAsNeeded rows={shownRows} rowHeight={37} className="divide-y divide-gray-100 border-b border-gray-100">
              {renderRow}
            </RowsAsNeeded>
          )}
        </table>
      </div>

      {/* MODAL */}
      <Dialog open={open} onOpenChange={(v) => !saving && setOpen(v)}>
        <DialogContent className="erp-dialog erp-dialog-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingItem ? "Edit" : "Add"} {LEVEL_LABELS[newLevel] || "Sub Group"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3">
            <Field label="Group" invalid={!form.groupId}>
              <SearchableSelect
                options={groups}
                value={form.groupId}
                onChange={setSelect("groupId")}
                disabled={saving}
                placeholder="Select Group"
                labelKey={["groupName", "headUnder"]}
                labelSeparator=" - "
                valueKey="groupId"
                searchKeys={["groupName", "headUnder"]}
              />
            </Field>

            <Field label="Under">
              <SearchableSelect
                options={parentOptions}
                value={form.parentId}
                onChange={setSelect("parentId")}
                disabled={saving || !form.groupId}
                placeholder="— None (top Sub Group) —"
                clearLabel="— None (top Sub Group) —"
                labelKey={["path", "subGroupCode"]}
                labelSeparator=" : "
                valueKey="subGroupId"
                searchKeys={["path", "subGroupCode"]}
              />
            </Field>

            <Field label={LEVEL_LABELS[newLevel] || "Sub Group"} invalid={!form.subGroupName}>
              <Input
                value={form.subGroupName}
                onChange={set("subGroupName")}
                disabled={saving}
                className="w-full"
              />
            </Field>

            <Field label="Code" alignTop>
              <div className="w-full">
                <Input
                  value={form.subGroupCode}
                  onChange={set("subGroupCode")}
                  placeholder="Leave empty for auto code"
                  maxLength={50}
                  disabled={saving}
                  className={`w-full ${codeState.status === "taken" || codeState.status === "invalid" ? "border-red-500" : ""}`}
                />
                <div className="text-xs mt-1 min-h-4 break-words">
                  {codeState.message ? (
                    <span className={codeColor}>
                      {codeState.status === "ok" ? "✓ " : codeState.status === "taken" || codeState.status === "invalid" ? "✗ " : ""}
                      {codeState.message}
                    </span>
                  ) : editingItem ? (
                    <span className="text-gray-500">Empty keeps current code</span>
                  ) : autoCode ? (
                    <span className="text-gray-500">Auto code: {autoCode}</span>
                  ) : (
                    <span className="text-gray-500">Empty = auto code</span>
                  )}
                </div>
              </div>
            </Field>

            {isPlGroup && (editingItem?.budgetSection || inheritedSection) && (
              <Field label="Budget Section" alignTop>
                <span className={`${BADGE} ${BADGE_TONE.budget}`}>
                  {editingItem?.budgetSection ? budgetSectionLabel(editingItem.budgetSection) : `${inheritedSection} (inherited)`}
                </span>
                <p className="text-[11px] text-gray-500 mt-1">
                  Set by the system. CCs whose P&amp;L sub-group is here (or below) appear in this Budget section.
                  {editingItem?.budgetSection && " This sub-group cannot be deleted, deactivated or moved to another group."}
                </p>
              </Field>
            )}

            <Field label="Journal Adjust" alignTop>
              <select value={form.adjustWith} onChange={set("adjustWith")} disabled={saving} className="w-full">
                <option value="">{inheritedAdjust ? `As the group: ${journalAdjustLabel(inheritedAdjust)}` : "As the group"}</option>
                {JOURNAL_ADJUST.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
              <p className="text-[11px] text-gray-500 mt-1">CCs here are offered first when a journal adjusts this kind of invoice.</p>
            </Field>

            {editingItem && (
              <Field label="Status">
                <select value={form.status} onChange={set("status")} disabled={saving || !!editingItem?.budgetSection} className="w-full"
                  title={editingItem?.budgetSection ? "Feeds a Budget section — stays Active" : undefined}>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </Field>
            )}

            <div className="erp-dialog-actions">
              <button onClick={() => setOpen(false)} disabled={saving} className="erp-btn-quiet">
                Cancel
              </button>
              <SaveButton onClick={handleSave} disabled={!isFormValid || saving}>
                Save
              </SaveButton>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(v) => { if (!v && !deleteLoading) setDeleteTarget(null); }}>
        <AlertDialogContent className="erp-dialog erp-dialog-sm">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-[14px]">Delete {deleteTarget?.levelLabel || "Sub Group"}</AlertDialogTitle>
            <AlertDialogDescription className="text-[12px]">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-black">&quot;{deleteTarget?.path}&quot;</span>?
              This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={deleteLoading}
              className="text-[12px] h-8"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteLoading}
              onClick={(e) => { e.preventDefault(); handleDeleteConfirm(); }}
              className="bg-red-600 hover:bg-red-700 text-[12px] h-8"
            >
              {deleteLoading ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
