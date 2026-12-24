import { GroundFill, Hero, Stars } from "./parts";

const TOWN = { viewBox: "0 0 1200 300", preserveAspectRatio: "xMidYMax slice" };
const TOWERS = [[0, 130, 90], [84, 210, 70], [150, 150, 84], [228, 260, 76], [300, 180, 92], [388, 120, 80], [730, 120, 84], [808, 200, 78], [880, 150, 90], [964, 270, 78], [1036, 190, 86], [1118, 140, 82]];

const SHELLS = [[14, 20, 26, 0], [84, 16, 30, 1], [30, 9, 20, 2], [70, 34, 22, 3], [9, 46, 18, 2], [91, 44, 20, 0]];
const Shell = ({ c }) => <g stroke={c} strokeWidth="1.6" strokeLinecap="round">{Array.from({ length: 24 }, (_, i) => <path key={i} d={i % 2 ? "M0-14V-30" : "M0-20V-47"} transform={`rotate(${i * 15})`} />)}{Array.from({ length: 12 }, (_, i) => <circle key={`d${i}`} cy="-49" r="1.3" fill={c} stroke="none" transform={`rotate(${i * 30})`} />)}</g>;

/** The town at night: windows come on tower by tower, then the sky goes off. */
export default function City({ event, art }) {
  return (
    <>
      <Stars />
      {SHELLS.map(([x, y, s, c], i) => (
        <div key={x} className="mo-shell" style={{ left: `${x}%`, top: `${y}%`, width: `${s}vh` }}>
          <i style={{ animationDelay: `${0.9 + i * 0.27}s`, background: event.colors[c] }} /><svg viewBox="-50 -50 100 100" style={{ animationDelay: `${1.25 + i * 0.27}s` }}><Shell c={["#ffd97a", "#ff8fa3", "#8fe0ff", "#ffffff"][c]} /></svg>
        </div>
      ))}
      <Hero art={art} enter="pop" idle="breathe" halo />
      <svg {...TOWN} className="sc-land sc-town sc-up sc-d0"><path d="M0 300V150h120v-40h90v70h130V90h80v100h180v-60h90v50h120V80h70v110h150v-50h170v160z" fill="var(--ev-ground)" opacity=".4" /></svg>
      <div className="sc-land sc-town sc-up sc-d1">
        <svg {...TOWN} className="sc-fill" fill="url(#gc)"><GroundFill id="gc" lift={30} />{TOWERS.map(([x, h, w]) => <g key={x}><path d={`M${x} 300V${300 - h}h${w}v${h}zM${x + w / 2 - 2} ${300 - h}v-20h4v20z`} /><path d={`M${x + w - 9} ${300 - h}h9v${h}h-9z`} fill="#000" opacity=".28" /><path d={`M${x} ${300 - h}h${w}v3h-${w}z`} fill="#fff" opacity=".22" /><circle className={x % 3 ? "ev-a-glow" : undefined} cx={x + w / 2} cy={279 - h} r="2.6" fill="#ff5a4a" /></g>)}<path d="M0 282h1200v18H0z" /></svg>
        {[0, 1, 2, 3].map((g) => (
          <svg key={g} {...TOWN} className="sc-fill sc-light" style={{ animationDelay: `${1 + g * 0.22}s` }} fill="#ffe08a">
            {TOWERS.flatMap(([x, h, w], t) => Array.from({ length: Math.floor(h / 26) * 4 }, (_, i) => ((i * 7 + t * 3) % 9 < 5 && (i + t) % 4 === g ? <rect key={`${t}-${i}`} x={x + 9 + (i % 4) * ((w - 14) / 4)} y={300 - h + 14 + Math.floor(i / 4) * 24} width="9" height="12" /> : null)))}
          </svg>
        ))}
      </div>
    </>
  );
}
