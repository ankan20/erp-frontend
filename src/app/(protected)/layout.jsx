
"use client";

import ProtectedLayoutAuth from "@/components/common/ProtectedLayoutAuth";
import AppNavbar from "@/components/layout/AppNavbar";
import AppSidebar from "@/components/layout/AppSidebar";
import { NavigationHistoryProvider } from "@/context/NavigationHistoryContext";
import CommFab from "@/components/communication/CommFab";
import ChatFloat from "@/components/communication/ChatFloat";
import QuickTaskFab from "@/components/mis/QuickTaskFab";
import TaskClockGuard from "@/components/mis/TaskClockGuard";
import TaskAlerts from "@/components/mis/task/TaskAlerts";
// CommProvider + CallPopup live in the root layout (CommRoot) so calls survive navigation
import { isVisiting } from "@/lib/masterId";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import SplitWorkspace from "@/components/split-view/SplitWorkspace";
import PaneBridge from "@/components/split-view/PaneBridge";
import DataSyncBoundary from "@/components/split-view/DataSyncBoundary";
import { useIsInsidePane } from "@/components/split-view/splitStore";
import { RecordMetaProvider } from "@/context/RecordMetaContext";
import RecordMeta from "@/components/common/RecordMeta";
import ShortcutProvider from "@/components/shortcuts/ShortcutProvider";
import NoticePopup from "@/components/hr/notices/NoticePopup";
import AutoCapitalize from "@/components/common/AutoCapitalize";
import FormKeyboard from "@/components/shortcuts/FormKeyboard";

// Open or closed belongs to the menu alone: kept in the layout, every click on it drew the top bar, the chat and
// everything else around the page again. Remembered here while the project home ("/") shows no menu.
let menuCollapsed = true;
function SideMenu() {
  const [collapsed, setCollapsed] = useState(menuCollapsed);
  const change = (next) => { menuCollapsed = next; setCollapsed(next); };
  return (
    <div
      className={`
        ${collapsed ? "w-[50px]" : "w-[240px]"}
        transition-all duration-300
        h-full
      `}
    >
      <AppSidebar collapsed={collapsed} setCollapsed={change} />
    </div>
  );
}

export default function ProtectedLayout({ children }) {
  const pathname = usePathname();
  const isHome = pathname === "/";
  // inside a split window only the page is shown (no navbar / sidebar)
  const inPane = useIsInsidePane();

  return (
    <RecordMetaProvider>
    <NavigationHistoryProvider>
    <ProtectedLayoutAuth>
      {/* keyboard shortcuts, Ctrl+K search box, shortcut help (see /shortcuts) */}
      <ShortcutProvider>
      <>
        <div className="h-screen flex flex-col bg-[#f5f5f5]">

          {/* NAVBAR (AUTO HEIGHT) */}
          {!inPane && (
            <div data-app-top className="w-full bg-white z-50" data-enter="native">
              <AppNavbar />
            </div>
          )}

          {/* BELOW NAVBAR */}
          <div className="flex flex-1 overflow-hidden">

            {/* SIDEBAR */}
            {!isHome && !inPane && <SideMenu />}

            {/* MAIN CONTENT (+ split view windows when opened; off inside a window) */}
            <SplitWorkspace disabled={inPane}>
              {/* live update when data changes in another window / tab */}
              <DataSyncBoundary>{children}</DataSyncBoundary>
            </SplitWorkspace>

          </div>
        </div>

        {/* ── Communication overlays (global, always on top) ── */}
        {!inPane && <CommFab />}
        {!inPane && <ChatFloat />}
        {/* MIS quick tasks — bottom-right, above the audit badge */}
        {!inPane && <QuickTaskFab />}
        {/* task clock vs working hours: overtime question + end-of-day reminder */}
        {!inPane && <TaskClockGuard />}
        {!inPane && !isVisiting() && <TaskAlerts />}
        {/* new HR circulars and notices, until read */}
        {!inPane && !isVisiting() && <NoticePopup />}
        {inPane && (
          <Suspense fallback={null}>
            <PaneBridge />
          </Suspense>
        )}
      </>
      {/* first letter capital while typing, in every free-text box (see AutoCapitalize) */}
      <AutoCapitalize />
      {/* Enter to next field, Excel-style item tables, date keys (see FormKeyboard / erp-grid) */}
      <FormKeyboard />
      {/* audit badge — fixed bottom-right, shows on hover */}
      <RecordMeta />
      </ShortcutProvider>
    </ProtectedLayoutAuth>
    </NavigationHistoryProvider>
    </RecordMetaProvider>
  );
}