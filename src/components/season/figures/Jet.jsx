import { Lin } from "./parts";
/** A delta-wing fighter from the side and a little below. */
export default function Jet({ id = "j", className }) {
  return (
    <svg viewBox="0 0 220 90" className={className} overflow="visible">
      <defs><Lin id={`${id}-b`} stops={[[0, "#c3cddd"], [0.4, "#7d8ba3"], [0.75, "#46526a"], [1, "#232c40"]]} /><Lin id={`${id}-w`} x1={0} x2={1} stops={[[0, "#33405a"], [1, "#6d7c96"]]} /><Lin id={`${id}-g`} x2={1} stops={[[0, "#e6fbff"], [0.4, "#4fa3d8"], [1, "#0d2c55"]]} /><Lin id={`${id}-f`} x1={1} x2={0} y2={0} stops={[[0, "#fff"], [0.3, "#ffd27a"], [1, "#ff6a1f", 0]]} /></defs>
      <path className="ev-a-flame" d="M24 46q-34 0-54 5 22 7 54 5z" fill={`url(#${id}-f)`} />
      <path d="M40 40L18 4h20l36 32z" fill={`url(#${id}-w)`} /><path d="M22 8h15l6 6H26z" fill="#ff8a1f" /><path d="M26 14h17l5 5H29z" fill="#fff" /><path d="M29 19h19l5 5H32z" fill="#138808" />
      <path d="M20 42q50-14 110-12 46 2 86 20-40 14-88 14-60 2-108-8z" fill={`url(#${id}-b)`} /><path d="M216 50l-22-7 2 12z" fill="#1c2436" /><path d="M24 44q54-12 104-10 40 2 74 13" fill="none" stroke="#f2f6fc" strokeWidth="1.8" opacity=".75" />
      <path d="M126 31q18-15 40-3 10 5 14 11-28-3-54-8z" fill={`url(#${id}-g)`} stroke="#27324a" strokeWidth="1.6" /><path d="M150 25l4 11" stroke="#27324a" strokeWidth="1.8" /><path d="M134 28q12-7 24-2" fill="none" stroke="#fff" strokeWidth="2" opacity=".8" />
      <path d="M118 50L52 88H30l22-36z" fill={`url(#${id}-w)`} /><path d="M118 50L52 88h-8l54-37z" fill="#94a3bd" opacity=".55" /><path d="M112 52l22 1-6 9-22-1z" fill="#1c2436" /><circle cx="78" cy="68" r="6.5" fill="#ff8a1f" /><circle cx="78" cy="68" r="4.4" fill="#fff" /><circle cx="78" cy="68" r="2.2" fill="#138808" />
      <path d="M22 41l-9 2v12l9 2z" fill="#151b2a" /><path d="M60 38v18M92 34v24M146 34v26" stroke="#2c3750" strokeWidth=".9" opacity=".7" />
    </svg>
  );
}
