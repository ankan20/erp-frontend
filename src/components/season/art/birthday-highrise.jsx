import { tone } from "../tone";
const Spark = ({ c }) => <g stroke={c} strokeLinecap="round">{Array.from({ length: 14 }, (_, i) => <path key={i} d={i % 2 ? "M16 10V6" : "M16 10V1.5"} strokeWidth="1" transform={`rotate(${i * 25.7} 16 16)`} />)}</g>;
const lit = [0, 2, 3, 5, 7, 8, 10, 11, 13, 14, 16, 18, 19];
const art = {
  // a cake with windows, or a tower with candles
  Load: () => (
    <g>
      <path d="M60 0L14 106M60 0L106 106" stroke="#ffd06b" strokeWidth="1.3" />
      <path d="M58.5 14h3v14h-3z" fill={tone("#fff")} /><path className="ev-a-glow" d="M60 3q5 7 0 11-5-4 0-11z" fill={tone("#ff8a1f")} />
      <rect x="46" y="28" width="28" height="22" rx="2" fill={tone("#ffd06b")} /><rect x="36" y="50" width="48" height="27" rx="2" fill={tone("#3d7fd6")} /><rect x="24" y="77" width="72" height="29" rx="2" fill={tone("#1f4a86")} />
      <path d="M44 28h32v4q-4 5-8 0t-8 0-8 0-8 0zM34 50h52v4q-4.3 6-8.7 0t-8.6 0-8.7 0-8.7 0-8.6 0-8.7 0zM22 77h76v4q-4.7 6-9.5 0t-9.5 0-9.5 0-9.5 0-9.5 0-9.5 0-9.5 0-9.5 0z" fill={tone("#fff")} />
      <g fill={tone("#ffe9a8")}>{lit.map((n) => (n < 5 ? <rect key={n} x={41 + n * 8} y="62" width="5" height="9" /> : <rect key={n} x={29 + (n - 5) % 8 * 8} y={n < 13 ? 88 : 97} width="5" height="6" />))}<rect x="51" y="37" width="5" height="8" fill={tone("#b0641a")} /><rect x="64" y="37" width="5" height="8" fill={tone("#b0641a")} /></g>
      <rect x="10" y="106" width="100" height="6" rx="2" fill={tone("#dfe8f5")} />
    </g>
  ),
  sprites: [<Spark key="a" c="#ffd06b" />, <Spark key="b" c="#8fc0ff" />, <Spark key="c" c="#fff" />],
};
export default art;
