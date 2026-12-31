"use client";

import { useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { sidebarConfig } from "@/config/sidebar.config";
import { ChevronRight, ChevronDown, Menu } from "lucide-react";
import { getCookie } from "@/lib/cookies";
import { ROLE } from "@/config/role.config";
import { isHrLogin } from "@/lib/hrLogin";
import { useIssueTrackerStatus } from "@/lib/issueTrackerStatus";
import { useRegisterStatus } from "@/lib/documentRegister";
import { canOpenRoute } from "@/lib/routeAccess";
import { activeMenuPath, hasActiveItem, isActiveItem } from "@/lib/menuMatch";

/** onNavigate: called when a page is chosen (the phone drawer closes). */
export default function AppSidebar({ collapsed, setCollapsed, onNavigate }) {
  const pathname = usePathname();
  const activePath = activeMenuPath(sidebarConfig, pathname);
  const router = useRouter();
  const [manualOpen, setManualOpen] = useState({});
  const [prevPathname, setPrevPathname] = useState(pathname);

  // React-idiomatic way to reset state on prop/context change (no useEffect needed)
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setManualOpen({});
  }

  // --- Collapsed flyout state ---
  const [flyout, setFlyout] = useState(null);
  const [subFlyout, setSubFlyout] = useState(null);
  const [subSubFlyout, setSubSubFlyout] = useState(null); // level 3 flyout

  const flyoutTimer = useRef(null);
  const subFlyoutTimer = useRef(null);
  const subSubFlyoutTimer = useRef(null);

  // ─── ALL EXISTING LOGIC BELOW — UNCHANGED 

  // only the closest menu entry is active, see lib/menuMatch
  const hasActiveChild = (item) => hasActiveItem(item, activePath);

  const isMenuOpen = (key, item) => {
    if (manualOpen[key] !== undefined) return manualOpen[key];
    return hasActiveChild(item);
  };

  const toggleMenu = (key, level) => {
    setManualOpen((prev) => {
      const updated = { ...prev };
      if (level === 0) {
        visibleConfig.forEach((item) => {
          updated[`-${item.title}`] = false;
        });
        updated[key] = !isMenuOpen(key);
      } else {
        const parentKey = key.split("-").slice(0, -1).join("-");
        Object.keys(updated).forEach((k) => {
          const sameParent =
            k.startsWith(parentKey) &&
            k.split("-").length === key.split("-").length;
          if (sameParent) updated[k] = false;
        });
        updated[key] = !isMenuOpen(key);
      }
      return updated;
    });
  };

  // Colours: each has its normal value here; a theme (Christmas, event days) sets the --menu-* variables
  const getBgColor = (level, isParentActive, isChildActive) => {
    if (collapsed) return "";
    if (isChildActive) return "bg-[var(--menu-on,var(--color-yellow-400))] text-[var(--menu-on-ink,inherit)]";
    if (level === 0 && isParentActive) return "bg-[var(--menu-0-on,#5f8f3a)] text-[var(--menu-0-on-ink,inherit)]";
    if (level === 0) return "bg-[var(--menu-0,#9fbc83)]";
    if (level === 1) return "bg-[var(--menu-1,#4f86b9)]";
    if (level === 2) return "bg-[var(--menu-2,#a9bdd1)]";
    return "bg-[var(--menu-3,#c9d9e8)]"; // level 3+ — lighter shade so nested items differ visually
  };

  // Role-based sidebar filtering
  const role = getCookie("role"); // raw cookie value e.g. "super_admin"
  const issueTracker = useIssueTrackerStatus();
  const onMaster = pathname.startsWith("/master");
  const showIssues = !!issueTracker?.showMenu;
  const showRegister = !!useRegisterStatus()?.showMenu;
  // the permission list as stored: a cheap way to see that it changed (project switch) without decoding it
  const permissionText = typeof window === "undefined" ? "" : localStorage.getItem("permissions");

  // Built once, not on every hover and click: it checks the permissions of every entry.
  const { visibleConfig, menuConfig } = useMemo(() => {
    // Permission-only entries (permissionOnly: true) exist just for the
    // permission grid — never render them as menu items.
    const stripPermissionOnly = (items) =>
      (items || [])
        .filter((it) => it && !it.permissionOnly)
        .map((it) => (it.children ? { ...it, children: stripPermissionOnly(it.children) } : it));

    const visibleConfig = stripPermissionOnly(sidebarConfig).filter((item) => {
      if (isHrLogin()) return item.key === "hr"; // logged in as HR: HRMS only
      // Issues & Requests: own access list + kill switch, decided by the backend
      if (item.issueTracker) return showIssues;
      if (item.documentRegister) return showRegister; // own access lists, decided by the backend
      if (role === ROLE.SUPER_ADMIN) {
        if (item.title === "Settings") return true;
        if (item.title === "MIS") return true; // super admin sees / edits everyone's tasks
        if (item.title === "Master") return onMaster;
        return false;
      }
      if (role === ROLE.ADMIN) return item.title === "Master";
      if (role === ROLE.ADMIN2) return item.key === "hr"; // only Organization Structure, see canOpenRoute
      // General user: Resources etc., plus Master only when on a /master/* page
      if (item.title === "Settings") return false;
      if (item.title === "Master") return onMaster;
      return true;
    });

    // HRMS: show only what this user may open (self-service pages for everyone, the rest by permission),
    // so a general user sees just HR Dashboard / Attendance / Leave. Empty groups are dropped.
    const keepAllowed = (items) =>
      (items || []).reduce((acc, it) => {
        if (it.children) {
          const kids = keepAllowed(it.children);
          if (kids.length) acc.push({ ...it, children: kids });
        } else if (!it.path || canOpenRoute(it.path).allowed) {
          acc.push(it);
        }
        return acc;
      }, []);
    const menu = visibleConfig
      .map((item) => (item.key === "hr" ? { ...item, children: keepAllowed(item.children) } : item))
      .filter((item) => !item.children || item.children.length);
    return { visibleConfig, menuConfig: menu };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- permissionText is what keepAllowed reads
  }, [role, onMaster, showIssues, showRegister, permissionText]);

  const renderItems = (items, level = 0, parentKey = "") => {
    if (!items) return null;
    return items.map((item, index) => {
      if (!item) return null;
      const key = level === 0 ? `-${item.title}` : `${parentKey}-${index}`;
      const hasChildren = item.children && Array.isArray(item.children);
      const open = isMenuOpen(key, item);
      const isParentActive = hasActiveChild(item);
      const isChildActive = isActiveItem(item, activePath);
      const isLastLevel = !item.children || item.children.length === 0;

      return (
        <div key={key}>
          <div
            onClick={() => {
              if (hasChildren) {
                toggleMenu(key, level);
              } else if (item.path) {
                router.push(item.path);
                onNavigate?.();
              }
            }}
            className={`flex items-center justify-between cursor-pointer px-3 py-2 border-b-2 border-[var(--menu-line,var(--border))]
              ${getBgColor(level, isParentActive, isChildActive)}
              ${isLastLevel ? "hover:bg-[var(--menu-on,var(--color-yellow-400))] hover:text-[var(--menu-on-ink,inherit)]" : "hover:brightness-95"} transition-colors duration-150`}
            style={{ paddingLeft: `${12 + level * 20}px` }}
          >
            {!collapsed && (
              <>
                <div className="flex items-center gap-2">
                  {level === 0 && item.icon && <item.icon size={16} />}
                  <span className="text-sm font-medium">{item.title}</span>
                </div>
                {hasChildren && (
                  <span>
                    {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  </span>
                )}
              </>
            )}
          </div>
          {hasChildren && open && !collapsed && (
            <div className="menu-group-in border-l border-gray-300 ml-2">
              {renderItems(item.children, level + 1, key)}
            </div>
          )}
        </div>
      );
    });
  };

  // ─── COLLAPSED FLYOUT PLACEMENT ──────────────────────────────────────────────
  // A flyout is fixed-positioned at the hovered row's top. On a short viewport, or
  // when the row sits low, a long list used to run past the bottom of the screen
  // and get clipped — with no way to reach the hidden items. So: slide the panel
  // up until it fits, and cap its height so anything still too tall scrolls.
  const VIEWPORT_MARGIN = 8;
  const ROW_HEIGHT      = 37; // px-3 py-2 + text-sm + 1px divider
  const HEADER_HEIGHT   = 33; // uppercase title strip

  const placeFlyout = (anchorTop, itemCount = 0) => {
    const estimated = HEADER_HEIGHT + itemCount * ROW_HEIGHT;
    const roomTotal = window.innerHeight - VIEWPORT_MARGIN * 2;
    const height    = Math.min(estimated, roomTotal);
    const top       = Math.max(
      VIEWPORT_MARGIN,
      Math.min(anchorTop, window.innerHeight - height - VIEWPORT_MARGIN),
    );
    // Height estimates can be a little off; maxHeight + inner scroll absorbs it
    return { top, maxHeight: window.innerHeight - top - VIEWPORT_MARGIN };
  };

  // ─── COLLAPSED FLYOUT HANDLERS ───────────────────────────────────────────────

  // Open flyout when icon row is hovered
  const handleIconEnter = (e, item, index) => {
    clearTimeout(flyoutTimer.current);
    const rect = e.currentTarget.getBoundingClientRect();
    setFlyout({ index, item, ...placeFlyout(rect.top, item.children?.length) });
    setSubFlyout(null); // reset sub-flyout when switching modules
  };

  // Delayed close — gives time for mouse to reach the flyout panel
  const handleIconLeave = () => {
    flyoutTimer.current = setTimeout(() => {
      setFlyout(null);
      setSubFlyout(null);
    }, 120);
  };

  // Cancel close when mouse enters the flyout panel
  const handleFlyoutEnter = () => {
    clearTimeout(flyoutTimer.current);
  };

  // Close flyout when mouse fully leaves the flyout panel
  const handleFlyoutLeave = () => {
    flyoutTimer.current = setTimeout(() => {
      setFlyout(null);
      setSubFlyout(null);
    }, 120);
  };

  // Open sub-flyout when a group child (has children) is hovered inside flyout
  const handleChildGroupEnter = (e, child) => {
    clearTimeout(subFlyoutTimer.current);
    clearTimeout(flyoutTimer.current);
    const rect = e.currentTarget.getBoundingClientRect();
    const PANEL_WIDTH = 200;
    const left =
      rect.right + PANEL_WIDTH > window.innerWidth
        ? Math.max(0, rect.right - PANEL_WIDTH) // slide left from right edge, not from left edge
        : rect.right;
    setSubFlyout({
      ...placeFlyout(rect.top, child.children?.length),
      left,
      title: child.title,
      children: child.children,
    });
  };

  // Delayed sub-flyout close
  const handleChildGroupLeave = () => {
    subFlyoutTimer.current = setTimeout(() => setSubFlyout(null), 120);
  };

  // Cancel sub-flyout close when mouse enters it
  const handleSubFlyoutEnter = () => {
    clearTimeout(subFlyoutTimer.current);
    clearTimeout(flyoutTimer.current);
  };

  const handleSubFlyoutLeave = () => {
    subFlyoutTimer.current = setTimeout(() => setSubFlyout(null), 120);
    flyoutTimer.current = setTimeout(() => {
      setFlyout(null);
      setSubFlyout(null);
      setSubSubFlyout(null);
    }, 120);
  };

  // ─── SUB-SUB FLYOUT HANDLERS (level 3) ───────────────────────────────────

  // Open level-3 flyout when a nested item in subFlyout is hovered
  const handleSubChildGroupEnter = (e, child) => {
    clearTimeout(subSubFlyoutTimer.current);
    clearTimeout(subFlyoutTimer.current);
    clearTimeout(flyoutTimer.current);
    const rect = e.currentTarget.getBoundingClientRect();
    const PANEL_WIDTH = 190;
    const left =
      rect.right + PANEL_WIDTH > window.innerWidth
        ? Math.max(0, rect.right - PANEL_WIDTH)
        : rect.right;
    setSubSubFlyout({
      ...placeFlyout(rect.top, child.children?.length),
      left,
      title: child.title,
      children: child.children,
    });
  };

  const handleSubChildGroupLeave = () => {
    subSubFlyoutTimer.current = setTimeout(() => setSubSubFlyout(null), 120);
  };

  const handleSubSubFlyoutEnter = () => {
    clearTimeout(subSubFlyoutTimer.current);
    clearTimeout(subFlyoutTimer.current);
    clearTimeout(flyoutTimer.current);
  };

  const handleSubSubFlyoutLeave = () => {
    subSubFlyoutTimer.current = setTimeout(() => setSubSubFlyout(null), 120);
    subFlyoutTimer.current = setTimeout(() => setSubFlyout(null), 120);
    flyoutTimer.current = setTimeout(() => {
      setFlyout(null);
      setSubFlyout(null);
      setSubSubFlyout(null);
    }, 120);
  };

  // Navigate and close all flyouts
  const handleNavigate = (path) => {
    router.push(path);
    setFlyout(null);
    setSubFlyout(null);
    setSubSubFlyout(null);
  };

  // ─── FLYOUT PANEL (level 1) — floats to the right of the icon rail ──────────
  const renderFlyout = () => {
    if (!flyout) return null;
    const { item, top, maxHeight } = flyout;

    return (
      <div
        // Fixed so it floats over page content regardless of layout
        style={{ position: "fixed", top, left: 50, zIndex: 9999, maxHeight }}
        onMouseEnter={handleFlyoutEnter}
        onMouseLeave={handleFlyoutLeave}
        // CHANGED: glass effect — backdrop blur + light blue tint + rounded corners
        className="
          w-[210px]
          rounded-r-xl
          overflow-hidden
          flex flex-col
          select-none
          shadow-xl
          border border-white/40
          bg-[var(--menu-pop,color-mix(in_oklab,var(--color-sky-100)_70%,transparent))]
          menu-glass backdrop-blur-md
        "
      >
        {/* Module title header — glass tinted */}
        <div className="shrink-0 px-3 py-2 text-xs font-semibold text-[var(--menu-pop-ink,var(--color-sky-800))] uppercase tracking-wide bg-[var(--menu-pop-head,color-mix(in_oklab,var(--color-sky-200)_60%,transparent))] border-b border-white/30">
          {item.title}
        </div>

        {/* Children list — scrolls only when the list is taller than the screen */}
        <div className="overflow-y-auto overscroll-contain">
        {item.children?.map((child, ci) => {
          const hasNested = child.children && child.children.length > 0;
          const childActive = hasActiveChild(child);

          return (
            <div
              key={ci}
              onMouseEnter={hasNested ? (e) => handleChildGroupEnter(e, child) : undefined}
              onMouseLeave={hasNested ? handleChildGroupLeave : undefined}
              onClick={!hasNested && child.path ? () => handleNavigate(child.path) : undefined}
              className={`
                flex items-center justify-between
                px-3 py-2
                text-sm
                cursor-pointer
                border-b border-white/20 last:border-b-0
                transition-colors duration-100
                ${childActive ? "bg-[var(--menu-on-soft,color-mix(in_oklab,var(--color-yellow-400)_80%,transparent))] font-medium text-[var(--menu-on-ink,var(--color-yellow-900))]" : "text-[var(--menu-pop-ink,var(--color-sky-900))] hover:bg-[var(--menu-pop-hover,color-mix(in_oklab,var(--color-sky-300)_50%,transparent))]"}
              `}
            >
              <span className="truncate">{child.title}</span>
              {/* Show arrow if group has nested children */}
              {hasNested && <ChevronRight size={14} className="text-sky-500 shrink-0" />}
            </div>
          );
        })}
        </div>
      </div>
    );
  };

  // ─── SUB-FLYOUT PANEL (level 2) ─────────────────────────────────────────────
  const renderSubFlyout = () => {
    if (!subFlyout) return null;
    const { top, left, title, children, maxHeight } = subFlyout;

    return (
      <div
        style={{ position: "fixed", top, left, zIndex: 10000, maxHeight }}
        onMouseEnter={handleSubFlyoutEnter}
        onMouseLeave={handleSubFlyoutLeave}
        className="
          w-[200px]
          rounded-xl
          overflow-hidden
          flex flex-col
          select-none
          shadow-xl
          border border-white/40
          bg-[var(--menu-pop,color-mix(in_oklab,var(--color-sky-100)_70%,transparent))]
          menu-glass backdrop-blur-md
        "
      >
        <div className="shrink-0 px-3 py-2 text-xs font-semibold text-[var(--menu-pop-ink,var(--color-sky-800))] uppercase tracking-wide bg-[var(--menu-pop-head,color-mix(in_oklab,var(--color-sky-200)_60%,transparent))] border-b border-white/30">
          {title}
        </div>

        <div className="overflow-y-auto overscroll-contain">
        {children?.map((leaf, li) => {
          // FIXED: item may have further children (e.g. Order → Material Order, Service Order)
          const hasNested = leaf.children && leaf.children.length > 0;
          const leafActive = hasActiveChild(leaf);

          return (
            <div
              key={li}
              onMouseEnter={hasNested ? (e) => handleSubChildGroupEnter(e, leaf) : undefined}
              onMouseLeave={hasNested ? handleSubChildGroupLeave : undefined}
              onClick={!hasNested && leaf.path ? () => handleNavigate(leaf.path) : undefined}
              className={`
                flex items-center justify-between
                px-3 py-2
                text-sm
                cursor-pointer
                border-b border-white/20 last:border-b-0
                transition-colors duration-100
                ${leafActive ? "bg-[var(--menu-on-soft,color-mix(in_oklab,var(--color-yellow-400)_80%,transparent))] font-medium text-[var(--menu-on-ink,var(--color-yellow-900))]" : "text-[var(--menu-pop-ink,var(--color-sky-900))] hover:bg-[var(--menu-pop-hover,color-mix(in_oklab,var(--color-sky-300)_50%,transparent))]"}
              `}
            >
              <span className="truncate">{leaf.title}</span>
              {hasNested && <ChevronRight size={13} className="text-sky-500 shrink-0" />}
            </div>
          );
        })}
        </div>
      </div>
    );
  };

  // ─── SUB-SUB-FLYOUT PANEL (level 3) ─────────────────────────────────────────
  const renderSubSubFlyout = () => {
    if (!subSubFlyout) return null;
    const { top, left, title, children, maxHeight } = subSubFlyout;

    return (
      <div
        style={{ position: "fixed", top, left, zIndex: 10001, maxHeight }}
        onMouseEnter={handleSubSubFlyoutEnter}
        onMouseLeave={handleSubSubFlyoutLeave}
        className="
          w-[190px]
          rounded-xl
          overflow-hidden
          flex flex-col
          select-none
          shadow-xl
          border border-white/40
          bg-[var(--menu-pop,color-mix(in_oklab,var(--color-sky-100)_70%,transparent))]
          menu-glass backdrop-blur-md
        "
      >
        <div className="shrink-0 px-3 py-2 text-xs font-semibold text-[var(--menu-pop-ink,var(--color-sky-800))] uppercase tracking-wide bg-[var(--menu-pop-head,color-mix(in_oklab,var(--color-sky-200)_60%,transparent))] border-b border-white/30">
          {title}
        </div>

        <div className="overflow-y-auto overscroll-contain">
        {children?.map((item, i) => {
          const itemActive = hasActiveChild(item);

          return (
            <div
              key={i}
              onClick={item.path ? () => handleNavigate(item.path) : undefined}
              className={`
                px-3 py-2
                text-sm
                cursor-pointer
                border-b border-white/20 last:border-b-0
                transition-colors duration-100
                ${itemActive ? "bg-[var(--menu-on-soft,color-mix(in_oklab,var(--color-yellow-400)_80%,transparent))] font-medium text-[var(--menu-on-ink,var(--color-yellow-900))]" : "text-[var(--menu-pop-ink,var(--color-sky-900))] hover:bg-[var(--menu-pop-hover,color-mix(in_oklab,var(--color-sky-300)_50%,transparent))]"}
              `}
            >
              {item.title}
            </div>
          );
        })}
        </div>
      </div>
    );
  };

  // ─── RENDER

  return (
    <div
      data-keep-colors="menu" // themes do not repaint the menu by themselves; they set its --menu-* colours
      className={`h-full flex flex-col border-r border-[var(--menu-line,var(--border))] bg-[var(--menu-rail,#dcdcdc)] text-[var(--menu-ink,inherit)] transition-[width] duration-300 ${
        collapsed ? "w-[50px]" : "w-[240px]"
      }`}
    >
      {/* TOGGLE BUTTON — unchanged */}
      <div className="flex items-center justify-start px-2 py-2 border-b border-[var(--menu-line,var(--border))] shrink-0">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="cursor-pointer"
          data-shortcut="sidebar"
          title="Open / close menu (Alt+M)"
        >
          <Menu size={20} />
        </button>
      </div>

      {/* EXPANDED: existing renderItems — fully unchanged */}
      {!collapsed && (
        <div className="flex-1 overflow-y-auto">
          {renderItems(menuConfig)}
        </div>
      )}

      {/* COLLAPSED: icon rail — only icons, flyout on hover */}
      {collapsed && (
        <div className="flex-1 overflow-y-auto overflow-x-hidden">
          {menuConfig.map((item, index) => {
            const isModuleActive = hasActiveChild(item);

            return (
              <div
                key={index}
                onMouseEnter={(e) => handleIconEnter(e, item, index)}
                onMouseLeave={handleIconLeave}
                className={`
                  flex items-center justify-center
                  w-full h-[42px]
                  border-b-2 border-[var(--menu-line,var(--border))]
                  cursor-pointer
                  transition-colors duration-150
                  ${
                    isModuleActive
                      ? "bg-[var(--menu-0-on,#5f8f3a)] text-[var(--menu-0-on-ink,white)]"
                      : "bg-[var(--menu-0,#9fbc83)] hover:bg-[var(--menu-0-hover,#8aad6c)]"
                  }
                  ${flyout?.index === index ? "bg-[var(--menu-0-on,#5f8f3a)] text-[var(--menu-0-on-ink,white)]" : ""}
                `}
              >
                {item.icon && <item.icon size={18} />}
              </div>
            );
          })}
        </div>
      )}

      {/* FLYOUTS — rendered outside sidebar flow, fixed positioned */}
      {collapsed && renderFlyout()}
      {collapsed && renderSubFlyout()}
      {collapsed && renderSubSubFlyout()}
    </div>
  );
}
