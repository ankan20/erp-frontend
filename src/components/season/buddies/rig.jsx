// The parts every character shares, so one small set of styles (buddy.css) can move them all.
import { tone } from "../tone";

/** Eyes that follow the cursor; they close to blink, and turn into arcs when happy. */
export const Eyes = ({ y = 52, gap = 13, r = 7.5, white = "#ffffff", ink = "#1d1a26", iris = "#5a3a1c", lash = ink }) => (
  <g>
    <g className="bd-open">
      {[-gap, gap].map((d) => (
        <g key={d}>
          <circle cx={60 + d} cy={y + 0.6} r={r + 0.9} fill={ink} opacity=".28" /><circle cx={60 + d} cy={y} r={r} fill={tone(white)} />
          <g className="bd-pupil"><circle cx={60 + d} cy={y} r={r * 0.66} fill={tone(iris)} /><circle cx={60 + d} cy={y} r={r * 0.4} fill={ink} /><circle cx={60 + d + r * 0.24} cy={y - r * 0.28} r={r * 0.2} fill="#fff" /><circle cx={60 + d - r * 0.22} cy={y + r * 0.26} r={r * 0.1} fill="#fff" opacity=".8" /></g>
          <path d={`M${60 + d - r} ${y - r * 0.32}Q${60 + d} ${y - r * 1.42} ${60 + d + r} ${y - r * 0.32}Q${60 + d} ${y - r * 0.9} ${60 + d - r} ${y - r * 0.32}z`} fill={lash} />
        </g>
      ))}
    </g>
    <g className="bd-shut" fill="none" stroke={ink} strokeWidth="2.8" strokeLinecap="round">{[-gap, gap].map((d) => <path key={d} d={`M${60 + d - r * 0.85} ${y + 1.5}q${r * 0.85}-${r * 1.1} ${r * 1.7} 0`} />)}</g>
  </g>
);
export const Mouth = ({ y = 66, ink = "#1d1a26" }) => (
  <g>
    <path className="bd-m0" d={`M53.5 ${y}q6.5 4.6 13 0`} fill="none" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
    <g className="bd-m1"><path d={`M50 ${y - 1.5}q10 2.6 20 0-.6 12.5-10 12.5T50 ${y - 1.5}z`} fill="#5c0f1e" /><path d={`M52 ${y - 0.7}q8 1.7 16 0l-.7 3q-7.3 1.4-14.6 0z`} fill="#fff" /><path d={`M54.5 ${y + 7.5}q5.5-4 11 0-2 3.5-5.5 3.5t-5.5-3.5z`} fill="#ff7d8a" /></g>
    <path className="bd-m2" d={`M54 ${y + 4}q6-6 12 0`} fill="none" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
  </g>
);
/** An arm that hangs, waves, or covers the eyes. side: -1 left, 1 right */
export const Arm = ({ side, x = 27, y = 92, sleeve, hand, w = 9, children }) => {
  const sx = 60 + side * x, hx = 60 + side * (x + 10);
  return (
    <g className={side < 0 ? "bd-arm bd-left" : "bd-arm bd-right"} style={{ transformOrigin: `${sx}px ${y}px` }}>
      <path d={`M${sx} ${y}q${side * 8} 9 ${side * 9} 24`} stroke="#140a24" strokeOpacity=".35" strokeWidth={w + 2.2} strokeLinecap="round" fill="none" /><path d={`M${sx} ${y}q${side * 8} 9 ${side * 9} 24`} stroke={sleeve} strokeWidth={w} strokeLinecap="round" fill="none" /><path d={`M${sx - w * 0.2} ${y}q${side * 8} 9 ${side * 9} 22`} stroke="#fff" strokeOpacity=".28" strokeWidth={w * 0.26} strokeLinecap="round" fill="none" />
      <circle cx={hx} cy={y + 27} r={w * 0.66} fill={tone(hand)} /><circle cx={hx - side * w * 0.55} cy={y + 24.5} r={w * 0.26} fill={tone(hand)} />{children}
    </g>
  );
};
