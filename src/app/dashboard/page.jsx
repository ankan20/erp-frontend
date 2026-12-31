"use client";

import { Suspense, useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { getLocalStorage } from "@/lib/localStorage";
import { isMasterHome } from "@/lib/masterId";
import { isHrLogin } from "@/lib/hrLogin";
import MyProfileView from "@/components/profile/MyProfileView";
import TrackPages from "@/components/layout/TrackPages";
import { EdoxSplash } from "@/components/common/EdoxLoader";
import { useIntro } from "@/hooks/useIntro";
import { flySanta } from "@/lib/season";

const noSubscribe = () => () => {};
const hasToken = () => !!getLocalStorage("token") && !isMasterHome(); // a Master ID goes to its user list

/** Event days and birthdays: this page opens with the loading screen of the day. */
function EventIntro() {
  const { phase, skip } = useIntro(true, { eventsOnly: true });
  return phase === "done" ? null : <EdoxSplash leaving={phase === "leave"} onSkip={skip} />;
}

/**
 * Navbar "Dashboard" icon — the logged-in user's own dashboard, full page with no sidebar:
 * profile, my work across all projects, tasks, follow-ups, performance.
 */
export default function DashboardPage() {
  const router = useRouter();
  const authed = useSyncExternalStore(noSubscribe, hasToken, () => null);

  // an HR login has its own dashboard, the one in HRMS
  useEffect(() => { if (authed === false || isHrLogin()) router.replace("/"); }, [authed, router]);
  useEffect(() => { if (authed) flySanta(); }, [authed]); // 24 and 25 December, once per login

  if (!authed) return <div className="min-h-screen bg-[#eef1f5]" />;
  return (
    <>
      <TrackPages />
      <Suspense fallback={<div className="min-h-screen bg-[#eef1f5]" />}>
        <MyProfileView home />
      </Suspense>
      <EventIntro />
    </>
  );
}
