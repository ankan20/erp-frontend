"use client";

import { Suspense } from "react";
import { useParams } from "next/navigation";
import LetterEditor from "@/components/hr/letters/LetterEditor";

export default function Page() {
  const { letterId } = useParams();
  return (
    <Suspense>
      <LetterEditor type="offer" id={letterId} key={letterId} />
    </Suspense>
  );
}
