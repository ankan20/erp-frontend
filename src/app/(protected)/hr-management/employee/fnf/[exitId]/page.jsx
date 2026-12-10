"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import ExitForm from "@/components/hr/exit/ExitForm";

export default function Page() {
  const { exitId } = useParams();
  return (
    <Suspense>
      <ExitForm id={exitId} key={exitId} />
    </Suspense>
  );
}
