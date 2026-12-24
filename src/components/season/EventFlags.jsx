"use client";

import { useRef } from "react";
import { fillYear } from "@/lib/eventDay";
import { useEvent } from "./useEvent";
import { useFreeSpot } from "./useFreeSpot";

/** Paper flags with the name of the day, in the same style as the Christmas ones (christmas.css). */
export default function EventFlags({ inNavbar = false }) {
  const { event } = useEvent();
  const box = useRef(null);
  useFreeSpot(box, inNavbar && !!event);
  if (!event) return null;
  const text = fillYear(event.flag);
  const letters = [...text];
  const mid = (letters.length - 1) / 2;
  const dark = (hex) => parseInt(hex.slice(1, 3), 16) * 0.3 + parseInt(hex.slice(3, 5), 16) * 0.59 + parseInt(hex.slice(5, 7), 16) * 0.11 < 150;
  return (
    <div
      ref={box}
      role="img"
      aria-label={text}
      data-keep-colors="art"
      className={`season-greeting pointer-events-none left-1/2 z-[1] hidden -translate-x-1/2 select-none lg:flex print:hidden ${inNavbar ? "absolute top-full" : "fixed top-0"}`}
    >
      {letters.map((ch, i) => {
        const color = event.colors[i % event.colors.length];
        return (
          <span
            key={i}
            aria-hidden
            data-gap={ch === " " || undefined}
            style={{ marginTop: `${(7 * (1 - ((i - mid) / mid) ** 2)).toFixed(1)}px`, "--flag": color, "--delay": `${-(i % 5) * 0.55}s` }}
          >
            {ch !== " " && <b className="ev-cloth" style={{ color: dark(color) ? "#fff" : "#1f2430" }}>{ch}</b>}
          </span>
        );
      })}
    </div>
  );
}
