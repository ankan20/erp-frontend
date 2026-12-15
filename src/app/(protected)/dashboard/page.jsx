"use client";

import { Suspense } from "react";
import { useRouter } from "next/navigation";
import HeaderWrapper from "@/components/layout/HeaderWrapper";
import PageHeader from "@/components/layout/PageHeader";
import { getPageActions } from "@/components/common/PageActionButtons";
import MyProfileView from "@/components/profile/MyProfileView";

/** Navbar "Dashboard" icon — the logged-in user's own dashboard (same page as My Profile / Home). */
export default function Page() {
  const router = useRouter();
  const actions = getPageActions({ router });
  return (
    <HeaderWrapper header={<PageHeader actions={actions} />}>
      <div className="p-4">
        <Suspense fallback={<div className="py-16 text-center text-sm text-gray-500">Loading…</div>}>
          <MyProfileView />
        </Suspense>
      </div>
    </HeaderWrapper>
  );
}
