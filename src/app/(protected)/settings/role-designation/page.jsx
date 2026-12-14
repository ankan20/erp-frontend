"use client";

import { useEffect, useState, useRef } from "react";
import { Input } from "@/components/ui/input";
import SaveButton from "@/components/common/SaveButton";
import EditButton from "@/components/common/EditButton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { toast } from "sonner";
import { ChevronDown, Trash2, Link2, Loader2, X } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import { useRouter } from "next/navigation";
import { getPageActions } from "@/components/common/PageActionButtons";
import MapUserModal from "@/components/common/MapUserModal";

import AddLocationModal from "@/components/settings/project-location/AddLocationModal";
import ApproverSection from "@/components/settings/role-designation/ApproverSection";

import { sidebarConfig } from "@/config/sidebar.config";

export default function ProjectRolePage() {
  const [projectCode, setProjectCode] = useState("");
  const [projectData, setProjectData] = useState(null);
  const [users, setUsers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [projectId, setProjectId] = useState("");
  const [loadingModal, setLoadingModal] = useState(false);

  // Searchable select state
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const dropdownRef = useRef(null);

  const [siteTeam, setSiteTeam] = useState([]);
  const [hoTeam, setHoTeam] = useState([]);
  const [tempPermissions, setTempPermissions] = useState({});

  const [openModal, setOpenModal] = useState(false);
  const [newDesignation, setNewDesignation] = useState({
    designationName: "",
    teamId: "",
  });
  const router = useRouter();
  const [openMapModal, setOpenMapModal] = useState(false);

  const [permissions, setPermissions] = useState({});
  const [selectedRole, setSelectedRole] = useState(null);
  const [deleteItem, setDeleteItem] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [searchSuccess, setSearchSuccess] = useState(false);
  const [approverRefetchKey, setApproverRefetchKey] = useState(0);
  const [searching, setSearching] = useState(false);

  const [openLocationModal, setOpenLocationModal] = useState(false);

  const [backupData, setBackupData] = useState(null);

  const inputClass =
      "h-[30px] border border-[#8f8f8f] text-sm bg-white rounded-sm";

  const labelClass =
      "w-[250px] px-3 py-1 flex items-center justify-start gap-0.5 text-[#1c3a5e] border-b border-[#c2cdd4] after:content-[':'] after:ml-auto after:pl-1 after:shrink-0 text-sm";

  //  FETCH USERS + PROJECTS
  useEffect(() => {
    const fetchUsers = async () => {
      const res = await apiRequest({ url: API_ENDPOINTS.SETTINGS.GET_ALL_USERS, method: "GET" });
      setUsers(res.data || []);
    };
    const fetchProjects = async () => {
      const res = await apiRequest({ url: API_ENDPOINTS.SETTINGS.GET_ALL_PROJECTS, method: "GET" });
      setProjects(Array.isArray(res?.data) ? res.data : []);
    };
    fetchUsers();
    fetchProjects();
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
        setSearchText("");
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  //  SEARCH PROJECT
  const handleSearchWithCode = async (code) => {
    const codeToUse = code || projectCode;
    if (!codeToUse) return;
    try {
      setSearching(true);
      setProjectData(null);
      setSiteTeam([]);
      setHoTeam([]);
      const res = await apiRequest({
        url: `${API_ENDPOINTS.SETTINGS.UPDATE_PROJECT_ROLES}/${codeToUse}`,
        method: "GET",
      });
      if (!res.data?.length) {
        setProjectData(null); setSiteTeam([]); setHoTeam([]); setSearchSuccess(false);
        toast.error("Project not found");
        return;
      }
      const data = res.data[0];
      setProjectData(data);
      setProjectId(data.projectId);
      setSearchSuccess(true);
      const grouped = {};
      data.roleUserMap.forEach((item) => {
        if (!grouped[item.teamId]) grouped[item.teamId] = { teamName: item.teamName, list: [] };
        grouped[item.teamId].list.push({ id: item.id, designationId: item.designationId, designationName: item.designationName, userId: item.userId || "", teamId: item.teamId, permissions: item.permissions || {}, userPermissions: item.userPermissions || {} });
      });
      setHoTeam(grouped[1]?.list || []);
      setSiteTeam(grouped[2]?.list || []);
    } catch (err) {
      setProjectData(null); setSiteTeam([]); setHoTeam([]); setSearchSuccess(false);
      toast.error(err?.message || "Project not found");
    } finally {
      setSearching(false);
    }
  };

  const handleSearch = () => handleSearchWithCode(projectCode);

  //  HANDLE CHANGE
  const handleUserChange = (teamSetter, team, index, value) => {
    const updated = [...team];
    updated[index].userId = value;
    teamSetter(updated);
  };

  // Parse Permission
  const parsePermissions = (backendPermissions = {}) => {
    const parsed = {};

    Object.entries(backendPermissions).forEach(([key, value]) => {
      if (!value) return;

      const [permissionKey, action] = key.split(".");

      if (!parsed[permissionKey]) {
        parsed[permissionKey] = {
          view: false,
          edit: false,
        };
      }

      if (action === "VIEW") parsed[permissionKey].view = true;
      if (action === "EDIT") parsed[permissionKey].edit = true;
    });

    return parsed;
  };

  // Formatting Permission
  const formatPermissions = (permissions = {}) => {
    const formatted = {};

    Object.entries(permissions).forEach(([permissionKey, value]) => {
      formatted[`${permissionKey}.VIEW`] = value.view || false;
      formatted[`${permissionKey}.EDIT`] = value.edit || false;
    });

    return formatted;
  };

  // HANDLE MAP USER
  const handleMapUser = (item) => {
    setSelectedRole(item);

    // PRIORITY:
    // 1. tempPermissions
    // 2. existing backend permissions

    const currentPermissions =
        tempPermissions[item.id] || item.permissions || {};

    setPermissions(parsePermissions(currentPermissions));

    setOpenMapModal(true);
  };

  // DELETE
  const handleDeleteDesignation = async () => {
    if (!deleteItem) return;

    let toastId;

    try {
      setDeleteLoading(true);

      toastId = toast.loading("Deleting...");

      await apiRequest({
        url: API_ENDPOINTS.SETTINGS.DELETE_ROLE,
        method: "DELETE",
        data: {
          ProjectId: projectId,
          TeamId: deleteItem.teamId,
          DesignationId: deleteItem.designationId,
        },
      });

      toast.success("Designation deleted successfully", {
        id: toastId,
      });

      setDeleteItem(null);

      // REFRESH DATA
      handleSearch();
    } catch (err) {
      toast.error(err.message || "Failed to delete designation", {
        id: toastId,
      });
    } finally {
      setDeleteLoading(false);
    }
  };

  // handle undefined
  const cleanPermissions = (permissions = {}) => {
    const cleaned = {};

    Object.entries(permissions).forEach(([key, value]) => {
      if (!key || key === "undefined") return;

      cleaned[key] = {
        view: value.view || false,
        edit: value.edit || false,
      };
    });

    return cleaned;
  };

  // REMOVE PARENT ACCESS
// WHEN CHILD ACCESS IS ENABLED
  const removeParentAccessWhenChildrenEnabled = (
      permissions = {}
  ) => {

    const updated = { ...permissions };

    sidebarConfig.forEach((module) => {

      module.children?.forEach((child) => {

        child.children?.forEach((sub) => {

          // TRUE => REMOVE PARENT
          if (
              sub.children?.length > 0 &&
              sub.showChildrenInPermission === true
          ) {

            const parentAccessKey =
                sub.permissionKey ||
                sub.children?.find(
                    (item) => item.permissionKey
                )?.permissionKey;

            if (parentAccessKey) {
              delete updated[parentAccessKey];
            }
          }
        });
      });
    });

    return updated;
  };

// REMOVE CHILD ACCESS
// WHEN PARENT ACCESS IS ENABLED
  const removeChildAccessWhenParentEnabled = (
      permissions = {}
  ) => {

    const updated = { ...permissions };

    sidebarConfig.forEach((module) => {

      module.children?.forEach((child) => {

        child.children?.forEach((sub) => {

          // FALSE => REMOVE CHILDREN
          if (
              sub.children?.length > 0 &&
              sub.showChildrenInPermission === false
          ) {
            // Effective key used for the parent row (same logic as renderPermissionTree)
            const parentKey =
                sub.permissionKey ||
                sub.children?.find((c) => c.permissionKey)?.permissionKey;

            sub.children.forEach((inner) => {

              const childAccessKey =
                  inner.permissionKey;

              // Only delete if child key is different from the parent row key
              if (childAccessKey && childAccessKey !== parentKey) {
                delete updated[childAccessKey];
              }
            });
          }
        });
      });
    });

    return updated;
  };

  // handle Permissions
  const handlePermissionSave = async () => {
    // CLEAN INVALID VALUES
    const cleanedPermissions =
        cleanPermissions(permissions);

// REMOVE PARENT ACCESS
// IF CHILD ACCESS MODE ENABLED
    let finalPermissions =
        removeParentAccessWhenChildrenEnabled(
            cleanedPermissions
        );

// REMOVE CHILD ACCESS
// IF PARENT ACCESS MODE ENABLED
    finalPermissions =
        removeChildAccessWhenParentEnabled(
            finalPermissions
        );

// FORMAT FOR BACKEND
    const formattedPermissions =
        formatPermissions(finalPermissions);

    // SAVE TEMPORARY IN FRONTEND
    setTempPermissions((prev) => ({
      ...prev,

      [selectedRole.id]: formattedPermissions,
    }));

    // UPDATE UI DATA ALSO
    setSiteTeam((prev) =>
        prev.map((item) =>
            item.id === selectedRole.id
                ? {
                  ...item,
                  permissions: formattedPermissions,
                }
                : item,
        ),
    );

    setHoTeam((prev) =>
        prev.map((item) =>
            item.id === selectedRole.id
                ? {
                  ...item,
                  permissions: formattedPermissions,
                }
                : item,
        ),
    );

    setOpenMapModal(false);
  };

  //  SAVE
  const handleSave = async () => {
    let toastId;

    try {
      toastId = toast.loading("Saving...");
      setLoading(true);
      const payload = {
        projectCode,

        roleUserMap: [
          ...siteTeam.map((r) => ({
            designationId: r.designationId,

            userId: Number(r.userId) || null,

            teamId: r.teamId,

            permissions: tempPermissions[r.id] || r.permissions || {},

            userPermissions: {},
          })),

          ...hoTeam.map((r) => ({
            designationId: r.designationId,

            userId: Number(r.userId) || null,

            teamId: r.teamId,

            permissions: tempPermissions[r.id] || r.permissions || {},

            userPermissions: {},
          })),
        ],
      };

      await apiRequest({
        url: `${API_ENDPOINTS.SETTINGS.UPDATE_PROJECT_ROLES}/${projectCode}`,
        method: "PUT",
        data: payload,
      });

      toast.success("Saved successfully", { id: toastId });
      setIsEditing(false);
      setLoading(false);
      setApproverRefetchKey((k) => k + 1);
    } catch (err) {
      toast.error(err?.message || "Failed", { id: toastId });
      setLoading(false);
    }
  };

  //  ADD DESIGNATION
  const handleAddDesignation = async () => {
    if (!projectData) {
      toast.warning("Search project first");
      return;
    }
    let toastId;
    try {
      toastId = toast.loading("Adding...");
      setLoadingModal(true);

      let res = await apiRequest({
        url: API_ENDPOINTS.SETTINGS.ADD_DESIGNATION,
        method: "POST",
        data: {
          ...newDesignation,
          projectId,
        },
      });

      toast.success("Added", { id: toastId });
      setOpenModal(false);
      setLoadingModal(false);
      handleSearch();
    } catch (err) {
      toast.error(err.message || "Failed", { id: toastId });
      setLoadingModal(false);
    }
  };

  // RENDER
  const renderTeam = (team, setTeam) => (
      <div className="space-y-2">
        {team.map((item, index) => (
            <div key={item.id} className="flex flex-wrap items-center gap-2">
              {/* DESIGNATION */}
              <div className="px-3 py-1 bg-[#e6d2c1] border text-sm rounded-sm w-[180px] shrink-0">
                {item.designationName}
              </div>

              {/* USER SELECT */}
              <select
                  value={item.userId || ""}
                  disabled={!isEditing || loading}
                  onChange={(e) =>
                      handleUserChange(setTeam, team, index, e.target.value)
                  }
                  className="border h-[30px] px-2 rounded-sm flex-1 min-w-[160px] max-w-[220px] text-sm disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <option value="">Select User</option>

                {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.loginUserName}
                    </option>
                ))}
              </select>

              {/* ACTION BUTTONS */}
              {isEditing && (
                  <div className="flex gap-2">
                    {/* MAP BUTTON */}
                    <button
                        type="button"
                        onClick={() => handleMapUser(item)}
                        disabled={loading}
                        className="border rounded-sm p-1 hover:bg-blue-100 transition disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Link2 size={16} />
                    </button>

                    {/* DELETE BUTTON */}
                    <button
                        type="button"
                        onClick={() => setDeleteItem(item)}
                        disabled={loading}
                        className="border rounded-sm p-1 hover:bg-red-100 transition disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
              )}
            </div>
        ))}
      </div>
  );

  const actions = getPageActions({
    router,
  });

  return (
      <HeaderWrapper header={<PageHeader actions={actions} />}>
        <div className="p-4 space-y-2">
          {/* TOP ROW */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="px-3 py-1 text-[#1c3a5e] border-b border-[#c2cdd4] flex items-center gap-0.5 after:content-[':'] after:ml-auto after:pl-1 after:shrink-0 w-[180px] shrink-0 text-sm">
              Project Code
            </div>

            {/* Searchable project select */}
            <div ref={dropdownRef} className="relative flex-1 min-w-[200px]">
                <button
                  type="button"
                  disabled={isEditing || searching}
                  onClick={() => { if (!isEditing && !searching) setDropdownOpen((v) => !v); }}
                  className={`flex items-center justify-between w-full h-[30px] px-2 border border-[#8f8f8f] rounded-sm bg-white text-sm disabled:opacity-40 disabled:cursor-not-allowed ${searching ? "opacity-40" : ""}`}
                >
                  <span className={`truncate ${projectCode ? "text-black" : "text-gray-400"}`}>
                    {projectCode
                      ? (() => { const p = projects.find((x) => String(x.projectCode) === String(projectCode)); return p ? `${p.projectCode} - ${p.projectName}` : projectCode; })()
                      : "Select project..."}
                  </span>
                  <span className="flex items-center gap-1 shrink-0 ml-1">
                    {projectCode && !isEditing && (
                      <X size={12} className="text-gray-400 hover:text-gray-600" onClick={(e) => { e.stopPropagation(); setProjectCode(""); setProjectData(null); setSiteTeam([]); setHoTeam([]); setSearchSuccess(false); }} />
                    )}
                    {searching ? <Loader2 size={14} className="animate-spin text-gray-400" /> : <ChevronDown size={14} className="text-gray-400" />}
                  </span>
                </button>

                {dropdownOpen && (
                  <div className="absolute z-50 top-full left-0 right-0 mt-0.5 border border-[#8f8f8f] rounded-sm bg-white shadow-md max-h-[220px] overflow-hidden flex flex-col">
                    <div className="p-1 border-b border-gray-200">
                      <input
                        autoFocus
                        type="text"
                        value={searchText}
                        onChange={(e) => setSearchText(e.target.value)}
                        placeholder="Search by code or name..."
                        className="w-full h-[26px] px-2 text-sm border border-gray-300 rounded-sm outline-none"
                      />
                    </div>
                    <div className="overflow-y-auto flex-1">
                      {(() => {
                        const q = searchText.toLowerCase().trim();
                        const filtered = q
                          ? projects.filter((p) =>
                              String(p.projectCode).toLowerCase().includes(q) ||
                              String(p.projectName).toLowerCase().includes(q)
                            )
                          : projects;
                        return filtered.length > 0 ? (
                          filtered.map((p) => (
                            <button
                              key={p.projectCode}
                              type="button"
                              className={`w-full text-left px-2 py-1.5 text-sm hover:bg-blue-50 ${String(p.projectCode) === String(projectCode) ? "bg-blue-100 font-medium" : ""}`}
                              onClick={() => {
                                setProjectCode(String(p.projectCode));
                                setDropdownOpen(false);
                                setSearchText("");
                                setTimeout(() => handleSearchWithCode(String(p.projectCode)), 0);
                              }}
                            >
                              <span className="font-medium">{p.projectCode}</span>
                              <span className="text-gray-500"> – {p.projectName}</span>
                            </button>
                          ))
                        ) : (
                          <div className="px-2 py-2 text-sm text-gray-400">No projects found</div>
                        );
                      })()}
                    </div>
                  </div>
                )}
            </div>

            <button
                onClick={() => {
                  if (!projectData) {
                    toast.warning("Search project first");
                    return;
                  }
                  setOpenModal(true);
                }}
                className={`px-4 py-1 rounded-md text-sm text-black shrink-0 ${
                    searchSuccess
                        ? "bg-[#8ed1fc] hover:bg-[#74c4f5]"
                        : "bg-gray-400 cursor-not-allowed"
                }`}
            >
              + Add Designation
            </button>
            <button
                disabled={!searchSuccess}
                onClick={() => setOpenLocationModal(true)}
                className={`px-4 py-1 rounded-md text-sm text-black shrink-0 ${
                    searchSuccess
                        ? "bg-green-500 hover:bg-green-600"
                        : "bg-gray-400 cursor-not-allowed"
                }`}
            >
              + Add Location
            </button>
          </div>

          {/* RESULTS — fade + slide in when data arrives */}
          <div className={`space-y-2 transition-opacity duration-500 ease-out ${projectData ? "opacity-100" : "opacity-0 pointer-events-none"}`}>

            {/* AUTO FIELDS */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="px-3 py-1 text-[#1c3a5e] border-b border-[#c2cdd4] flex items-center gap-0.5 after:content-[':'] after:ml-auto after:pl-1 after:shrink-0 w-[180px] shrink-0">
                Project Name
              </div>
              <Input
                  value={projectData?.projectName || "[Auto]"}
                  disabled
                  className={`flex-1 min-w-[180px] ${inputClass}`}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="px-3 py-1 text-[#1c3a5e] border-b border-[#c2cdd4] flex items-center gap-0.5 after:content-[':'] after:ml-auto after:pl-1 after:shrink-0 w-[180px] shrink-0">
                Client Name
              </div>
              <Input
                  value={projectData?.clientName || "[Auto]"}
                  disabled
                  className={`flex-1 min-w-[180px] ${inputClass}`}
              />
            </div>

            {/* TEAMS */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-10 mt-4">
              <div>
                <div className="font-semibold text-blue-600 mb-2">* Site Team</div>
                {renderTeam(siteTeam, setSiteTeam)}
              </div>

              <div>
                <div className="font-semibold text-blue-600 mb-2">* HO Team</div>
                {renderTeam(hoTeam, setHoTeam)}
              </div>
            </div>

            {/* BUTTONS — for teams section, above approval path */}
            <div className="flex justify-end gap-3 mt-6">
              <SaveButton
                  onClick={handleSave}
                  disabled={!isEditing || loading}
                  loading={loading}
              />

              <EditButton
                  onClick={() => {
                    if (!projectData) {
                      toast.warning("Search project first");
                      return;
                    }

                    // EDIT START
                    if (!isEditing) {
                      setBackupData({
                        siteTeam: structuredClone(siteTeam),
                        hoTeam: structuredClone(hoTeam),
                        tempPermissions: structuredClone(tempPermissions),
                      });

                      setIsEditing(true);
                      return;
                    }

                    // CANCEL
                    setSiteTeam(backupData?.siteTeam || []);
                    setHoTeam(backupData?.hoTeam || []);
                    setTempPermissions(backupData?.tempPermissions || {});
                    setBackupData(null);
                    setIsEditing(false);
                  }}
                  disabled={loading}
              >
                {isEditing ? "Cancel" : "Edit"}
              </EditButton>
            </div>

            {/* APPROVAL PATH — collapsible section, separate from teams */}
            <ApproverSection
              projectCode={projectCode}
              projectData={projectData}
              refetchKey={approverRefetchKey}
            />
          </div>

          {/* MODAL */}
          <Dialog
              open={openModal}
              onOpenChange={(v) => !loadingModal && setOpenModal(v)}
          >
            <DialogContent className="erp-dialog erp-dialog-md">
              <DialogHeader>
                <DialogTitle>Add Designation</DialogTitle>
              </DialogHeader>

              <div className="erp-dialog-form space-y-1.5">
                <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                  <div className="erp-label px-1 py-1 text-[13px] text-[#1c3a5e] flex items-center gap-0.5 after:content-[':'] after:ml-auto after:pl-1 after:shrink-0">Designation <span className="text-red-500">*</span></div>
                  <Input
                      placeholder="Designation Name"
                      value={newDesignation.designationName}
                      onChange={(e) =>
                          setNewDesignation((p) => ({
                            ...p,
                            designationName: e.target.value,
                          }))
                      }
                      className="h-[30px] flex-1 min-w-0 text-[13px]"
                  />
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                  <div className="erp-label px-1 py-1 text-[13px] text-[#1c3a5e] flex items-center gap-0.5 after:content-[':'] after:ml-auto after:pl-1 after:shrink-0">Team <span className="text-red-500">*</span></div>
                  <select
                      value={newDesignation.teamId}
                      onChange={(e) =>
                          setNewDesignation((p) => ({
                            ...p,
                            teamId: Number(e.target.value),
                          }))
                      }
                      className="h-[30px] w-full border border-[#8f8f8f] rounded-sm px-2 text-[13px] bg-white flex-1 min-w-0"
                  >
                    <option value="">Select Team</option>
                    <option value={"2"}>Site</option>
                    <option value={"1"}>HO</option>
                  </select>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                  <div className="erp-label px-1 py-1 text-[13px] text-[#1c3a5e] flex items-center gap-0.5 after:content-[':'] after:ml-auto after:pl-1 after:shrink-0">Project Code</div>
                  <Input value={projectCode} disabled className="h-[30px] flex-1 min-w-0 text-[13px]" />
                </div>
                <div className="flex erp-dialog-actions">
                  <SaveButton
                      onClick={handleAddDesignation}
                      loading={loadingModal}
                      disabled={loadingModal}
                  />
                </div>
              </div>
            </DialogContent>
          </Dialog>

          <MapUserModal
              open={openMapModal}
              onOpenChange={setOpenMapModal}
              permissions={permissions}
              setPermissions={setPermissions}
              loading={loading}
              onSave={handlePermissionSave}
          />
        </div>
        <Dialog
            open={!!deleteItem}
            onOpenChange={(v) => {
              if (!deleteLoading && !v) {
                setDeleteItem(null);
              }
            }}
        >
          <DialogContent className="erp-dialog erp-dialog-sm">
            <DialogHeader>
              <DialogTitle>Delete Designation</DialogTitle>
            </DialogHeader>

            <div>
              <p className="text-[13px] text-[#334155]">
                Are you sure you want to delete{" "}
                <span className="font-semibold text-black">
                {deleteItem?.designationName}
              </span>
                ?
              </p>

              <div className="erp-dialog-actions">
                <button
                    type="button"
                    disabled={deleteLoading}
                    onClick={() => setDeleteItem(null)}
                    className="erp-btn-quiet"
                >
                  Cancel
                </button>

                <button
                    type="button"
                    disabled={deleteLoading}
                    onClick={handleDeleteDesignation}
                    data-shortcut="confirm"
                    className="h-[30px] bg-red-600 text-white px-4 rounded-sm text-[13px] font-medium hover:bg-red-700 disabled:opacity-60"
                >
                  {deleteLoading ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
        <AddLocationModal
            open={openLocationModal}
            onOpenChange={setOpenLocationModal}
            projectCode={projectCode}
            projectData={projectData}
        />
      </HeaderWrapper>
  );
}