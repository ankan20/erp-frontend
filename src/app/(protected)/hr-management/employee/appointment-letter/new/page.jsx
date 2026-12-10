"use client";

import { Suspense } from "react";
import LetterEditor from "@/components/hr/letters/LetterEditor";

export default function Page() {
  return (
    <Suspense>
      <LetterEditor type="appointment" />
    </Suspense>
  );
}
