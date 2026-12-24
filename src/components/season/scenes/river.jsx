import { Cloud, GroundFill, Hero } from "./parts";

const HILLS = [["M0 220V130l130-70 120 56 150-96 170 110 160-84 140 70 170-90 160 90v104z", 0.3], ["M0 220v-50q150-50 300-14t320-20 300 24 280-10v70z", 0.55]];
const AFLOAT = [[4, 5, 30], [15, 11, 22], [27, 3, 36], [40, 10, 20], [58, 10, 20], [70, 3, 36], [83, 11, 24], [93, 5, 32]];

/** Still water at first light: far hills, slow ripples, the day's own flowers or drops afloat. */
export default function River({ art }) {
  return (
    <>
      <Cloud x="4%" y="14%" w="20vh" slow /><Cloud x="80%" y="9%" w="18vh" slow />
      <Hero art={art} enter="drift" idle="bob" halo />
      {HILLS.map(([d, opacity], i) => <svg key={d} className={`sc-land sc-far sc-up sc-d${i}`} viewBox="0 0 1200 220" preserveAspectRatio="none"><GroundFill id={`gr${i}`} lift={40} /><path opacity={opacity} d={d} fill={`url(#gr${i})`} /></svg>)}
      {/* something jumps */}
      <div className="mo-leap"><svg viewBox="0 0 120 60"><defs><linearGradient id="fi-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffb347" /><stop offset=".5" stopColor="#ff6a2b" /><stop offset="1" stopColor="#ffe3c2" /></linearGradient><linearGradient id="fi-f" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stopColor="#ff7a2b" /><stop offset="1" stopColor="#ffd9a0" stopOpacity=".8" /></linearGradient></defs><path d="M10 30Q-6 14-22 4-14 20-18 30-14 40-22 56-6 46 10 30z" fill="url(#fi-f)" /><path d="M44 13Q56-10 80-2 78 8 76 14z" fill="url(#fi-f)" /><path d="M56 47q4 14 18 16 0-10-4-17z" fill="url(#fi-f)" /><path d="M4 30Q32 0 74 11q24 5 38 19-14 14-38 19Q32 60 4 30z" fill="url(#fi-b)" />{Array.from({ length: 24 }, (_, i) => <path key={i} d={`M${22 + (i % 8) * 7.5} ${21 + Math.floor(i / 8) * 7}q4 3 0 6`} stroke="#b3400e" strokeWidth="1.1" fill="none" opacity=".5" />)}<path d="M82 14q-8 16 0 33" stroke="#b3400e" strokeWidth="1.8" fill="none" opacity=".7" /><path d="M64 32q-12 4-14 13 12-1 18-9z" fill="#ff8a3c" /><circle cx="95" cy="25" r="4.6" fill="#fff" /><circle cx="96" cy="25" r="2.8" fill="#1d1a26" /><circle cx="97" cy="24" r="1" fill="#fff" /><path d="M112 30q-6 3-9 1" stroke="#8a2f0a" strokeWidth="1.6" fill="none" /><path d="M28 18Q50 6 78 14" stroke="#fff" strokeWidth="2.4" fill="none" opacity=".6" strokeLinecap="round" /></svg></div>
      {[0, 1].map((n) => <div key={n} className={`mo-splash mo-s${n}`}>{[-52, -28, 0, 28, 52].map((x, i) => <i key={x} style={{ "--x": `${x}px`, "--y": `${-60 - (i % 2) * 34}px` }} />)}</div>)}
      <div className="sc-water">{[12, 34, 58, 80].map((t, i) => <i key={t} style={{ top: `${t}%`, animationDelay: `${-i * 1.7}s`, opacity: 0.6 - i * 0.09 }} />)}</div>
      {art && AFLOAT.map(([x, b, s], i) => (
        <div key={x} className="sc-lamp" style={{ left: `${x}%`, bottom: `${b}vh`, width: `${s / 5}vh`, animationDelay: `${0.5 + i * 0.13}s` }}><div className="sc-idle-bob" style={{ animationDelay: `${-i * 0.6}s` }}><svg viewBox="0 0 32 32" overflow="visible">{art.sprites[i % art.sprites.length]}</svg></div></div>
      ))}
    </>
  );
}
