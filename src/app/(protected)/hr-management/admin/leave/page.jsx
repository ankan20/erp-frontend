"use client";

import { Suspense } from "react";
import LeaveScreen from "@/components/hr/timeoff/LeaveScreen";

export default function LeavePage() {
  return (
    <Suspense>
      <LeaveScreen />
    </Suspense>
  );
}
