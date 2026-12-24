"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import Harmless from "./Harmless";
import { useEvent } from "./useEvent";

const EventLayer = dynamic(() => import("./EventLayer"), { ssr: false });
const PreviewBar = dynamic(() => import("./PreviewBar"), { ssr: false });

/** Event days and birthdays for the whole app. On an ordinary day nothing more than this is loaded. */
export default function EventRoot() {
  const isPrint = (usePathname() || "").startsWith("/print");
  const { available, card, preview } = useEvent();
  if (isPrint) return null;
  return (
    <Harmless>
      {(available || card) && <EventLayer />}
      {preview && <PreviewBar />}
    </Harmless>
  );
}
