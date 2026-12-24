import { tone } from "../tone";
const Fly = ({ a, b }) => (
  <g><g><path d="M16 15Q4-3 1 8t15 9zM16 15Q28-3 31 8t-15 9z" fill={tone(a)} /><path d="M16 17Q4 18 6 26t10-7zM16 17q12 1 10 9t-10-7z" fill={tone(b)} /><circle cx="7" cy="9" r="2" fill="#fff" opacity=".8" /><circle cx="25" cy="9" r="2" fill="#fff" opacity=".8" /></g><path d="M16 9v16M16 9l-3-5M16 9l3-5" stroke="#2c1f5e" strokeWidth="1.5" strokeLinecap="round" /></g>
);
const art = {
  // a present that will not stay shut
  Load: () => (
    <g>
      <path d="M60 0L20 66M60 0L100 66" stroke="#3c2a78" strokeWidth="1.3" />
      <g transform="translate(22 26) scale(1.05)"><Fly a="#ff9a6b" b="#ffd166" /></g><g transform="translate(62 14) scale(1.25)"><Fly a="#9b6be0" b="#d6bcff" /></g>
      <path d="M22 70h76v40q0 4-4 4H26q-4 0-4-4z" fill={tone("#35b6a5")} /><path d="M54 70h12v44H54z" fill={tone("#ffd166")} />
      <g transform="rotate(-7 16 66)"><rect x="16" y="58" width="88" height="13" rx="3" fill={tone("#2a9488")} /><path d="M54 58h12v13H54z" fill={tone("#ffbf3d")} /></g>
    </g>
  ),
  flap: true,
  sprites: [<Fly key="a" a="#9b6be0" b="#d6bcff" />, <Fly key="b" a="#ff9a6b" b="#ffd166" />, <Fly key="c" a="#ffffff" b="#c9f5ee" />, <Fly key="d" a="#e056a0" b="#ffb8dc" />],
};
export default art;
