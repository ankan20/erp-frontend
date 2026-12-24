// Pieces shared by the loading scenes.

/** Ground in the day's colour, lighter where the sky touches it. Use as fill={`url(#${id})`}. */
export const GroundFill = ({ id, lift = 26 }) => (
  <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: `color-mix(in srgb, var(--ev-ground), #fff ${lift}%)` }} /><stop offset=".55" style={{ stopColor: "var(--ev-ground)" }} /><stop offset="1" style={{ stopColor: "color-mix(in srgb, var(--ev-ground), #000 35%)" }} /></linearGradient></defs>
);

/** The day's main drawing, standing free (its crane ropes are hidden by scenes.css). */
export function Hero({ art, enter = "pop", idle = "breathe", halo = false, children }) {
  const Load = art?.Load;
  return (
    <div className="sc-hero">
      {halo && <div className="sc-halo" />}
      {Load && (
        <div className={`sc-in-${enter}`}>
          <div className={`sc-idle-${idle}`}>
            <svg viewBox="0 0 120 120" overflow="visible" className="sc-free"><Load /></svg>
            {children}
          </div>
        </div>
      )}
    </div>
  );
}

export const Cloud = ({ x, y, w, slow }) => (
  <svg viewBox="0 0 120 50" className="sc-cloud" style={{ left: x, top: y, width: w, animationDuration: slow ? "16s" : "11s" }}>
    <defs><linearGradient id="cl-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset=".55" stopColor="#f4f7fd" /><stop offset="1" stopColor="#b9c6e2" /></linearGradient></defs><path d="M20 46Q2 46 2 33t17-13Q24 4 44 6q10 1 15 9 8-9 21-5 14 4 14 17 22-2 23 10 0 9-14 9z" fill="url(#cl-g)" /><path d="M24 24q3-13 18-13 9 0 13 8M66 19q10-8 19-1M12 34q2-8 10-9" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" opacity=".95" /><path d="M30 40q14 4 28 0M70 38q14 5 30 1" stroke="#a9b8da" strokeWidth="2.4" fill="none" strokeLinecap="round" opacity=".55" />
  </svg>
);

const STARS = Array.from({ length: 46 }, (_, i) => [(i * 73.7) % 100, (i * i * 13.3) % 62, 1 + ((i * 7) % 5) / 3]);
/** Fixed stars; two groups of them blink, each on its own layer. */
export const Stars = () => [0, 1, 2].map((g) => (
  <svg key={g} className={`sc-fill ${g ? `sc-blink sc-d${g}` : ""}`} viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" stroke="#fff" strokeLinecap="round">
    {STARS.filter((_, i) => i % 3 === g).map(([x, y, r]) => <path key={`${x}${y}`} d={`M${x} ${y}h.001`} strokeWidth={r * 1.5} vectorEffect="non-scaling-stroke" />)}
  </svg>
));

/** The day's pieces thrown out from behind the drawing: each flies its own way, some towards you. */
export function Outburst({ art, count = 14, fx = "mo-out" }) {
  if (!art) return null;
  return (
    <div className="sc-hero mo-center">
      {Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2 + (i % 2) * 0.2;
        const far = 34 + ((i * 7) % 5) * 7;
        return (
          <svg key={i} className={fx} viewBox="0 0 32 32" overflow="visible"
            style={{ "--a": `${Math.round((i / count) * 360)}deg`, "--x": `${(Math.cos(a) * far).toFixed(1)}vw`, "--y": `${(Math.sin(a) * far * 0.72).toFixed(1)}vh`, "--k": (1 + ((i * 5) % 4) * 0.55).toFixed(2), "--t": `${(i % 2 ? 1 : -1) * (90 + i * 23)}deg`, animationDelay: `${(1.5 + (i % 5) * 0.06).toFixed(2)}s` }}>
            {art.sprites[i % art.sprites.length]}
          </svg>
        );
      })}
    </div>
  );
}
