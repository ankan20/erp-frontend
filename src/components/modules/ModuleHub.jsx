"use client";

// What a module or group holds, as tiles: its pages first, then its groups. At /modules: all modules.
// Everything comes from the menu config, with the same access rules as the side menu.

import { useMemo } from "react";
import Link from "next/link";
import { ChevronRight, Lock, Plus } from "lucide-react";
import { sidebarConfig } from "@/config/sidebar.config";
import { getPageByPath } from "@/config/tcode.config";
import { ROLE } from "@/config/role.config";
import { getCookie } from "@/lib/cookies";
import { getLocalStorage } from "@/lib/localStorage";
import { useRegisterStatus } from "@/lib/documentRegister";
import { useIssueTrackerStatus } from "@/lib/issueTrackerStatus";
import { isModuleVisible } from "@/lib/menuAccess";
import { findHub, HUB_ROOT, hubLink, pagesIn } from "@/lib/moduleHub";
import { canOpenRoute } from "@/lib/routeAccess";

const GRID = "grid grid-cols-[repeat(auto-fill,minmax(min(100%,230px),1fr))] gap-2";
const FOCUS = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#2f6f9f]";
const TILE = "rounded-[4px] border bg-white transition-colors";

// these two show only what the person may open, as in the side menu; the others show the rest with a lock
const hidesLocked = (module) => module.key === "hr";

/** The modules this login sees and, for each page, whether it opens. Permissions are read once. */
function useAccess() {
  const showIssues = !!useIssueTrackerStatus()?.showMenu;
  const showRegister = !!useRegisterStatus()?.showMenu;
  return useMemo(() => {
    const role = getCookie("role");
    const permissions = getLocalStorage("permissions") || {};
    const everything = role === ROLE.SUPER_ADMIN || role === ROLE.ADMIN;
    const canOpen = (item) => !item.comingSoon && (everything || canOpenRoute(item.path, permissions).allowed);
    return {
      canOpen,
      modules: sidebarConfig.filter((m) => isModuleVisible(m, { role, onMaster: true, showIssues, showRegister })
        && (!hidesLocked(m) || pagesIn(m).some(canOpen))),
      canCreate: (item) => everything || !!permissions[`${item.permissionKey}.EDIT`],
    };
  }, [showIssues, showRegister]);
}

function PageTile({ item, access }) {
  const title = item.title.trim();
  if (!access.canOpen(item)) {
    return (
      <div className={`${TILE} flex min-h-[44px] items-center gap-2 border-dashed border-[#c9d3dd] px-3 py-2 text-[13px] text-[#8a97a5]`}>
        <Lock size={13} className="shrink-0" aria-hidden />
        <span className="min-w-0 flex-1">{title}</span>
        <span className="shrink-0 text-[11px]">{item.comingSoon ? "Coming soon" : "No access"}</span>
      </div>
    );
  }
  const page = getPageByPath(item.path);
  return (
    <div className={`${TILE} flex min-h-[44px] items-stretch border-[#b9cadb] hover:border-[#3b6ea5] hover:bg-[#edf4fb]`}>
      <Link href={item.path} prefetch={false}
        className={`flex min-w-0 flex-1 items-center gap-2 rounded-[4px] px-3 py-2 text-[13px] font-medium text-[#1c3a5e] ${FOCUS}`}>
        <span className="min-w-0 flex-1">{title}</span>
        {page?.code && <span title={`T. Code ${page.code}01`} className="shrink-0 text-[11px] font-normal tracking-wide text-[#6b7f94]">{page.code}01</span>}
      </Link>
      {page?.create && access.canCreate(item) && (
        <Link href={`${item.path}/new`} prefetch={false} title={`New ${title}`} aria-label={`New ${title}`}
          className={`flex w-9 shrink-0 items-center justify-center rounded-r-[4px] border-l border-[#d5e0ea] text-[#3b6ea5] hover:bg-[#3b6ea5] hover:text-white ${FOCUS}`}>
          <Plus size={15} />
        </Link>
      )}
    </div>
  );
}

function Contents({ item, access, hideLocked }) {
  const pages = item.children.filter((c) => c.path && !c.children && !c.permissionOnly && !(hideLocked && !access.canOpen(c)));
  const groups = item.children.filter((c) => c.children && pagesIn(c).some((p) => !hideLocked || access.canOpen(p)));
  return (
    <div className="space-y-4">
      {pages.length > 0 && <div className={GRID}>{pages.map((p) => <PageTile key={p.path} item={p} access={access} />)}</div>}
      {groups.map((g) => (
        <section key={g.hubPath} aria-label={g.title} className="border border-[#9ab8cc] bg-[#f7fafc]">
          <h2 className="border-b border-[#9ab8cc] bg-[#d6e4f5] text-[14px] font-bold text-[#1c3a5e]">
            <Link href={g.hubPath} prefetch={false} className={`flex items-center gap-1 px-3 py-1.5 hover:underline ${FOCUS}`}>
              {g.title}<ChevronRight size={15} aria-hidden />
            </Link>
          </h2>
          <div className="p-2.5"><Contents item={g} access={access} hideLocked={hideLocked} /></div>
        </section>
      ))}
    </div>
  );
}

function ModuleTile({ item }) {
  const Icon = item.icon;
  return (
    <Link href={hubLink(item)} prefetch={false}
      className={`${TILE} flex items-start gap-3 border-[#b9cadb] p-3 hover:border-[#3b6ea5] hover:bg-[#edf4fb] ${FOCUS}`}>
      {Icon && <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] bg-[#d6e4f5] text-[#1c3a5e]"><Icon size={18} aria-hidden /></span>}
      <span className="min-w-0">
        <span className="block text-[14px] font-semibold text-[#1c3a5e]">{item.title}</span>
        <span className="mt-0.5 line-clamp-2 text-[12px] leading-4 text-[#5b7086]">{item.children.filter((c) => !c.permissionOnly && !c.comingSoon).map((c) => c.title.trim()).join(", ")}</span>
      </span>
    </Link>
  );
}

export default function ModuleHub({ path }) {
  const access = useAccess();
  const chain = path === HUB_ROOT ? null : findHub(sidebarConfig, path);

  if (chain && access.modules.includes(chain[0])) {
    const item = chain[chain.length - 1];
    return (
      <div className="p-3">
        <h1 className="mb-2.5 text-[16px] font-bold text-[#1c3a5e]">{item.title}</h1>
        <Contents item={item} access={access} hideLocked={hidesLocked(chain[0])} />
      </div>
    );
  }
  return (
    <div className="p-3">
      {path !== HUB_ROOT && <p className="mb-3 text-[13px] text-[#5b7086]">This module is not available for your login. These are:</p>}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,280px),1fr))] gap-2.5">
        {access.modules.map((m) => <ModuleTile key={m.hubPath} item={m} />)}
      </div>
    </div>
  );
}
