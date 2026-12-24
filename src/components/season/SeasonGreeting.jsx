"use client";

import { useRef } from "react";
import { useSeason } from "./SeasonControls";
import { useFreeSpot } from "./useFreeSpot";

const COLORS = ["#c8372f", "#2f7f50", "#d9a32b", "#2f74a8"];

/** Paper flags on a string: "Christmas Eve" on the 24th, "Merry Christmas" on the 25th. */
export default function SeasonGreeting({ inNavbar = false }) {
  const { greeting } = useSeason();
  const box = useRef(null);
  useFreeSpot(box, inNavbar && !!greeting);
  if (!greeting) return null;
  const letters = [...greeting];
  const mid = (letters.length - 1) / 2;

  return (
    <div
      ref={box}
      role="img"
      aria-label={greeting}
      className={`season-greeting pointer-events-none left-1/2 z-[1] -translate-x-1/2 select-none print:hidden ${
        inNavbar ? "absolute top-full hidden lg:flex" : "fixed top-0 flex"}`}
    >
      {letters.map((ch, i) => (
        <span
          key={i}
          aria-hidden
          data-gap={ch === " " || undefined}
          style={{
            // the string sags in the middle
            marginTop: `${(7 * (1 - ((i - mid) / mid) ** 2)).toFixed(1)}px`,
            "--flag": COLORS[i % COLORS.length],
            "--delay": `${-(i % 5) * 0.55}s`,
          }}
        >
          {ch !== " " && <b>{ch}</b>}
        </span>
      ))}
    </div>
  );
}
