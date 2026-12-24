import Earth from "../figures/Earth";
import Lander from "../figures/Lander";
import { Lin, Rad, seeded } from "../figures/parts";
import { Hero, Stars } from "./parts";

const CRATERS = (() => { const r = seeded(31); return Array.from({ length: 30 }, () => { const x = r() * 1200, k = Math.abs(x - 600) / 600, top = 25 + k * k * 85; return [x, top + 14 + r() * (170 - top), 8 + r() * r() * 58]; }); })();
/** Above the air: the craft climbs on its flame, or comes down on the Moon with the Earth overhead. */
export default function Space({ event, art }) {
  const landing = event.id === "space-day", earth = event.id === "earth-day";
  return (
    <>
      <Stars />
      {!landing && !earth && <svg className="sc-planet" viewBox="0 0 200 200"><defs><Rad id="sc-pl" stops={[[0, "#ffffff"], [0.18, event.colors[1]], [1, event.sky[1]]]} /><Lin id="sc-rg" x2={1} y2={0} stops={[[0, event.colors[2], 0.1], [0.5, event.colors[2], 0.95], [1, event.colors[2], 0.2]]} /></defs><ellipse cx="100" cy="100" rx="96" ry="22" fill="none" stroke="url(#sc-rg)" strokeWidth="9" transform="rotate(-18 100 100)" /><circle cx="100" cy="100" r="60" fill="url(#sc-pl)" /><path d="M44 82q56 18 114-6M41 100q60 22 118-2M46 122q50 14 106 0" stroke="#fff" strokeWidth="4" fill="none" opacity=".2" /><g transform="rotate(-18 100 100)"><clipPath id="sc-rf"><path d="M-10 100h220v60h-220z" /></clipPath><ellipse cx="100" cy="100" rx="96" ry="22" fill="none" stroke="url(#sc-rg)" strokeWidth="9" clipPath="url(#sc-rf)" /></g></svg>}
      {/* the jump to light speed */}
      {!landing && <svg className="mo-warp" viewBox="-100 -100 200 200">{Array.from({ length: 44 }, (_, i) => <path key={i} d={`M0 ${-16 - ((i * 7) % 20)}V${-46 - ((i * 13) % 50)}`} stroke={i % 5 ? "#fff" : event.colors[0]} strokeWidth={0.4 + (i % 3) * 0.3} strokeLinecap="round" transform={`rotate(${i * 8.18})`} />)}</svg>}
      <i className="sc-meteor" /><i className="sc-meteor sc-m2" />
      {landing || earth ? <div className="sc-hero sc-earth"><div className="sc-in-pop"><Earth /></div></div> : <Hero art={art} enter="launch" idle="hover" />}
      <svg className="sc-land sc-moonland sc-up sc-d0" viewBox="0 0 1200 200" preserveAspectRatio="none">
        <defs><Lin id="sc-gr" stops={earth ? [[0, "#3f8f5f"], [0.4, "#1c5a3f"], [1, "#0a2a20"]] : landing ? [[0, "#e4e6ee"], [0.3, "#a5a9bb"], [1, "#4d5166"]] : [[0, event.colors[2]], [0.12, event.ground], [1, "#000"]]} /><Lin id="sc-cr" x1={0} x2={1} stops={[[0, "#1a1c2b", 0.62], [0.6, "#5b5f75", 0.3], [1, "#ffffff", 0.55]]} /></defs>
        <path d="M0 110Q600-60 1200 110v90H0z" fill="url(#sc-gr)" />{!earth && CRATERS.map(([x, y, s], i) => <ellipse key={i} cx={x} cy={y} rx={s} ry={s * 0.2} fill="url(#sc-cr)" opacity={landing ? 0.9 : 0.4} />)}
      </svg>
      {landing && <><div className="sc-lander-shadow fg-lander-ground" /><div className="sc-lander"><Lander /></div></>}
    </>
  );
}
