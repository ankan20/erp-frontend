"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";

import { ROLE_HOME } from "@/config/role.config";
import { getCookie } from "@/lib/cookies";
import { getLocalStorage } from "@/lib/localStorage";

// where this browser session should go (null on the server)
const noSubscribe = () => () => {};
const readTarget = () => {
  if (!getLocalStorage("token")) return "/login";
  return ROLE_HOME[getCookie("role")] || "/dashboard";
};

/**
 * After login. Admin, Admin 2 and super admin go straight to their pages; everyone else lands on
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
