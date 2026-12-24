import { tone } from "../tone";
import { Bit, Group } from "./parts";

// A proper cake: three round tiers with icing that has run, cream, cherries, and candles to blow out.
const Tier = ({ x, y, rx, ry, h, fill, drip, id }) => {
  const n = Math.round(rx / 9);
  const s = (rx * 2) / n;
  const runs = Array.from({ length: n }, (_, i) => { const d = 13 + ((i * 7) % 4) * 6; return `v${d}a${s * 0.28} ${s * 0.28} 0 0 0 ${s * 0.56} 0v${-d + 5}a${s * 0.22} ${s * 0.22} 0 0 1 ${s * 0.44} 0v-5`; }).join("");
  return (
    <g>
      <defs><linearGradient id={id}><stop offset="0" stopColor="#000" stopOpacity=".26" /><stop offset=".25" stopColor="#fff" stopOpacity=".22" /><stop offset=".6" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".32" /></linearGradient></defs>
      <path d={`M${x - rx} ${y}v${h}a${rx} ${ry} 0 0 0 ${rx * 2} 0v${-h}z`} fill={tone(fill)} /><path d={`M${x - rx} ${y}v${h}a${rx} ${ry} 0 0 0 ${rx * 2} 0v${-h}z`} fill={`url(#${id})`} />
      <g transform={`translate(0 ${ry * 0.55})`}><path d={`M${x - rx} ${y - ry * 0.55}${runs}z`} fill={tone(drip)} /></g>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} fill={tone(drip)} /><ellipse cx={x - rx * 0.2} cy={y - ry * 0.25} rx={rx * 0.55} ry={ry * 0.4} fill="#fff" opacity=".22" />
      {Array.from({ length: Math.round(rx / 6) }, (_, i) => { const a = (i / Math.round(rx / 6)) * Math.PI; const px = x - Math.cos(a) * rx * 0.97; const py = y + h + Math.sin(a) * ry * 0.95; return <circle key={i} cx={px} cy={py} r="7" fill={tone("#fffaf2")} stroke="#e8d3c4" strokeWidth=".8" />; })}
    </g>
  );
};
const CANDLES = [[214, 146], [240, 138], [266, 146]];
const card = {
  action: "Blow out the candles", done: "Wish made. We hope it comes true before the next one.",
  Scene: ({ on, look }) => {
    const [low, mid, top] = look.cake;
    return (
      <>
        <Bit>
          <g opacity=".5">{[[70, 90, 34], [400, 70, 46], [350, 170, 22], [110, 190, 26], [250, 50, 18]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#fff" opacity=".35" />)}</g>
          <ellipse cx="240" cy="462" rx="170" ry="26" fill="#000" opacity=".16" />
          <path d="M205 420h70l16 40H189z" fill={tone("#f4f1ee")} /><path d="M240 420h35l16 40h-51z" fill={tone("#d7d0cc")} /><ellipse cx="240" cy="460" rx="58" ry="10" fill={tone("#fff")} /><ellipse cx="240" cy="418" rx="168" ry="25" fill={tone("#e4dcd8")} /><ellipse cx="240" cy="412" rx="168" ry="25" fill={tone("#fffdfb")} />
        </Bit>
        <Bit box={[100, 306, 280, 126]} className="wc-tier"><Tier id="t1" x={240} y={330} rx={138} ry={22} h={72} fill={tone(low)} drip="#fff4ea" /></Bit>
        <Bit box={[136, 236, 208, 108]} className="wc-tier wc-t2"><Tier id="t2" x={240} y={256} rx={100} ry={17} h={66} fill={tone(mid)} drip="#5a2618" /></Bit>
        <Bit box={[172, 172, 136, 92]} className="wc-tier wc-t3"><Tier id="t3" x={240} y={192} rx={64} ry={12} h={56} fill={tone(top)} drip={low} />
          {[196, 284].map((x) => <g key={x}><circle cx={x} cy="184" r="9" fill={tone("#c8102e")} /><circle cx={x - 3} cy="181" r="2.4" fill="#fff" opacity=".8" /></g>)}</Bit>
        <Group className="wc-tier wc-t4">
          <Bit box={[204, 128, 72, 64]}>{CANDLES.map(([x, y], i) => <g key={x}><path d={`M${x - 4} ${y}h8v42h-8z`} fill={tone("#fff")} /><path d={`M${x - 4} ${y + 8}l8-6v7l-8 6zM${x - 4} ${y + 22}l8-6v7l-8 6zM${x - 4} ${y + 36}l8-6v7l-8 6z`} fill={i === 1 ? low : mid} /><path d={`M${x} ${y}v-6`} stroke="#3a2a20" strokeWidth="1.6" /></g>)}</Bit>
          {CANDLES.map(([x, y], i) => (on
            ? <Bit key={`s${x}`} box={[x - 12, y - 50, 24, 44]} className="wc-smoke"><path d={`M${x} ${y - 8}q-9-10 0-20t0-20`} fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" /></Bit>
            : <Bit key={x} box={[x - 20, y - 36, 40, 32]} className="wc-flame" style={{ animationDelay: `${-i * 0.23}s` }}><circle cx={x} cy={y - 16} r="20" fill="#ffd76a" opacity=".3" /><path d={`M${x} ${y - 34}q11 15 0 29-11-14 0-29z`} fill={tone("#ff9320")} /><path d={`M${x} ${y - 22}q5 8 0 16-5-8 0-16z`} fill={tone("#fff6c9")} /></Bit>))}
        </Group>
      </>
    );
  },
};
export default card;
