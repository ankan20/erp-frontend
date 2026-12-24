import { GroundFill, Hero } from "./parts";

const Spot = ({ side }) => (
  <svg className={`mo-spot mo-${side}`} viewBox="0 0 26 120" preserveAspectRatio="none"><defs><linearGradient id={`sp-${side}`} x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#fffad7" stopOpacity=".5" /><stop offset=".88" stopColor="#fffad7" stopOpacity="0" /></linearGradient></defs><path d="M11.5 120h3L26 0H0z" fill={`url(#sp-${side})`} /></svg>
);

/** The curtain opens, bulbs run round the arch, and the day takes a bow. */
export default function Stage({ event, art }) {
  const bulbs = Array.from({ length: 25 }, (_, i) => { const a = Math.PI - (i / 24) * Math.PI; return [300 + Math.cos(a) * 262, 330 - Math.sin(a) * 296, i]; });
  return (
    <>
      <div className="sc-stagearch">
        <svg viewBox="0 0 600 640" overflow="visible">
          <GroundFill id="ga" lift={42} />
          <path d="M20 640V330A280 316 0 0 1 580 330V640h-42V330A238 270 0 0 0 62 330V640z" fill="url(#ga)" />
          <path d="M20 330A280 316 0 0 1 580 330" fill="none" stroke={event.colors[3]} strokeWidth="5" /><path d="M62 330A238 270 0 0 1 538 330" fill="none" stroke={event.colors[2]} strokeWidth="4" />
        </svg>
        {[0, 1, 2].map((g) => <svg key={g} viewBox="0 0 600 640" className={`sc-over sc-chase sc-c${g}`} fill="#fff2b0">{bulbs.filter((b) => b[2] % 3 === g).map(([x, y]) => <circle key={x} cx={x} cy={y} r="7" />)}</svg>)}
      </div>
      <Hero art={art} enter="pop" idle="breathe" />
      <Spot side="l" /><Spot side="r" />
      {["l", "r"].map((side) => <div key={side} className={`mo-cannon mo-${side}`}>{Array.from({ length: 13 }, (_, i) => <i key={i} style={{ "--x": `${(side === "l" ? 1 : -1) * (8 + ((i * 11) % 13) * 3)}vw`, "--y": `${-46 - ((i * 7) % 6) * 7}vh`, "--t": `${200 + i * 60}deg`, background: event.colors[i % 4], animationDelay: `${1.55 + (i % 5) * 0.05}s` }} />)}</div>)}
      <div className="sc-curtain sc-left" style={{ "--cloth": event.colors[0] }} /><div className="sc-curtain sc-right" style={{ "--cloth": event.colors[0] }} />
      <svg className="sc-land sc-low" viewBox="0 0 1200 120" preserveAspectRatio="none" fill="var(--ev-ground)"><path d="M0 60q300-40 600 0t600 0v60H0z" /></svg>
    </>
  );
}
