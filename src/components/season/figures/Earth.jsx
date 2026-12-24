import { Lin, Rad } from "./parts";
/** The Earth as seen from the Moon, India in the middle. */
export default function Earth({ className }) {
  return (
    <svg viewBox="-20 -20 240 240" className={className} overflow="visible">
      <defs>
        <Rad id="ea-a" cx={0.5} cy={0.5} r={0.5} stops={[[0.8, "#7cc4ff", 0.55], [0.9, "#5aa9ff", 0.2], [1, "#5aa9ff", 0]]} /><Rad id="ea-o" stops={[[0, "#5cb8f0"], [0.45, "#1f6fc0"], [1, "#08224f"]]} /><Lin id="ea-l" x2={1} stops={[[0, "#c9b56a"], [0.4, "#6fa04c"], [1, "#2f6b3a"]]} /><Rad id="ea-s" cx={0.3} cy={0.28} r={0.84} stops={[[0.45, "#020818", 0], [0.8, "#020818", 0.6], [1, "#020818", 0.92]]} /><clipPath id="ea-k"><circle cx="100" cy="100" r="90" /></clipPath>
      </defs>
      <circle cx="100" cy="100" r="112" fill="url(#ea-a)" /><circle cx="100" cy="100" r="90" fill="url(#ea-o)" />
      <g clipPath="url(#ea-k)">
        <g fill="url(#ea-l)"><path d="M84 62q10-8 24-6 16 2 22 12 8 0 12 6-4 8-14 8-4 12-10 20-4 18-12 30-8-8-11-24-4-12-10-16-10-2-12-10 4-6 9-8z" /><path d="M112 134q5 0 5 7-3 5-6 1-1-5 1-8z" /><path d="M10 8h180v34q-26 18-52 22-26-10-50-6-24 6-40-2Q22 56 6 60z" /><path d="M36 66q22-4 34 12-4 20-22 24-14-10-18-24z" /><path d="M6 84q28 2 34 24 6 30-8 60-22 6-34-10z" /><path d="M146 78q20 0 26 14-2 12-10 12 2 16 10 26-8 2-13-8-6-18-14-26-4-10 1-18z" /><path d="M156 142q20-6 34 2-8 10-26 8zM140 128q14 6 20 18-14-2-20-18z" /></g>
        <path d="M66 50q30-10 66 2-30 12-66-2z" fill="#f4f7fb" opacity=".75" /><g fill="none" stroke="#fff" strokeLinecap="round" opacity=".72"><path d="M20 118q30-14 58-4t48-4" strokeWidth="7" /><path d="M60 150q36 10 74-6 20-8 40-2" strokeWidth="8" /><path d="M120 60q26 6 52-8" strokeWidth="5" /><path d="M30 34q24 10 50 2" strokeWidth="6" /><path d="M24 92q14-4 22 2M150 116q16-6 32 0" strokeWidth="4" /><path d="M46 172q30 10 70 6" strokeWidth="7" /></g>
        <circle cx="100" cy="100" r="90" fill="url(#ea-s)" />
      </g>
      <path d="M22 60A90 90 0 0 1 116 11" fill="none" stroke="#d6f0ff" strokeWidth="2.5" opacity=".8" strokeLinecap="round" />
    </svg>
  );
}
