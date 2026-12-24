"use client";

import { Mail, Smile } from "lucide-react";
import { openCard, playShow, toggleBuddy, toggleEvent } from "@/lib/eventDay";
import { iconOf } from "./eventIcons";
import { useEvent } from "./useEvent";

const PlainTip = ({ children }) => children;

/** Switch between the day's theme and the normal one; on a card day also "open the card again". */
export default function EventControls({ Tip = PlainTip, inNavbar = false, withCard = true }) {
  const { event, available, card, buddy } = useEvent();
  if (!available) return null;
  const on = !!event;
  const items = [
    { key: "theme", on, label: on ? "Back to normal theme" : `${available.name} theme`, Icon: iconOf(available),
      act: () => { toggleEvent(); if (!on) playShow(); } },
    available.buddy && { key: "buddy", on: buddy, label: buddy ? "Hide the character" : "Show the character", Icon: Smile, act: toggleBuddy },
    withCard && card && { key: "card", on: card.open, label: card.look.birthday ? "Open your birthday card" : "Open your card", Icon: Mail, act: openCard },
  ].filter(Boolean);
  return items.map(({ key, on: pressed, label, Icon, act }) => (
    <Tip key={key} label={label}>
      <button
        type="button"
        onClick={act}
        aria-label={label}
        aria-pressed={pressed}
        title={inNavbar ? undefined : label}
        data-keep-colors="art"
        style={pressed ? { background: available.ground, color: "#fff" } : undefined}
        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border border-[#b8c7da] bg-white text-[#144664] hover:brightness-95"
      >
        <Icon size={16} />
      </button>
    </Tip>
  ));
}
