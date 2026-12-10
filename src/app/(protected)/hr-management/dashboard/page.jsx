"use client";

import { Suspense } from "react";
import HrDashboard from "@/components/hr/dashboard/HrDashboard";

export default function HrDashboardPage() {
  return (
    <Suspense>
      <HrDashboard />
    </Suspense>
  );
}
