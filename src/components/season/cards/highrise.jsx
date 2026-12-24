import { tone } from "../tone";
import { Bit } from "./parts";

const FLOORS = Array.from({ length: 11 }, (_, i) => 420 - i * 26);
const SPARKS = [[82, 96, "#ffd06b"], [404, 74, "#8fc0ff"], [388, 190, "#ff9d8a"], [94, 214, "#ffffff"]];
const card = {
  action: "Switch on the lights", done: "Top floor reached. The whole town can see it is your day.",
  Scene: () => (
    <>
      <Bit>
      <defs><linearGradient id="hb"><stop offset="0" stopColor="#0d2247" /><stop offset=".3" stopColor="#2f5fa6" /><stop offset="1" stopColor="#0a1935" /></linearGradient></defs>
      <g fill="#0b1a3a" opacity=".55"><path d="M0 460V300h60v-50h54v90h40v120zM480 460V280h-56v-60h-50v110h-36v130z" /></g>
      <path d="M160 446V150h160v296z" fill="url(#hb)" /><path d="M176 150V126h128v24z" fill={tone("#0d2247")} /><path d="M238 126V72h4v54z" fill={tone("#5f7fb5")} />
        {FLOORS.map((y) => <g key={y}><path d={`M160 ${y + 17}h160v3H160z`} fill="#0a1935" opacity=".6" />{Array.from({ length: 6 }, (_, i) => <rect key={i} x={171 + i * 24} y={y - 1} width="17" height="15" rx="1" fill={tone("#122a56")} />)}</g>)}
        <path d="M0 446h480v74H0z" fill={tone("#060e22")} />
      </Bit>
      {SPARKS.map(([x, y, c], n) => <Bit key={x} box={[x - 48, y - 48, 96, 96]} className="cs-firework" style={{ transitionDelay: `${1.1 + n * 0.22}s` }}><g transform={`translate(${x} ${y})`} stroke={c} strokeWidth="3" strokeLinecap="round">{Array.from({ length: 14 }, (_, i) => <path key={i} d={i % 2 ? "M0-14v-14" : "M0-18v-28"} transform={`rotate(${i * 25.7})`} />)}</g></Bit>)}
      <Bit box={[232, 62, 16, 16]} className="ev-a-glow"><circle cx="240" cy="70" r="6" fill={tone("#ff5a3c")} /></Bit>
      {FLOORS.map((y, f) => <Bit key={y} box={[168, y - 2, 144, 17]} className="cs-floor" style={{ transitionDelay: `${f * 0.09}s` }}>{Array.from({ length: 6 }, (_, i) => ((i * 5 + f * 3) % 7 !== 0 ? <rect key={i} x={171 + i * 24} y={y - 1} width="17" height="15" rx="1" fill={(i + f) % 4 ? "#ffdf8a" : "#fff6d6"} /> : null))}</Bit>)}
      <Bit box={[182, 129, 116, 19]} className="cs-floor" style={{ transitionDelay: "1s" }}><rect x="182" y="129" width="116" height="19" rx="3" fill={tone("#ff8a1f")} /><text x="240" y="144" textAnchor="middle" fontSize="15" fontWeight="800" fill="#fff" letterSpacing="1">YOUR DAY</text></Bit>
      <Bit box={[0, 460, 480, 8]} className="cs-floor"><path fill={tone("#ffd06b")} d="M40 462h30v4H40zM120 462h30v4h-30zM200 462h30v4h-30zM280 462h30v4h-30zM360 462h30v4h-30zM440 462h30v4h-30z" /></Bit>
    </>
  ),
};
export default card;
