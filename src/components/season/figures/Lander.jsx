import { Figure, Layer, Lin, Rad, seeded } from "./parts";

const BOX = "0 0 260 220";
// crinkled gold foil: small facets, each catching the light differently
const foil = (x0, y0, w, h, cols, rows, seed) => {
  const r = seeded(seed), jx = [], out = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) jx.push([x0 + (i / cols) * w + (i && i < cols ? (r() - 0.5) * (w / cols) * 0.8 : 0), y0 + (j / rows) * h + (j && j < rows ? (r() - 0.5) * (h / rows) * 0.8 : 0)]);
  const tone = ["#7a4a08", "#a8690f", "#d6952a", "#f0bd52", "#ffe29a", "#c27f1a", "#fff3c9"];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = jx[j * (cols + 1) + i], b = jx[j * (cols + 1) + i + 1], c = jx[(j + 1) * (cols + 1) + i + 1], d = jx[(j + 1) * (cols + 1) + i];
    const shade = Math.min(6, Math.max(0, Math.floor(r() * 7 - (i / cols) * 1.6 + 0.7)));
    out.push([`M${[a, b, c].map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L")}z`, tone[shade]], [`M${[a, c, d].map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L")}z`, tone[Math.max(0, shade - (r() > 0.5 ? 2 : -1)) % 7]]);
  }
  return out;
};
const FRONT = foil(74, 74, 112, 58, 9, 5, 5);
const Panel = ({ x, flip }) => (
  <g transform={flip ? `translate(${260 - x} 0) scale(-1 1)` : `translate(${x} 0)`}>
    <path d="M0 62l54 14v52L0 122z" fill="#c9d2e2" /><path d="M3 66l48 12.5v46L3 118z" fill="url(#ld-pv)" />
    {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${3 + i * 12} ${66 + i * 3.1}v${52 - i * 1.4}`} stroke="#8fb2ff" strokeWidth=".9" opacity=".7" />)}{[0, 1, 2, 3].map((i) => <path key={i} d={`M3 ${78 + i * 11}l48 ${11 - i * 2.4}`} stroke="#8fb2ff" strokeWidth=".9" opacity=".7" />)}
    <path d="M6 70l18 5-10 42-8-1z" fill="#fff" opacity=".26" /><path d="M54 92l12 2v7l-12-2z" fill="#8b93a6" />
  </g>
);
const Leg = ({ side, near }) => {
  const s = side, y = near ? 128 : 118, foot = near ? 98 : 62;
  return (
    <g><path d={`M${130 + s * 40} ${y - 6}L${130 + s * foot} 196M${130 + s * 52} ${y - 34}L${130 + s * (foot - 8)} 180M${130 + s * 22} ${y + 6}L${130 + s * (foot - 12)} 172`} stroke="#3c4356" strokeWidth={near ? 7 : 5} strokeLinecap="round" fill="none" /><path d={`M${130 + s * 40} ${y - 6}L${130 + s * foot} 196M${130 + s * 52} ${y - 34}L${130 + s * (foot - 8)} 180M${130 + s * 22} ${y + 6}L${130 + s * (foot - 12)} 172`} stroke={near ? "#dfe5f0" : "#98a2b8"} strokeWidth={near ? 3.4 : 2.2} strokeLinecap="round" fill="none" />
      <ellipse cx={130 + s * foot} cy="201" rx={near ? 19 : 13} ry={near ? 6 : 4} fill="#4a5164" /><ellipse cx={130 + s * foot} cy="198.5" rx={near ? 19 : 13} ry={near ? 5.5 : 3.6} fill={near ? "#e3e8f2" : "#a4adc0"} /></g>
  );
};

/** A Moon lander: gold foil, solar wings, sprung legs. The flame is its own layer and goes out on touchdown. */
export default function Lander({ className = "" }) {
  return (
    <Figure box={BOX} className={`fg-lander ${className}`}>
      <Layer box={BOX} className="fg-plume" origin="50% 65%">
        <defs><Lin id="ld-pl" stops={[[0, "#ffffff"], [0.2, "#cfeaff"], [0.55, "#5aa9ff", 0.75], [1, "#3d6bff", 0]]} /></defs>
        <path d="M112 142h36q6 44-18 92-24-48-18-92z" fill="url(#ld-pl)" /><path d="M121 142h18q3 26-9 52-12-26-9-52z" fill="#fff" opacity=".9" />
      </Layer>
      <Layer box={BOX}>
        <defs>
          <Lin id="ld-pv" x1={0} x2={1} stops={[[0, "#16296e"], [0.5, "#0b1645"], [1, "#2c4fae"]]} /><Lin id="ld-sh" x1={0} x2={1} y2={0} stops={[[0, "#fff", 0.22], [0.4, "#fff", 0], [1, "#1a0d02", 0.62]]} /><Lin id="ld-mt" x1={0} x2={1} y2={0} stops={[[0, "#6b7388"], [0.35, "#eef2f9"], [1, "#444b5e"]]} /><Rad id="ld-di" stops={[[0, "#ffffff"], [0.7, "#c4cddd"], [1, "#7e889e"]]} />
          <clipPath id="ld-bd"><path d="M88 74h84l16 16v28l-16 16H88l-16-16V90z" /></clipPath>
        </defs>
        <Leg side={-1} /><Leg side={1} />
        <Panel x={2} /><Panel x={2} flip />
        {/* engines */}
        {[96, 130, 164].map((x) => <g key={x}><path d={`M${x - 7} 132h14l5 16h-24z`} fill="url(#ld-mt)" /><ellipse cx={x} cy="148" rx="12" ry="3" fill="#1d2130" /></g>)}
        <g clipPath="url(#ld-bd)">{FRONT.map(([d, c], i) => <path key={i} d={d} fill={c} />)}<path d="M72 74h116v60H72z" fill="url(#ld-sh)" /></g><path d="M88 74h84l16 16v28l-16 16H88l-16-16V90z" fill="none" stroke="#5e3805" strokeWidth="1.6" />
        {/* deck */}
        <path d="M84 74l12-18h68l12 18z" fill="url(#ld-mt)" /><path d="M84 74l12-18h68l12 18z" fill="none" stroke="#434a5c" strokeWidth="1.3" /><path d="M102 60h56M98 67h64" stroke="#6c758a" strokeWidth="1.5" />
        <path d="M130 56V34" stroke="#c9d2e2" strokeWidth="3.5" /><path d="M112 26q18 16 36 0-3 15-18 15t-18-15z" fill="url(#ld-di)" stroke="#6c758a" /><path d="M130 30V18" stroke="#e8edf6" strokeWidth="2" /><circle className="ev-a-glow" cx="130" cy="16" r="3" fill="#ff5a3c" /><path d="M160 56V40h8v16zM92 56v-9h12v9z" fill="#aab4c7" /><circle cx="98" cy="50" r="2.4" fill="#1c2438" />
        {/* the flag, 3 : 2 */}
        <g transform="translate(114 92)"><path d="M0 0h33v22H0z" fill="#fff" /><path d="M0 0h33v7.3H0z" fill="#ff8a1f" /><path d="M0 14.7h33V22H0z" fill="#138808" /><circle cx="16.5" cy="11" r="2.8" fill="none" stroke="#0b1f8c" strokeWidth=".8" /><path d="M16.5 8.2v5.6M13.7 11h5.6M14.5 9l4 4M18.5 9l-4 4" stroke="#0b1f8c" strokeWidth=".35" /></g>
        <Leg side={-1} near /><Leg side={1} near />
      </Layer>
    </Figure>
  );
}
