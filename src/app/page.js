"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";

import { ROLE } from "@/config/role.config";
import { getCookie } from "@/lib/cookies";
import { getLocalStorage } from "@/lib/localStorage";

// where this browser session should go (null on the server)
const noSubscribe = () => () => {};
const readTarget = () => {
  if (!getLocalStorage("token")) return "/login";
  const role = getCookie("role");
  if (role === ROLE.SUPER_ADMIN) return "/settings/company-details";
  if (role === ROLE.ADMIN) return "/master/ledger-code";
  return "/dashboard";
};

/**
 * After login. Admin and super admin go straight to their pages; everyone else lands on
 * their own dashboard (/dashboard), whose "Project List" button opens the project picker.
 */
export default function HomePage() {
  const router = useRouter();
  const target = useSyncExternalStore(noSubscribe, readTarget, () => null);

  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);

  return <div className="min-h-screen bg-[#e4e9f0]" />;
}
