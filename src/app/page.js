"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";

import { ROLE } from "@/config/role.config";
import { sidebarConfig } from "@/config/sidebar.config";
import { API_ENDPOINTS } from "@/config/api.config";
import { getCookie } from "@/lib/cookies";
import { getLocalStorage } from "@/lib/localStorage";
import { apiRequest } from "@/lib/apiClient";
import { isPathAllowed } from "@/lib/projectSelect";
import { getFirstAllowedPage } from "@/helper/getFirstAllowedPage";
import { toast } from "sonner";
import ProjectSelectPopup from "@/components/common/ProjectSelectPopup";

// where this browser session should go: "login" | "super" | "admin" | "pick" (null on the server)
const noSubscribe = () => () => {};
const readWhere = () => {
  if (!getLocalStorage("token")) return "login";
  const role = getCookie("role");
  if (role === ROLE.SUPER_ADMIN) return "super";
  if (role === ROLE.ADMIN) return "admin";
  return "pick";
};
const REDIRECT = { login: "/login", super: "/settings/company-details", admin: "/master/ledger-code" };

/**
 * After login. Admin and super admin go straight to their pages; everyone else picks a
 * project here (the usual project picker). The user's own dashboard is the navbar
 * Dashboard icon → /dashboard.
 */
export default function HomePage() {
  const router = useRouter();
  const where = useSyncExternalStore(noSubscribe, readWhere, () => null);
  const [projectList, setProjectList] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(true);

  useEffect(() => {
    if (where && REDIRECT[where]) { router.replace(REDIRECT[where]); return; }
    if (where !== "pick") return;
    apiRequest({ url: API_ENDPOINTS.SETTINGS.GET_ALL_PROJECTS })
      .then((res) => setProjectList(res?.data || []))
      .catch((err) => toast.error(err?.message || "Failed to fetch projects"))
      .finally(() => setLoadingProjects(false));
  }, [where, router]);

  const handleProjectSuccess = (permissions) => {
    const returnTo = sessionStorage.getItem("returnTo");
    if (returnTo) {
      sessionStorage.removeItem("returnTo");
      if (isPathAllowed(returnTo, permissions, sidebarConfig)) { router.replace(returnTo); return; }
    }
    // Self Task needs no permission, so everyone has somewhere to land
    router.replace(getFirstAllowedPage(sidebarConfig, permissions) || "/task-management/todo");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#e8eef7] to-[#f5f7fb]">
      {where === "pick" && (
        <ProjectSelectPopup open projectList={projectList} loadingProjects={loadingProjects} onSuccess={handleProjectSuccess} />
      )}
    </div>
  );
}
