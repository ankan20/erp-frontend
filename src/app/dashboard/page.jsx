"use client";

import { Suspense, useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { getLocalStorage } from "@/lib/localStorage";
import MyProfileView from "@/components/profile/MyProfileView";
import { flySanta } from "@/lib/season";

const noSubscribe = () => () => {};
const hasToken = () => !!getLocalStorage("token");

/**
 * Navbar "Dashboard" icon — the logged-in user's own dashboard, full page with no sidebar:
 * profile, my work across all projects, tasks, follow-ups, performance.
 */
export default function DashboardPage() {
  const router = useRouter();
  const authed = useSyncExternalStore(noSubscribe, hasToken, () => null);

  useEffect(() => { if (authed === false) router.replace("/login"); }, [authed, router]);
  useEffect(() => { if (authed) flySanta(); }, [authed]); // 24 and 25 December, once per login

  if (!authed) return <div className="min-h-screen bg-[#eef1f5]" />;
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#eef1f5]" />}>
      <MyProfileView home />
    </Suspense>
  );
}
