"use client";

import { Suspense, useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";

import { ROLE } from "@/config/role.config";
import { getCookie } from "@/lib/cookies";
import { getLocalStorage } from "@/lib/localStorage";
import MyProfileView from "@/components/profile/MyProfileView";

// where this browser session should go: "login" | "super" | "admin" | "home" (null on the server)
const noSubscribe = () => () => {};
const readWhere = () => {
  if (!getLocalStorage("token")) return "login";
  const role = getCookie("role");
  if (role === ROLE.SUPER_ADMIN) return "super";
  if (role === ROLE.ADMIN) return "admin";
  return "home";
};
const REDIRECT = { login: "/login", super: "/settings/company-details", admin: "/master/ledger-code" };

/**
 * After login. Admin and super admin go straight to their pages (as before).
 * Everyone else lands on Home = their own profile page (same as /my-profile) with
 * a "Project List" button that opens the project picker.
 */
export default function HomePage() {
  const router = useRouter();
  const where = useSyncExternalStore(noSubscribe, readWhere, () => null);

  useEffect(() => {
    if (where && REDIRECT[where]) router.replace(REDIRECT[where]);
  }, [where, router]);

  if (where !== "home") return <div className="min-h-screen bg-[#f5f5f5]" />;
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#eef1f5]" />}>
      <MyProfileView home />
    </Suspense>
  );
}
