"use client";

import { Suspense } from "react";
import AttendanceScreen from "@/components/hr/timeoff/AttendanceScreen";

export default function AttendancePage() {
  return (
    <Suspense>
      <AttendanceScreen />
    </Suspense>
  );
}
