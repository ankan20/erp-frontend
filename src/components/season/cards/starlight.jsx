import { tone } from "../tone";
import { Bit } from "./parts";

const PTS = [[206, 102], [235, 174], [313, 179], [254, 229], [272, 305], [206, 264], [140, 305], [158, 229], [99, 179], [177, 174]];
const SKY = Array.from({ length: 60 }, (_, i) => [(i * 97) % 480, (i * i * 11) % 420, 0.7 + (i % 4) * 0.6, 0.35 + (i % 4) * 0.18]);
const Dots = ({ from }) => SKY.filter((_, i) => i % 5 === from).map(([x, y, r, o]) => <circle key={`${x}${y}`} cx={x} cy={y} r={r} opacity={o} />);
const card = {
  action: "Make a wish", done: "Wish received. The stars rearranged themselves a little.",
  Scene: () => (
    <>
      <Bit>
        <defs><radialGradient id="mn" cx=".35" cy=".3"><stop offset="0" stopColor="#fffbe6" /><stop offset=".7" stopColor="#ffe49a" /><stop offset="1" stopColor="#e9b04f" /></radialGradient></defs>
        <g fill={tone("#fff")}><Dots from={2} /><Dots from={3} /><Dots from={4} /></g>
        <path d="M430 48a58 58 0 1 0 26 92A49 49 0 1 1 430 48z" fill="url(#mn)" />
        <path d="M0 452q90-40 190-16t290-24v108H0z" fill={tone("#120b36")} /><path d="M0 482q160-26 480-4v42H0z" fill={tone("#0a0622")} />
        <g fill={tone("#0a0622")} stroke="#0a0622" strokeLinecap="round"><path d="M300 372l58-40 9 13-58 40z" /><path d="M356 328l14-9 12 18-14 9z" /><path d="M326 366l-20 74M326 366l4 76M326 366l28 72" strokeWidth="5" /><circle cx="276" cy="366" r="13" /><path d="M262 440l2-42q1-20 16-20 14 0 18 18l12-8 4 7-16 14 2 31z" /></g>
      </Bit>
      <Bit className="ev-a-glow"><g fill={tone("#fff")}><Dots from={0} /></g></Bit><Bit className="ev-a-glow ev-a-late"><g fill={tone("#fff")}><Dots from={1} /></g></Bit>
      <Bit box={[90, 96, 232, 220]}><path className="cs-lines" pathLength="1" d={`M${PTS.map((p) => p.join(" ")).join("L")}z`} fill="none" stroke="#ffe9ad" strokeWidth="2.4" /></Bit>
      {PTS.map(([x, y], i) => <Bit key={x + y} box={[x - 16, y - 16, 32, 32]} className="cs-star" style={{ transitionDelay: `${0.5 + i * 0.09}s` }}><path transform={`translate(${x} ${y})`} d="M0-15Q1.8-1.8 15 0 1.8 1.8 0 15-1.8 1.8-15 0-1.8-1.8 0-15z" fill={tone("#fff6d2")} /></Bit>)}
      <Bit box={[-12, -50, 136, 64]} className="cs-shoot"><path d="M0 0l120-46" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity=".7" /><path d="M0-12Q2-2 12 0 2 2 0 12-2 2-12 0-2-2 0-12z" fill={tone("#fff")} /></Bit>
    </>
  ),
};
export default card;
