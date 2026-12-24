import { tone } from "../tone";
const Spark = ({ c }) => <g fill={tone(c)}>{Array.from({ length: 16 }, (_, i) => <circle key={i} cx="16" cy={i % 2 ? 7 : 2} r={i % 2 ? 0.9 : 1.3} transform={`rotate(${i * 22.5} 16 16)`} />)}</g>;
const cabins = ["#ffd23f", "#ff5d8f", "#3ed6c5", "#ffffff", "#ffd23f", "#ff5d8f", "#3ed6c5", "#ffffff"];
const art = {
  // the big wheel, turning
  Load: () => (
    <g>
      <path d="M60 0v14" stroke="#ffe27a" strokeWidth="1.6" /><path d="M60 58L36 114M60 58l24 56M32 114h56" stroke="#ffe27a" strokeWidth="4" strokeLinecap="round" />
      <g className="ev-a-turn">
        <g fill="none" stroke="#fff"><circle cx="60" cy="58" r="40" strokeWidth="2.5" /><circle cx="60" cy="58" r="33" strokeWidth="1" opacity=".7" />{cabins.map((_, i) => <path key={i} d="M60 58V18" strokeWidth="1.3" transform={`rotate(${i * 45} 60 58)`} />)}</g>
        {cabins.map((c, i) => <g key={i} transform={`rotate(${i * 45} 60 58)`}><circle cx="60" cy="18" r="8" fill={tone(c)} /><circle cx="60" cy="18" r="3.5" fill="#231052" opacity=".5" /></g>)}
      </g>
      <circle cx="60" cy="58" r="8" fill={tone("#ff5d8f")} /><circle cx="60" cy="58" r="3.5" fill={tone("#fff")} />
    </g>
  ),
  sprites: [<Spark key="a" c="#ffe27a" />, <Spark key="b" c="#ff9ab9" />, <Spark key="c" c="#8ff0e4" />],
};
export default art;
