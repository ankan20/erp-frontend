"use client";

import { Suspense } from "react";
import ExitForm from "@/components/hr/exit/ExitForm";

export default function Page() {
  return (
    <Suspense>
      <ExitForm />
    </Suspense>
  );
}
