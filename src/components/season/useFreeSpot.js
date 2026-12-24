"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const GAP = 14;

/**
 * Keeps the flags under the navbar off the page title and the action buttons: they hang in the free space
 * between the two (PageHeader), as near to the middle as possible, and stay away when there is no room.
 */
export function useFreeSpot(ref, on) {
  const path = usePathname();
  useEffect(() => {
    const flags = ref.current;
    if (!on || !flags) return;
    const watch = new ResizeObserver(() => place());
    let head = null;
    function place() {
      const now = document.querySelector("[data-page-header]");
      if (now !== head) {
        head = now;
        watch.disconnect();
        if (head) [head, ...head.children].forEach((el) => watch.observe(el));
      }
      const wide = window.innerWidth;
      const need = flags.offsetWidth;
      if (!need) return; // small screens do not show them
      let from = 0, to = wide;
      if (head) {
        const [title, tools] = [...head.children].map((el) => el.getBoundingClientRect());
        const row = head.getBoundingClientRect().top + 34; // as low as the flags hang
        if (title) from = title.right;
        if (tools && tools.top < row && tools.width) to = tools.left;
      }
      const room = to - from - 2 * GAP;
      const x = Math.min(Math.max(wide / 2, from + GAP + need / 2), to - GAP - need / 2);
      flags.style.left = `${Math.round(x)}px`;
      flags.style.visibility = room >= need ? "" : "hidden";
    }
    place();
    // the page comes a moment after the address, its buttons after its data
    const timers = [120, 500, 1500].map((ms) => setTimeout(place, ms));
    window.addEventListener("resize", place);
    return () => {
      timers.forEach(clearTimeout);
      watch.disconnect();
      window.removeEventListener("resize", place);
    };
  }, [ref, on, path]);
}
