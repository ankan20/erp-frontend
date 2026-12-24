import { tone } from "../tone";
const Fly = ({ a, b }) => <g><path d="M16 16Q4 0 2 9t14 9zM16 16Q28 0 30 9t-14 9z" fill={tone(a)} /><path d="M16 17Q5 18 7 25t9-6zM16 17q11 1 9 8t-9-6z" fill={tone(b)} /><path d="M16 9v16" stroke="#12351c" strokeWidth="1.8" strokeLinecap="round" /></g>;
const Leaf = ({ c }) => <g><path d="M4 26Q4 8 28 6 27 27 4 26z" fill={tone(c)} /><path d="M4 26L20 13" stroke="#fff" strokeWidth="1.2" opacity=".7" /></g>;
const art = {
  // a young tree on its way to the ground
  Load: () => (
    <g>
      <path d="M60 0L32 82M60 0L88 82" stroke="#12351c" strokeWidth="1.3" />
      <path d="M60 86V34" stroke="#7a4a26" strokeWidth="5" strokeLinecap="round" /><path d="M60 62L44 50M60 54l15-11" stroke="#7a4a26" strokeWidth="3" strokeLinecap="round" />
      <g fill={tone("#4c9a3a")}><circle cx="42" cy="46" r="13" /><circle cx="78" cy="41" r="13" /><circle cx="60" cy="28" r="17" /></g><g fill={tone("#7cc452")}><circle cx="38" cy="42" r="7" /><circle cx="55" cy="22" r="9" /><circle cx="75" cy="37" r="7" /></g>
      <path d="M32 82h56q0 32-28 34Q32 114 32 82z" fill={tone("#8a5a33")} /><path d="M32 82h56q0 5-1 9H33q-1-4-1-9z" fill={tone("#6b4323")} /><path d="M36 97l48 0M42 106h36M46 90l10 24M74 90l-10 24" stroke="#c99a68" strokeWidth="1.3" />
    </g>
  ),
  flap: true,
  sprites: [<Fly key="a" a="#ff9a3c" b="#ffd166" />, <Leaf key="b" c="#3f8f3a" />, <Fly key="c" a="#5b8def" b="#a9c8ff" />, <Leaf key="d" c="#a8c93a" />],
};
export default art;
