"use client";

// "Modules : Finance Management > Accounts > Bank Statements" — each part opens its page:
// Modules = all modules, a module or group = the page that lists what is in it, a list = that list.
// Where the parts lead is worked out in lib/breadcrumbs.js.

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { getBreadcrumbTrail, isListPath } from "@/lib/breadcrumbs";
import { HUB_ROOT } from "@/lib/moduleHub";
import { canOpenRoute } from "@/lib/routeAccess";
import { unsaved } from "@/lib/unsavedTyping";

const LINK =
  "rounded-[2px] py-1 underline-offset-[3px] transition-colors hover:text-[#1d4ed8] hover:underline " +
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#2f6f9f]";

export default function PathLine() {
  const pathname = usePathname();
  const router = useRouter();
  const [leave, setLeave] = useState(null); // the question before typed data is lost

  // a part this login may not open stays plain text
  const trail = useMemo(
    () => getBreadcrumbTrail(pathname).map((c) => (c.href && !canOpenRoute(c.href).allowed ? { ...c, href: null } : c)),
    [pathname],
  );

  const onClick = (e, href) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // opens in a new tab, nothing is lost
    if (!unsaved.current || isListPath(pathname)) return;
    e.preventDefault();
    setLeave({
      title: "Leave this page?",
      description: "What you typed here is not saved yet and will be lost.",
      confirmLabel: "Leave",
      variant: "destructive",
      onConfirm: () => router.push(href),
    });
  };
  const part = (label, href) => (
    <Link href={href} prefetch={false} title={`Open ${label}`} className={LINK} onClick={(e) => onClick(e, href)}>{label}</Link>
  );

  return (
    <nav aria-label="Path" className="text-[13px] font-semibold leading-none sm:whitespace-nowrap min-w-0 break-words max-sm:leading-5">
      {pathname === HUB_ROOT ? <span aria-current="page" className="text-red-600">Modules</span> : part("Modules", HUB_ROOT)}
      {trail.length > 0 && " : "}
      {trail.map((crumb, i) => (
        <Fragment key={i}>
          {i > 0 && " > "}
          {crumb.href ? part(crumb.label, crumb.href)
            : i === trail.length - 1 ? <span aria-current="page" className="text-red-600">{crumb.label}</span>
              : <span>{crumb.label}</span>}
        </Fragment>
      ))}
      {leave && <ConfirmDialog state={leave} onClose={() => setLeave(null)} />}
    </nav>
  );
}
