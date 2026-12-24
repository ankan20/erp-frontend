"use client";

import dynamic from "next/dynamic";
import { fillYear } from "@/lib/eventDay";
import Harmless from "./Harmless";
import { useEvent } from "./useEvent";

const EventControls = dynamic(() => import("./EventControls"), { ssr: false });
const EventFlags = dynamic(() => import("./EventFlags"), { ssr: false });

/** The day's wish beside the date (dashboard header). */
export function EventWish() {
  const { event } = useEvent();
  return event ? <span className="hidden sm:inline">. {fillYear(event.wish)}!</span> : null;
}
/** Navbar parts of an event day; nothing at all on other days. */
export function EventNavControls({ Tip }) {
  return useEvent().available ? <Harmless><EventControls Tip={Tip} inNavbar /></Harmless> : null;
}
export function EventNavFlags() {
  return useEvent().event ? <Harmless><EventFlags inNavbar /></Harmless> : null;
}
