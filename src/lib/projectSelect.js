// Enter a project: save it, swap in the project token (it carries that project's permissions)
// and keep the permissions for the sidebar. Used by the project picker and the Home page.
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { setLocalStorage } from "@/lib/localStorage";

export async function selectProject(item) {
  const projectData = {
    projectId: item.id,
    projectCode: item.projectCode,
    projectName: item.projectName,
    clientName: item.clientName,
  };
  setLocalStorage("projectInfo", JSON.stringify(projectData));

  const projectCode = item.projectCode || "";
  const res = await apiRequest({
    url: `${API_ENDPOINTS.GET_PROJECT_PERMISSION}/${projectCode}`,
    method: "POST",
    data: { projectCode },
  });
  const permissions = res?.data[0].permissions || {};
  // localStorage, not a cookie: the project token embeds all permissions (too big for 4 KB)
  setLocalStorage("token", res?.data[0].token);
  setLocalStorage("permissions", JSON.stringify(permissions));
  return permissions;
}

// Returns true if 'path' matches a sidebar item the user has at least VIEW/EDIT/APPROVER on
// (exact list page or a detail page under it).
export function isPathAllowed(path, permissions, sidebarConfig) {
  const check = (items) => {
    for (const item of items) {
      if (item.permissionKey && item.path) {
        const canAccess = item.selfService ||
          permissions[`${item.permissionKey}.VIEW`] ||
          permissions[`${item.permissionKey}.EDIT`] ||
          permissions[`${item.permissionKey}.APPROVER`];
        if (canAccess && (path === item.path || path.startsWith(item.path + "/"))) return true;
      }
      if (item.children && check(item.children)) return true;
    }
    return false;
  };
  return check(sidebarConfig);
}
