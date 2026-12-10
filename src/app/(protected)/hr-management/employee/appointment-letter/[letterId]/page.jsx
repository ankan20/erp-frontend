"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import LetterEditor from "@/components/hr/letters/LetterEditor";

export default function Page() {
  const { letterId } = useParams();
  return (
    <Suspense>
      <LetterEditor type="appointment" id={letterId} key={letterId} />
    </Suspense>
  );
}
