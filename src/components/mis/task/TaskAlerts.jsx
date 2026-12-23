"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { toast } from "sonner";
import { misTaskApi, emitTasksChanged } from "@/lib/misTasks";

const EVERY_MS = 30 * 1000;

/** Shows new task notifications on whatever page is open (mounted once, app-wide). */
export default function TaskAlerts() {
  const router = useRouter();
  const pathname = usePathname();
  const open = useRef(null);
  useEffect(() => {
    open.current = (a) => {
      const link = a.data?.link || "/task-management/todo";
      // already on the page: a plain push keeps it mounted and SelfTaskView reads ?task=
      router.push(link, { scroll: !pathname.startsWith("/task-management/todo") });
    };
  }, [router, pathname]);

  useEffect(() => {
    let busy = false;
    const look = async () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try {
        const rows = (await misTaskApi.alerts())?.data || [];
        if (rows.length) {
          await misTaskApi.readAlerts(rows.map((a) => a.id));       // first, so another tab does not repeat them
          rows.slice(0, 4).reverse().forEach((a) => toast.info(a.title, {
            id: `mis-task-${a.id}`, description: a.body, duration: 15000, action: { label: "Open", onClick: () => open.current?.(a) },
          }));
          if (rows.length > 4) toast.info(`${rows.length - 4} more task messages. Open your task dashboard.`);
          emitTasksChanged();
        }
      } catch { /* next round */ } finally { busy = false; }
    };
    look();
    const t = setInterval(look, EVERY_MS);
    document.addEventListener("visibilitychange", look);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", look); };
  }, []);
  return null;
}
