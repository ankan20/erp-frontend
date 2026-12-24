import { Cloud, GroundFill, Hero, Outburst } from "./parts";

const HILLS = [["M0 120Q160 20 360 90T760 70t440 40v150H0z", 0.28], ["M0 170q190-90 430-30t420-10 350 20v110H0z", 0.5], ["M0 215q260-70 560-25t640-25v95H0z", 1]];
const SPOTS = [[4, 13, 40], [13, 20, 30], [22, 9, 46], [33, 16, 28], [66, 15, 30], [76, 8, 46], [86, 19, 32], [94, 11, 42]];

/** Morning in a field: hills slide up, the day's own flowers come out of the ground. */
export default function Meadow({ art }) {
  return (
    <>
      <Cloud x="6%" y="9%" w="19vh" /><Cloud x="74%" y="5%" w="24vh" slow /><Cloud x="62%" y="25%" w="12vh" />
      <Outburst art={art} fx="mo-swirl" count={16} />
      <Hero art={art} enter="grow" halo />
      {HILLS.map(([d, opacity], i) => <svg key={d} className={`sc-land sc-up sc-d${i}`} viewBox="0 0 1200 260" preserveAspectRatio="none"><GroundFill id={`gm${i}`} lift={34} /><path opacity={opacity} d={d} fill={`url(#gm${i})`} /></svg>)}
      {art && SPOTS.map(([x, b, s], i) => (
        <div key={x} className="sc-sprout" style={{ left: `${x}%`, bottom: `${b * 0.62}vh`, width: `${s / 7}vh`, animationDelay: `${0.7 + ((i * 5) % 8) * 0.09}s` }}>
          <svg viewBox="0 0 32 60" overflow="visible"><path d="M16 30q-3 16 0 30M16 48q-9-2-11-9 9 0 11 9z" fill="none" stroke="var(--ev-ground)" strokeWidth="2.6" /><g>{art.sprites[i % art.sprites.length]}</g></svg>
        </div>
      ))}
    </>
  );
}
