import { tone } from "../tone";
import { today } from "@/lib/eventDay";
const Spark = ({ c }) => (
  <g stroke={c} strokeLinecap="round">
    {Array.from({ length: 12 }, (_, i) => <path key={i} d="M16 10V2.5" strokeWidth={i % 2 ? 0.7 : 1.3} transform={`rotate(${i * 30} 16 16)`} />)}
    {Array.from({ length: 12 }, (_, i) => <circle key={`d${i}`} cx="16" cy="1.8" r=".7" fill={tone(c)} stroke="none" transform={`rotate(${i * 30 + 15} 16 16)`} />)}
  </g>
);
const art = {
  // the new year goes up in lit numbers
  Load: () => (
    <g>
      <path d="M60 0L16 46M60 0L104 46" stroke="#fff" strokeWidth="1.3" />
      <rect x="6" y="46" width="108" height="46" rx="4" fill={tone("#0b1a35")} stroke="#ffc94d" strokeWidth="2" />
      <g className="ev-a-glow" fill={tone("#ffe39a")}>{Array.from({ length: 13 }, (_, i) => <g key={i}><circle cx={12 + i * 8} cy="50.5" r="1.3" /><circle cx={12 + i * 8} cy="87.5" r="1.3" /></g>)}</g>
      <text x="60" y="80" textAnchor="middle" fontSize="33" fontWeight="800" letterSpacing="1" fill="#ffc94d" style={{ fontFamily: "var(--font-geist-sans)" }}>{today().getFullYear()}</text>
    </g>
  ),
  sprites: [<Spark key="a" c="#ffe39a" />, <Spark key="b" c="#ff9d8a" />, <Spark key="c" c="#8fe0ff" />, <Spark key="d" c="#ffffff" />],
};
export default art;
