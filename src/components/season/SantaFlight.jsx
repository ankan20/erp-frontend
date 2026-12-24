"use client";

import { Fragment } from "react";

/**
 * Santa in his sleigh, pulled by four reindeer, flying once across the window from left to
 * right. Drawn above everything, never catches the mouse. The motion is in christmas.css.
 */
const DEER = [292, 430, 568, 706]; // x of each reindeer; the last one is Rudolph
const COAT = "#9a6236";
const DARK = "#6f4323";

function Leg({ x, y, late, far }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="santa-leg" style={{ animationDelay: late ? "-0.21s" : "0s" }}>
        <path d="M0 0L-3 20L4 38" fill="none" stroke={far ? DARK : COAT} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M3 37L6 43" stroke="#2f1d10" strokeWidth="8" strokeLinecap="round" />
      </g>
    </g>
  );
}

function Reindeer({ x, y, red, delay }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="santa-deer" style={{ animationDelay: delay }}>
        <Leg x={28} y={72} far late />
        <Leg x={78} y={72} far />
        {/* antlers */}
        <g fill="none" stroke="#d8b482" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M103 20C96 8 98 -4 104 -14M99 4L88 -4M101 -5L92 -15" />
          <path d="M109 20C108 8 114 -2 122 -10M111 6L124 4M115 -2L128 -2" />
        </g>
        <path d="M10 56Q0 50 3 40Q13 42 18 52Z" fill="#fff6e8" /> {/* tail */}
        <path d="M12 60C12 44 34 43 56 46C74 48 80 42 90 26C96 16 112 16 114 28C116 38 108 42 104 52C100 72 86 82 62 81C34 83 12 80 12 60Z" fill={COAT} />
        <path d="M22 72Q54 88 88 72Q70 81 50 80Q32 80 22 72Z" fill="#c99a6b" />
        <ellipse cx="116" cy="29" rx="17" ry="10.5" transform="rotate(14 116 29)" fill={COAT} />
        <ellipse cx="125" cy="33" rx="8.5" ry="7" fill="#c99a6b" />
        <path d="M100 20Q88 12 84 20Q90 28 102 26Z" fill={DARK} /> {/* ear */}
        <circle cx="113" cy="25" r="2.6" fill="#1d120a" />
        {red && <circle className="santa-nose" cx="133" cy="32" r="13" fill="#ff3b30" opacity="0.35" />}
        <circle cx="133" cy="32" r={red ? 6 : 4} fill={red ? "#ff3b30" : "#2f1d10"} />
        {/* harness and bell */}
        <path d="M83 38Q92 50 102 54" fill="none" stroke="#c62f2b" strokeWidth="7" strokeLinecap="round" />
        <path d="M58 46Q54 64 60 81" fill="none" stroke="#c62f2b" strokeWidth="6" />
        <circle cx="96" cy="56" r="4.6" fill="#f3c64f" />
        <Leg x={34} y={74} />
        <Leg x={86} y={72} late />
      </g>
    </g>
  );
}

export default function SantaFlight({ onEnd }) {
  return (
    <div data-keep-colors="art" aria-hidden className="santa-flight" onAnimationEnd={(e) => { if (e.target === e.currentTarget) onEnd(); }}>
      <svg viewBox="-150 0 1010 260" className="block h-auto w-full overflow-visible">
        {/* star dust behind the sleigh */}
        {Array.from({ length: 22 }, (_, i) => (
          <path
            key={i}
            className="santa-star"
            style={{ animationDelay: `${-((i * 0.37) % 1.6)}s` }}
            transform={`translate(${20 - i * 11} ${150 + Math.sin(i * 1.9) * (14 + i * 1.3)}) scale(${1 - i * 0.028})`}
            d="M0 -8L2 -2L8 0L2 2L0 8L-2 2L-8 0L-2 -2Z"
            fill={["#f3c64f", "#ffe9a8", "#9fd6f5"][i % 3]}
          />
        ))}

        {/* reins, behind the reindeer */}
        <path d="M200 118C260 150 330 118 388 112S520 112 526 106S660 106 664 100S790 98 802 92" fill="none" stroke="#7a2a1c" strokeWidth="3" />
        {DEER.map((x, i) => (
          <Fragment key={x}>
            <Reindeer x={x} y={62 - i * 6} red={i === DEER.length - 1} delay={`${-i * 0.1}s`} />
          </Fragment>
        ))}

        <g className="santa-sleigh">
          {/* sack of presents */}
          <path d="M58 118C40 84 56 50 84 46C80 38 84 32 92 32S104 38 100 46C126 52 134 88 122 118Z" fill="#8a5a33" />
          <path d="M81 47Q92 53 103 47" stroke="#f3c64f" strokeWidth="4" fill="none" strokeLinecap="round" />
          <g transform="rotate(-12 66 52)">
            <rect x="50" y="34" width="28" height="24" rx="2" fill="#2f8f5b" /><path d="M64 34V58M50 46H78" stroke="#fff3d6" strokeWidth="4" />
          </g>

          {/* Santa */}
          <ellipse cx="156" cy="112" rx="33" ry="36" fill="#cf2f2a" />
          <path d="M150 80Q160 112 154 148" stroke="#fff" strokeWidth="9" fill="none" />
          <path d="M124 120Q156 134 188 118" stroke="#23180f" strokeWidth="8" fill="none" />
          <rect x="150" y="119" width="14" height="12" rx="2" fill="none" stroke="#f3c64f" strokeWidth="3" />
          <path d="M172 100Q188 116 200 117" stroke="#b92823" strokeWidth="15" fill="none" strokeLinecap="round" />
          <circle cx="203" cy="118" r="8" fill="#23180f" />
          <g className="santa-wave">
            <path d="M136 98Q118 84 112 62" stroke="#cf2f2a" strokeWidth="15" fill="none" strokeLinecap="round" />
            <path d="M107 63L118 59" stroke="#fff" strokeWidth="9" strokeLinecap="round" />
            <circle cx="109" cy="48" r="9" fill="#23180f" />
          </g>
          <circle cx="162" cy="62" r="20" fill="#f6c9a6" />
          <path d="M141 62C138 92 156 104 170 100C186 94 188 76 182 64C176 72 168 70 164 72C154 74 146 70 141 62Z" fill="#fff" />
          <path d="M158 73Q166 67 175 73Q167 79 158 73Z" fill="#fff" stroke="#e4ddd2" />
          <circle cx="172" cy="65" r="4.6" fill="#ee9a7d" />
          <circle cx="163" cy="57" r="2.4" fill="#23180f" /><circle cx="175" cy="57" r="2.4" fill="#23180f" />
          <path d="M142 50C140 24 162 12 178 26C182 32 184 40 183 50Z" fill="#cf2f2a" />
          <path d="M158 22Q132 12 120 32" stroke="#cf2f2a" strokeWidth="13" fill="none" strokeLinecap="round" />
          <circle cx="118" cy="37" r="8" fill="#fff" />
          <path d="M142 50Q163 41 184 50" stroke="#fff" strokeWidth="10" fill="none" strokeLinecap="round" />

          {/* sleigh */}
          <path d="M34 92C18 108 28 168 62 178H198C234 178 244 148 240 124C238 108 252 104 254 116C268 84 224 74 216 108C212 130 198 134 176 134H104C76 134 66 116 60 100C54 86 42 84 34 92Z" fill="#c62f2b" />
          <path d="M44 104C50 140 74 150 104 150H190C214 150 226 138 228 118" fill="none" stroke="#f3c64f" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M88 178L84 200M176 178L180 200" stroke="#d9a32b" strokeWidth="6" />
          <path d="M36 200H214C246 200 262 186 254 166" fill="none" stroke="#f3c64f" strokeWidth="8" strokeLinecap="round" />
        </g>

        <g className="santa-ho">
          <path d="M40 -34H150Q166 -34 166 -18V-6Q166 10 150 10H134L128 24L114 10H40Q24 10 24 -6V-18Q24 -34 40 -34Z" fill="#fffdf6" stroke="#d9c7a4" />
          <text x="95" y="-5" textAnchor="middle" fontSize="22" fontWeight="800" fill="#c62f2b">Ho ho ho!</text>
        </g>
      </svg>
    </div>
  );
}
