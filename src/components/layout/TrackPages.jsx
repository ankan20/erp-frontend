"use client";

// Tells lib/pageTrail which page is open, so that Back knows where the person came from. Draws nothing.

import { Suspense, useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { trackPage, trackSearch } from "@/lib/pageTrail";

// how the open page was reached: "push", "replace" or "traverse"
let how = "push";
function watch() {
  const nav = window.navigation;
  if (!nav) { // older browsers: only the browser's own back / forward can be told apart
    const onPop = () => { how = "traverse"; };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }
  const onNavigate = (e) => {
    if (new URL(e.destination.url).pathname !== window.location.pathname) how = e.navigationType;
  };
  nav.addEventListener("navigate", onNavigate);
  return () => nav.removeEventListener("navigate", onNavigate);
}

function Search() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  useEffect(() => { trackSearch(pathname, search ? `?${search}` : ""); }, [pathname, search]);
  return null;
}

export default function TrackPages() {
  const pathname = usePathname();
  useEffect(watch, []);
  useEffect(() => {
    trackPage(pathname, window.location.search, how);
    how = "push";
  }, [pathname]);
  return <Suspense fallback={null}><Search /></Suspense>;
}
