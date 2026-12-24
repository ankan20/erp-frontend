import { tone } from "../tone";
const Smile = ({ c }) => <g><circle cx="16" cy="16" r="13" fill={tone(c)} /><circle cx="11.5" cy="13" r="1.8" fill={tone("#4a2000")} /><circle cx="20.5" cy="13" r="1.8" fill={tone("#4a2000")} /><path d="M9.5 18q6.5 8 13 0" stroke="#4a2000" strokeWidth="2" fill="none" strokeLinecap="round" /></g>;
const art = {
  // the sun, in a good mood
  Load: () => (
    <g>
      <path d="M60 0v14" stroke="#8f3f00" strokeWidth="1.6" />
      <g className="ev-a-turn" fill={tone("#ff7a2f")}>{Array.from({ length: 12 }, (_, i) => <path key={i} d="M53 32L60 12l7 20z" transform={`rotate(${i * 30} 60 66)`} />)}</g>
      <circle cx="60" cy="66" r="37" fill={tone("#ffcb2e")} /><circle cx="60" cy="66" r="31" fill={tone("#ffdc5e")} /><g fill={tone("#4a2000")}><ellipse cx="48" cy="60" rx="4" ry="5.5" /><ellipse cx="72" cy="60" rx="4" ry="5.5" /></g><path d="M41 72q19 24 38 0z" fill={tone("#4a2000")} /><path d="M50 81q10 6 20 0-4 4.5-10 4.5T50 81z" fill={tone("#ff6b6b")} /><circle cx="37" cy="70" r="5" fill="#ff9a5a" opacity=".7" /><circle cx="83" cy="70" r="5" fill="#ff9a5a" opacity=".7" />
    </g>
  ),
  sprites: [<Smile key="a" c="#fff3b0" />, <Smile key="b" c="#ff9f7a" />, <Smile key="c" c="#7be0d6" />],
};
export default art;
