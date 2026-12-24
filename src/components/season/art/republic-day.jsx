import Fighter from "../figures/Jet";
import { tone } from "../tone";
// fly-past: a jet with one colour of smoke
const Jet = ({ c, n }) => (
  <g><defs><linearGradient id={`rj-${n}`}><stop offset="0" stopColor={c} stopOpacity="0" /><stop offset="1" stopColor={c} /></linearGradient></defs><path d="M-64 15q34-5 68 0v4q-34 4-68 0z" fill={`url(#rj-${n})`} /><svg x="0" y="6" width="50" height="21" overflow="visible"><Fighter id={`rf${n}`} /></svg></g>
);
const art = {
  // the 24-spoke wheel
  Load: () => (
    <g>
      <path d="M60 0L36 34M60 0L84 34" stroke="#0b1f5c" strokeWidth="1.4" />
      <circle cx="60" cy="70" r="44" fill={tone("#fff")} /><circle cx="60" cy="70" r="40" fill="none" stroke="#0b1f8c" strokeWidth="5" />
      <g className="ev-a-turn" fill={tone("#0b1f8c")}>{Array.from({ length: 24 }, (_, i) => <g key={i} transform={`rotate(${i * 15} 60 70)`}><path d="M59.4 64L58.3 50 60 32.5 61.7 50 60.6 64z" /><circle cx="60" cy="33.6" r="1.7" transform="rotate(7.5 60 70)" /></g>)}</g>
      <circle cx="60" cy="70" r="7" fill={tone("#0b1f8c")} />
    </g>
  ),
  sprites: [<Jet key="a" n={1} c="#ff8a1f" />, <Jet key="b" n={2} c="#ffffff" />, <Jet key="c" n={3} c="#2a9d3a" />],
};
export default art;
