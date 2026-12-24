import { tone } from "../tone";
const Spark = ({ c }) => <g fill={tone(c)}>{Array.from({ length: 12 }, (_, i) => <rect key={i} x="15" y="1.5" width="2" height={i % 2 ? 5 : 8} rx="1" transform={`rotate(${i * 30} 16 16)`} />)}</g>;
const art = {
  // the cup, a bat and the ball
  Load: () => (
    <g>
      <path d="M60 0L26 34M60 0L94 34" stroke="#fff07a" strokeWidth="1.3" />
      <g transform="rotate(32 60 70)"><rect x="54" y="4" width="12" height="30" rx="5" fill={tone("#26323b")} /><path d="M48 34h24v70q0 9-12 9t-12-9z" fill={tone("#e3b778")} /><path d="M58 38h4v70h-4z" fill={tone("#c4935a")} /></g>
      <path d="M30 32H12q0 30 24 32M90 32h18q0 30-24 32" fill="none" stroke="#ffc21f" strokeWidth="6" /><path d="M28 26h64q2 46-24 54v14H52V80Q26 72 28 26z" fill={tone("#ffd23f")} /><path d="M36 32q0 28 14 38" stroke="#fff6c4" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M60 36l4 9 9.5 1-7 6.5 2 9.5-8.5-5-8.5 5 2-9.5-7-6.5 9.5-1z" fill={tone("#e23b3b")} /><rect x="40" y="93" width="40" height="9" rx="2" fill={tone("#8a5a12")} /><rect x="34" y="102" width="52" height="11" rx="2" fill={tone("#5c3a0a")} />
      <circle cx="98" cy="100" r="13" fill={tone("#c62828")} /><path d="M89 91q9 8 11 21M93 88.5q9 8 12 21" stroke="#fff" strokeWidth="1.3" strokeDasharray="2 1.5" fill="none" />
    </g>
  ),
  sprites: [<Spark key="a" c="#fff07a" />, <Spark key="b" c="#ff8a7a" />, <Spark key="c" c="#ffffff" />],
};
export default art;
