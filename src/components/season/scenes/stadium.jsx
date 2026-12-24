import { tone } from "../tone";
import { GroundFill, Hero } from "./parts";

const CRACKS = Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * Math.PI * 2 + (i % 3) * 0.12; const p = (r, j) => `${(Math.cos(a + j) * r).toFixed(1)} ${(Math.sin(a + j) * r).toFixed(1)}`; return `M0 0L${p(22, 0.05)}L${p(48, -0.06)}L${p(78 + (i % 4) * 16, 0.05)}M${p(26, 0.05)}L${p(24, 0.55)}M${p(50, -0.06)}L${p(47, 0.45)}`; }).join("");
const LAMPS = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const Tower = ({ side }) => (
  <div className={`sc-tower sc-${side}`}>
    <i className="sc-beam" />
    <svg viewBox="0 0 80 300"><path d="M34 60h12l10 240H24zM32 110h16M30 160h20M28 210h24M26 260h28M34 60l16 50-20 50 24 50-28 50" fill="none" stroke="var(--ev-ground)" strokeWidth="4" /><rect x="4" y="4" width="72" height="58" rx="5" fill="var(--ev-ground)" /></svg>
    <svg viewBox="0 0 80 300" className="sc-flick sc-over" fill="#fffbd6">{LAMPS.map((n) => <circle key={n} cx={18 + (n % 3) * 22} cy={16 + Math.floor(n / 3) * 17} r="7" />)}</svg>
  </div>
);

/** The floodlights stutter on, the crowd does a wave, the trophy turns. */
export default function Stadium({ event, art }) {
  return (
    <>
      <Tower side="left" /><Tower side="right" />
      {/* one straight at the camera */}
      <svg className="mo-crack" viewBox="-140 -140 280 280"><path d={CRACKS} fill="none" stroke="#fff" strokeWidth="1.3" strokeLinejoin="round" /><circle r="7" fill="#fff" opacity=".8" /></svg>
      <div className="mo-ball"><svg viewBox="0 0 60 60">
        {event.birthday ? (
          <><defs><radialGradient id="sc-bl" cx=".34" cy=".28"><stop offset="0" stopColor="#ff9a8a" /><stop offset=".45" stopColor="#c62828" /><stop offset="1" stopColor="#5a0a0a" /></radialGradient></defs><circle cx="30" cy="30" r="29" fill="url(#sc-bl)" /><path d="M14 7q20 20 24 50M20 4q20 20 24 51" stroke="#fff" strokeWidth="1.8" strokeDasharray="3 2.4" fill="none" /><path d="M17 5.5q20 20 24 50.5" stroke="#7a1010" strokeWidth="1.2" fill="none" /></>
        ) : (
          <><defs><radialGradient id="sc-bl" cx=".34" cy=".28"><stop offset="0" stopColor="#ffffff" /><stop offset=".5" stopColor="#eef1f6" /><stop offset="1" stopColor="#7f8ba3" /></radialGradient></defs><circle cx="30" cy="30" r="29" fill="url(#sc-bl)" /><g fill="#9aa6bd" opacity=".5">{Array.from({ length: 30 }, (_, i) => <circle key={i} cx={12 + (i % 6) * 7.4 + (Math.floor(i / 6) % 2) * 3.6} cy={14 + Math.floor(i / 6) * 8} r="1.7" />)}</g></>
        )}
      </svg></div>
      <Hero art={art} enter="spin" idle="breathe" halo />
      <svg className="sc-land sc-stands" viewBox="0 0 1200 260" preserveAspectRatio="none"><GroundFill id="gs" lift={30} /><path d="M0 90Q600 20 1200 90v90H0z" fill="url(#gs)" /></svg>
      {[0, 1, 2, 3, 4, 5].map((g) => <svg key={g} className="sc-land sc-stands sc-wave" viewBox="0 0 1200 260" preserveAspectRatio="none" style={{ animationDelay: `${g * 0.13}s` }}>{Array.from({ length: 24 }, (_, i) => { const x = g * 200 + ((i % 8) + 0.5) * 25; return <ellipse key={i} cx={x} cy={76 + Math.floor(i / 8) * 24 - 32 * Math.sin((Math.PI * x) / 1200)} rx="8" ry="9" fill={tone(event.colors[(i * 5 + g) % 4])} />; })}</svg>)}
      <svg className="sc-land sc-stands" viewBox="0 0 1200 260" preserveAspectRatio="none"><defs><linearGradient id="gr-a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6fce62" /><stop offset=".4" stopColor="#2f9a45" /><stop offset="1" stopColor="#0f4a22" /></linearGradient><linearGradient id="gr-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9be27f" /><stop offset=".5" stopColor="#43b455" /><stop offset="1" stopColor="#176030" /></linearGradient></defs><path d="M0 170Q600 110 1200 170v90H0z" fill="url(#gr-a)" /><path d="M150 153q80-10 150-15L190 260H20zM440 131q80-3 160-1v130H372zM770 134q80 4 150 13l120 113H832zM1060 154q80 9 140 16v90h-60z" fill="url(#gr-b)" opacity=".75" /><path d="M0 172Q600 112 1200 172" fill="none" stroke="#fff" strokeWidth="3" opacity=".7" /><path d="M420 260q180-90 360 0" fill="none" stroke="#fff" strokeWidth="4" opacity=".6" /></svg>
    </>
  );
}
