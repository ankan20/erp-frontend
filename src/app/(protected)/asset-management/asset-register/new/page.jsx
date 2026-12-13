"use client";

// Assets are no longer typed in here: they come from an approved GRN or an
// Opening Registration. Old links land on the new Opening Registration form.

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { EdoxMark } from "@/components/common/EdoxLoader";
import { AM_PATHS } from "@/lib/assetMgmt";

export default function Page() {
  const router = useRouter();
  useEffect(() => { router.replace(`${AM_PATHS.OPENING}/new`); }, [router]);
  return <div className="flex h-[300px] items-center justify-center"><EdoxMark size={32} /></div>;
}
