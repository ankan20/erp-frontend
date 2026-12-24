"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Snowflake, TreePine } from "lucide-react";
import { getSeason, getServerSeason, subscribeSeason, toggleChristmas, toggleSnow } from "@/lib/season";

export const useSeason = () => useSyncExternalStore(subscribeSeason, getSeason, getServerSeason);

// The switches sit in the navbar; pages without one get the floating copy (SeasonRoot).
let navbars = 0;
const waiting = new Set();
const subscribe = (fn) => { waiting.add(fn); return () => waiting.delete(fn); };
const setNavbars = (by) => { navbars += by; waiting.forEach((fn) => fn()); };
export const useHasNavbarControls = () => useSyncExternalStore(subscribe, () => navbars > 0, () => true);

const PlainTip = ({ children }) => children;

export default function SeasonControls({ Tip = PlainTip, inNavbar = false }) {
  const { inSeason, christmas, snow } = useSeason();

  useEffect(() => {
    if (!inNavbar) return;
    setNavbars(1);
    return () => setNavbars(-1);
  }, [inNavbar]);

  if (!inSeason) return null;
  const items = [
    { on: christmas, label: christmas ? "Back to normal theme" : "Christmas dark theme", Icon: TreePine, act: toggleChristmas },
    { on: snow, label: snow ? "Turn snow off" : "Turn snow on", Icon: Snowflake, act: toggleSnow },
  ];
  return items.map(({ on, label, Icon, act }) => (
    <Tip key={label} label={label}>
      <button
        type="button"
        onClick={act}
        aria-label={label}
        aria-pressed={on}
        title={inNavbar ? undefined : label}
        className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border border-[#b8c7da] ${
          on ? "bg-[#2f7a4f] text-white hover:bg-[#286a44]" : "bg-white text-[#144664] hover:bg-[#eef4fa]"}`}
      >
        <Icon size={16} />
      </button>
    </Tip>
  ));
}
