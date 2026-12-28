"use client";

import { useState, useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { resolveTcodeForUser } from "@/lib/shortcuts";
import { useShortcuts } from "@/components/shortcuts/ShortcutProvider";
import Image from "next/image";
import { toast } from "sonner";
import { clearAuthCookies, setCookie } from "@/lib/cookies";
import { HR_HOME, hasPayroll, isHrLogin } from "@/lib/hrLogin";
import { getCookie } from "@/lib/cookies";
import {
  getLocalStorage,
  setLocalStorage,
  clearLocalStorage,
} from "@/lib/localStorage";
import SearchableSelect from "@/components/common/SearchableSelect";
import { apiRequest } from "@/lib/apiClient";
import { API_ENDPOINTS } from "@/config/api.config";
import { User, LogOut, Camera, Keyboard, Search, UserCircle, BookOpen } from "lucide-react";
import ProfilePictureUploadModal from "@/components/common/ProfilePictureUploadModal";
import AuthImage from "@/components/common/AuthImage";
import { userFileUrl } from "@/lib/userFiles";
import { useComm } from "@/context/CommContext";
import { ROLE, roleMap } from "@/config/role.config";
import RebackRequestsNavButton from "@/components/layout/RebackRequestsNavButton";
import ProjectSelectPopup from "@/components/common/ProjectSelectPopup";
import { sidebarConfig } from "@/config/sidebar.config";
import { getFirstAllowedPage } from "@/helper/getFirstAllowedPage";
import { isPathAllowed } from "@/lib/projectSelect";
import SeasonControls from "@/components/season/SeasonControls";
import SeasonGreeting from "@/components/season/SeasonGreeting";
import { EventNavControls, EventNavFlags } from "@/components/season/EventNav";
import { setPerson } from "@/lib/eventDay";
import { logoutHeaders } from "@/lib/masterId";

function NavTooltip({ label, children }) {
  return (
    <div className="relative group flex items-center justify-center">
      {children}
      {/* not laid out until hover / focus, so a label under a right-hand icon can
          never make the page wider than a narrow window */}
      <div className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-[9999]
        hidden group-hover:block group-focus-within:block">
        <div className="bg-[#1e2a3a] text-white text-[11px] font-medium px-2.5 py-1.5 rounded-md
          whitespace-nowrap shadow-lg border border-[#2d3d52]">
          {label}
        </div>
        {/* Arrow */}
        <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-[#1e2a3a]" />
      </div>
    </div>
  );
}

export default function AppNavbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [tcode, setTcode] = useState("");
  const { openPalette, openHelp, openGuide } = useShortcuts();
  // const [showProjectSelect, setShowProjectSelect] = useState(false);
  // const [projectList, setProjectList] = useState([]);
  // const [loadingProjects, setLoadingProjects] = useState(false);
  // const projectRef = useRef(null);
  const profileRef = useRef(null);
  const [showProfile, setShowProfile] = useState(false);
  // "Project List" icon: the project picker opens right here (no trip to Home)
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerProjects, setPickerProjects] = useState([]);
  const [pickerLoading, setPickerLoading] = useState(false);
  const [showPhotoUpload, setShowPhotoUpload] = useState(false);
  const [profilePic, setProfilePic] = useState("");

  // Logged-in user's profile picture for the avatar; refreshed after uploads
  useEffect(() => {
    let alive = true;
    const loadMe = async () => {
      try {
        const res = await apiRequest({ url: API_ENDPOINTS.ME });
        const me = res?.data?.[0];
        setPerson(me); // birthday and gender, for the event days
        if (alive) setProfilePic(userFileUrl(me?.id, "profile", me?.profilePicture));
      } catch {
        // avatar falls back to the default icon
      }
    };
    loadMe();
    window.addEventListener("erp:profile-updated", loadMe);
    return () => {
      alive = false;
      window.removeEventListener("erp:profile-updated", loadMe);
    };
  }, []);
  // CommProvider is always an ancestor in the protected layout — safe to call here
  const comm = useComm();

  // Lazy initialisers read localStorage/cookies once on client mount — no effect needed
  const [projectInfo] = useState(() => {
    try {
      const stored = getLocalStorage("projectInfo");
      if (stored) return typeof stored === "string" ? JSON.parse(stored) : stored;
    } catch {}
    return { projectId: "", projectCode: "", clientName: "", projectName: "" };
  });

  const [hrLogin] = useState(isHrLogin);

  const [username] = useState(() => {
    try { return getLocalStorage("userName") || ""; } catch { return ""; }
  });

  const [role] = useState(() => {
    try {
      const storedRole = getCookie("role") || "";
      return roleMap[storedRole] || storedRole;
    } catch { return ""; }
  });

  // Attach listener only when dropdown is open — avoids stale closure with []
  useEffect(() => {
    if (!showProfile) return;

    const handleOutsideClick = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setShowProfile(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [showProfile]);

  // T-code: two-letter page code + 01 (list) or 02 (new entry), e.g. IN01 / IN02.
  // Codes are in config/tcode.config.js; access follows the user's permissions.
  const handleTCodeNavigate = () => {
    if (!tcode.trim()) return;
    const result = resolveTcodeForUser(tcode);
    if (result.error) {
      toast.error(result.error);
      return;
    }
    router.push(result.path);
    setTcode("");
  };

  // const fetchProjects = async () => {
  //   try {
  //     setLoadingProjects(true);

  //     const res = await apiRequest({
  //       url: API_ENDPOINTS.SETTINGS.GET_ALL_PROJECTS,
  //     });

  //     setProjectList(res.data || []);
  //   } catch (err) {
  //     toast.error(err.message || "Failed to fetch projects");
  //   } finally {
  //     setLoadingProjects(false);
  //   }
  // };

  // const handleProjectSelect = (value, item) => {
  //   const projectData = {
  //     projectId: item.id,
  //     projectCode: item.projectCode,
  //     projectName: item.projectName,
  //     clientName: item.clientName,
  //   };

  //   setProjectInfo(projectData);

  //   setLocalStorage("projectInfo", JSON.stringify(projectData));

  //   setShowProjectSelect(false);

  //   toast.success("Project Selected");
  // };

  const handleLogout = async () => {
    // Save current path so user role can return after re-login + project select
    if (role === roleMap.user && !hrLogin && pathname && pathname !== "/" && pathname !== "/login") {
      sessionStorage.setItem("returnTo", pathname);
    }
    try {
      await apiRequest({
        url: API_ENDPOINTS.LOGOUT,
        method: "POST",
        headers: logoutHeaders(),
      });
    } catch {
      // Proceed with local logout even if backend call fails
    }
    clearAuthCookies();
    clearLocalStorage();
    toast.success("Logged out successfully");
    router.push("/login");
  };

  const openProjectPicker = async () => {
    setPickerOpen(true);
    setPickerLoading(true);
    try {
      const res = await apiRequest({ url: API_ENDPOINTS.SETTINGS.GET_ALL_PROJECTS });
      setPickerProjects(res?.data || []);
    } catch (err) {
      toast.error(err?.message || "Failed to fetch projects");
    } finally {
      setPickerLoading(false);
    }
  };

  // new project chosen: stay on this page if the new project allows it, else its first page.
  // A full load so the navbar, sidebar and every page pick up the new project.
  const onProjectPicked = (permissions) => {
    const here = pathname || "/";
    // pages no sidebar item guards (My Profile, Drive, …) need no project permission: stay there
    const guarded = (items) => items.some((it) =>
      (it.path && (here === it.path || here.startsWith(it.path + "/"))) || (it.children && guarded(it.children)));
    const target = !guarded(sidebarConfig) || isPathAllowed(here, permissions, sidebarConfig)
      ? here
      : getFirstAllowedPage(sidebarConfig, permissions) || "/task-management/todo";
    window.location.assign(target);
  };

  return (
    <div data-season-navbar className="relative w-full border border-[#c4d1df] bg-[#efefef]">
      {/* TOP SECTION */}
      <div className="flex flex-col lg:flex-row justify-between px-4 lg:px-6 pt-2 gap-4 mb-3.5">
        {/* LEFT */}
        <div className="flex flex-col">
          {/* Branding */}
          <div className="leading-tight">
            <Image
              src="/assets/brand/edox-wordmark.png"
              alt="Edox"
              width={1136}
              height={344}
              priority
              className="h-[30px] lg:h-[32px] w-auto"
            />

            <div className="mt-0.5 text-[15px] lg:text-[18px] font-bold">
              Company: Dishaan Hi-tech (India) Pvt. Ltd.
            </div>
          </div>

          <div className="mt-2 h-[1px] w-full lg:w-130 bg-[#b8c7da]" />

          {/* ICONS + TCODE */}
          <div className="mt-4 flex items-center flex-wrap gap-4">
            {/* LEFT ICONS */}
            <div className="flex items-center gap-2 h-[32px]">
              <NavTooltip label="Dashboard">
                <button
                  className="cursor-pointer"
                  onClick={() => router.push(hrLogin ? HR_HOME : "/dashboard")}
                >
                  <Image
                    src="/assets/icons/computer-monitor.png"
                    alt="Dashboard"
                    width={32}
                    height={32}
                  />
                </button>
              </NavTooltip>

              {!hrLogin && <>
              <NavTooltip label="Master">
                <button
                  className="cursor-pointer"
                  onClick={() => router.push("/master/ledger-code")}
                >
                  <Image
                    src="/assets/icons/database.png"
                    alt="Master Data"
                    width={32}
                    height={32}
                  />
                </button>
              </NavTooltip>

              <NavTooltip label="Settings">
                <button
                  className="cursor-pointer"
                  onClick={() => {
                    if (role === roleMap.super_admin) {
                      router.push("/settings/company-details");
                    }
                  }}
                >
                  <Image
                    src="/assets/icons/settings.png"
                    alt="Settings"
                    width={32}
                    height={32}
                  />
                </button>
              </NavTooltip>

              <NavTooltip label="Project List">
                <button
                  className="cursor-pointer flex items-center justify-center h-[32px]"
                  onClick={() => { if (role === roleMap.user) openProjectPicker(); }}
                >
                  <Image
                    src="/assets/icons/project-list.png"
                    alt="Project List"
                    width={32}
                    height={32}
                  />
                </button>
              </NavTooltip>
              </>}
            </div>

            {/* SPACE BETWEEN ICONS AND TCODE */}
            <div className="flex flex-wrap items-center gap-2 md:ml-20 md:shrink-0 md:flex-nowrap lg:ml-40 xl:ml-64">
              <span className="text-sm">T. Code</span>

              <input
                value={tcode}
                onChange={(e) => setTcode(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleTCodeNavigate();
                }}
                data-shortcut-focus="tcode"
                title="Type a page code and press Enter — e.g. IN01 = Indent list, IN02 = new Indent (Ctrl+/)"
                maxLength={4}
                autoComplete="off"
                spellCheck={false}
                className="h-6 w-25 border border-[#d5b7a2] bg-[#eef0a7] px-2 text-sm uppercase outline-none"
              />

              <button onClick={handleTCodeNavigate} className="cursor-pointer">
                <Image
                  src="/assets/icons/green-right-arrow.png"
                  alt=""
                  width={28}
                  height={28}
                />
              </button>

              {/* search box (Ctrl+K) and shortcut list (?) */}
              <NavTooltip label="Search pages & documents (Ctrl+K)">
                <button
                  type="button"
                  onClick={openPalette}
                  aria-label="Search pages and documents"
                  className="ml-2 flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border border-[#b8c7da] bg-white text-[#144664] hover:bg-[#eef4fa]"
                >
                  <Search size={16} />
                </button>
              </NavTooltip>
              <NavTooltip label="Guide for this page (F1)">
                <button
                  type="button"
                  onClick={openGuide}
                  aria-label="Guide for this page"
                  data-guide-button
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border border-[#b8c7da] bg-white text-[#144664] hover:bg-[#eef4fa]"
                >
                  <BookOpen size={16} />
                </button>
              </NavTooltip>
              <NavTooltip label="Keyboard shortcuts (?)">
                <button
                  type="button"
                  onClick={openHelp}
                  aria-label="Keyboard shortcuts"
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border border-[#b8c7da] bg-white text-[#144664] hover:bg-[#eef4fa]"
                >
                  <Keyboard size={16} />
                </button>
              </NavTooltip>
              <RebackRequestsNavButton Tip={NavTooltip} />
              {/* December / January: Christmas dark theme + snow */}
              <SeasonControls Tip={NavTooltip} inNavbar />
              {/* event days: the day's theme on / off (config/events.config.js) */}
              <EventNavControls Tip={NavTooltip} />
            </div>
          </div>
        </div>
        {/* RIGHT */}
        <div className="w-full lg:w-150 flex justify-between items-start gap-4">
          {/* PROJECT INFO */}
          <div className="text-[13px] lg:text-[14px] space-y-0.5">
            {hrLogin ? (
              <div className="flex items-center leading-none">
                <span className="min-w-[110px] lg:min-w-[130px] font-bold">Logged in as</span>
                <span className="mr-2">:</span>
                <span className="font-bold text-red-600">HR{hasPayroll() ? " + Payroll" : ""} (all projects)</span>
              </div>
            ) : <>
            <div className="flex items-center leading-none">
              <span className="min-w-27.5 lg:min-w-32.5 font-bold">
                Project Code
              </span>

              <span className="mr-2">:</span>

              <span className="font-bold break-words">
                {projectInfo.projectCode || "-"}
              </span>
            </div>

            <div className="flex items-center leading-none">
              <span className="min-w-[110px] lg:min-w-[130px] font-bold">
                Client Name
              </span>

              <span className="mr-2">:</span>

              <span className="font-bold text-red-600 break-words">
                {projectInfo.clientName || "-"}
              </span>
            </div>

            <div className="flex items-center leading-none">
              <span className="min-w-[110px] lg:min-w-[130px] font-bold">
                Project Name
              </span>

              <span className="mr-2">:</span>

              <span className="break-words">
                {projectInfo.projectName || "-"}
              </span>
            </div>
            </>}

            <div className="flex items-center leading-none">
              <span className="min-w-[110px] lg:min-w-[130px] font-bold">
                User
              </span>

              <span className="mr-2">:</span>

              <span className="wrap-break-words">{username || "-"}</span>
            </div>
          </div>

          {/* PROFILE */}
          <div ref={profileRef} className="relative shrink-0">
            <button
              onClick={() => setShowProfile((prev) => !prev)}
              className="
        h-10
        w-10
        rounded-full
        bg-[#d6e6f2]
        border
        border-[#8f8f8f]
        flex
        items-center
        justify-center
        hover:bg-[#c6d9e8]
        transition
        cursor-pointer
        overflow-hidden
      "
            >
              <AuthImage
                src={profilePic}
                alt={username || "Profile"}
                className="h-full w-full object-cover"
                fallback={<User size={20} />}
              />
            </button>
            {/* Online indicator */}
            <span className="absolute bottom-0.5 right-0.5 w-3 h-3 bg-emerald-500 rounded-full
              border-2 border-white" title="Online" />

            {showProfile && (
              <div
                className="
          absolute
          right-0
          top-12
          w-[220px]
          bg-white
          border
          border-gray-200
          rounded-lg
          shadow-lg
          overflow-hidden
          z-50
        "
              >
                {/* TOP */}
                <div className="px-4 py-3 border-b bg-gray-50">
                  <div className="text-[14px] font-semibold">
                    {username || "User"}
                  </div>

                  <div className="text-[12px] text-gray-500 mt-0.5">
                    {role || "-"}
                  </div>
                </div>

                {/* MY PROFILE — own details, tasks, follow-ups, performance */}
                <button
                  onClick={() => {
                    setShowProfile(false);
                    router.push("/my-profile");
                  }}
                  className="w-full flex items-center gap-2 px-4 py-3 text-left border-b hover:bg-gray-50 transition cursor-pointer"
                >
                  <UserCircle size={16} className="text-gray-700" />
                  <span className="text-[13px] text-gray-700 font-medium">
                    My Profile
                  </span>
                </button>

                {/* UPLOAD PROFILE PHOTO */}
                <button
                  onClick={() => {
                    setShowProfile(false);
                    setShowPhotoUpload(true);
                  }}
                  className="w-full flex items-center gap-2 px-4 py-3 text-left border-b hover:bg-gray-50 transition cursor-pointer"
                >
                  <Camera size={16} className="text-gray-700" />
                  <span className="text-[13px] text-gray-700 font-medium">
                    Upload Photo
                  </span>
                </button>

                {/* LOGOUT */}
                <button
                  onClick={handleLogout}
                  className="
            w-full
            flex
            items-center
            gap-2
            px-4
            py-3
            text-left
            bg-red-50
            hover:bg-red-100
            transition
            cursor-pointer
          "
                >
                  <LogOut size={16} className="text-red-600" />

                  <span className="text-[13px] text-red-600 font-medium">
                    Logout
                  </span>
                </button>
              </div>
            )}
            <ProfilePictureUploadModal
              open={showPhotoUpload}
              onOpenChange={setShowPhotoUpload}
            />
          </div>
        </div>
      </div>

      <ProjectSelectPopup
        open={pickerOpen}
        projectList={pickerProjects}
        loadingProjects={pickerLoading}
        onSuccess={onProjectPicked}
        onClose={() => setPickerOpen(false)}
      />

      {/* 24 and 25 December: greeting hanging under the bar */}
      <SeasonGreeting inNavbar />
      <EventNavFlags />

      {/* BOTTOM */}
    </div>
  );
}
