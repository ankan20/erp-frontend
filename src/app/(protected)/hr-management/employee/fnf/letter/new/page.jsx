"use client";

import { Suspense } from "react";
import LetterEditor from "@/components/hr/letters/LetterEditor";

// ?type=relieving|experience&employee=<id>
export default function Page() {
  return (
    <Suspense>
      <LetterEditor />
    </Suspense>
  );
}
