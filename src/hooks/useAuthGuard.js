"use client";

import { useRouter, usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { ROLE, ROLE_HOME } from "@/config/role.config";
import { getCookie } from "@/lib/cookies";
import { homePath } from "@/lib/hrLogin";
import { getLocalStorage } from "@/lib/localStorage";

const roleAccess = {
  super_admin: ["/settings"],
  admin: ["/master"],
  user: ["/"],
};

// false on the server and for the very first render in the browser, true from then on
const never = () => () => {};
const useOpened = () => useSyncExternalStore(never, () => true, () => false);

export const useAuthGuard = () => {
  const opened = useOpened();
  const router = useRouter();
  const pathname = usePathname();

  const token = (typeof window !== "undefined" ? getLocalStorage("token") : null) ;
  const role = getCookie("role");

  // Redirect logic (side effect only)
  useEffect(() => {
    if (!token) {
      // Save current path so we can return after login + project select (user role only)
      if (typeof window !== "undefined" && pathname && pathname !== "/" && pathname !== "/login") {
        sessionStorage.setItem("returnTo", pathname);
      }
      router.replace("/login");
      return;
    }

    // Consent gate: only redirect when LoginForm explicitly marked consent as pending
    if (typeof window !== "undefined" && getLocalStorage("consent_accepted") === "false" && pathname !== "/consent") {
      router.replace("/consent");
      return;
    }

    // a Master ID works from its user list; the ERP opens once it enters someone
    if (role === ROLE.MASTER) {
      router.replace(ROLE_HOME.master);
      return;
    }

    if (pathname === "/login") {
      router.replace(homePath("/"));
    }
  }, [token, role, pathname]);

  // The server cannot know who is signed in and sends the loading screen. The first render here has to be the same:
  // when it was the page itself, React threw the server's answer away and built every screen twice (error #418).
  if (!opened) return { authorized: false, loading: true };

  // PURE calculation (no state)
  if (!token || role === ROLE.MASTER) return { authorized: false, loading: true };

  return {
    authorized: true,
    loading: false,
  };
};