import { tone } from "../tone";
const Mimosa = ({ c = "#ffd43b" }) => <g fill={tone(c)}><circle cx="16" cy="16" r="8" />{Array.from({ length: 12 }, (_, i) => <circle key={i} cx="16" cy="6.5" r="1.5" transform={`rotate(${i * 30} 16 16)`} />)}</g>;
const Petal = ({ c }) => <path d="M16 3q11 11 0 26Q5 14 16 3z" fill={tone(c)} />;
const dots = [[38, 34], [52, 26], [68, 25], [82, 33], [30, 48], [46, 42], [60, 38], [75, 42], [90, 48], [40, 56], [54, 53], [68, 53], [82, 57]];
const art = {
  // mimosa, the flower of the day
  Load: () => (
    <g>
      <path d="M60 0L60 24" stroke="#ffdd55" strokeWidth="1.4" />
      <g stroke="#2f9e64" strokeWidth="2.5" fill="none">{dots.map(([x, y]) => <path key={`${x}${y}`} d={`M60 96Q${(x + 60) / 2} 74 ${x} ${y}`} />)}</g>
      <path d="M22 62q12-2 20 10-14 2-20-10zM98 62q-12-2-20 10 14 2 20-10z" fill={tone("#3bb574")} />
      {dots.map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="8.5" fill={i % 2 ? "#ffd43b" : "#ffe47a"} /><circle cx={x - 2} cy={y - 2} r="3" fill="#fff6c7" opacity=".7" /></g>)}
      <path d="M38 72h44L68 116H52z" fill={tone("#fff")} /><path d="M38 72h22l-3 44h-5z" fill={tone("#eadcf5")} /><path d="M43 88h34l-2.5 8h-29z" fill={tone("#8e44ad")} /><path d="M60 92l-12 10 2-12zM60 92l12 10-2-12z" fill={tone("#a95fc7")} />
    </g>
  ),
  sprites: [<Mimosa key="a" />, <Petal key="b" c="#d9a6ee" />, <Mimosa key="c" c="#fff0a0" />, <Petal key="d" c="#ffffff" />],
};
export default art;
