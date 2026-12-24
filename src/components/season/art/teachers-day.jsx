import { tone } from "../tone";
const Pencil = ({ c }) => <g transform="rotate(40 16 16)"><rect x="12.5" y="7" width="7" height="17" fill={tone(c)} /><rect x="12.5" y="3" width="7" height="4.5" rx="1.5" fill={tone("#ff9a8b")} /><path d="M12.5 24h7L16 31z" fill={tone("#f4dfc0")} /><path d="M14.8 28.7h2.4L16 31z" fill={tone("#222")} /></g>;
const Chalk = ({ t }) => <text x="16" y="23" textAnchor="middle" fontSize="19" fontWeight="700" fill="#f6f4e8">{t}</text>;
const art = {
  // books and an apple
  Load: () => (
    <g>
      <path d="M60 0L16 106M60 0L104 106" stroke="#ffe680" strokeWidth="1.3" />
      <path d="M60 32q-4-8 2-14" stroke="#7a4a26" strokeWidth="3" fill="none" strokeLinecap="round" /><path d="M63 24q10-8 15 0-8 7-15 0z" fill={tone("#7cc452")} />
      <path d="M60 33q-19-8-20 11 1 20 14 21 6-2 6-2t6 2q13-1 14-21-1-19-20-11z" fill={tone("#e23b3b")} /><path d="M46 41q2-5 7-5" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" opacity=".7" />
      <rect x="28" y="65" width="66" height="14" rx="2" fill={tone("#3f7fd0")} /><rect x="34" y="68" width="60" height="8" fill={tone("#fff8e6")} />
      <rect x="20" y="79" width="74" height="14" rx="2" fill={tone("#f2b134")} /><rect x="20" y="82" width="68" height="8" fill={tone("#fff8e6")} />
      <rect x="25" y="93" width="76" height="13" rx="2" fill={tone("#b0413e")} /><rect x="31" y="96" width="70" height="7" fill={tone("#fff8e6")} /><rect x="8" y="106" width="104" height="5" rx="2" fill={tone("#6e4524")} />
    </g>
  ),
  sprites: [<Pencil key="a" c="#ffc93c" />, <Chalk key="b" t="a+b" />, <Pencil key="c" c="#9ad7f5" />, <Chalk key="d" t="√x" />, <Chalk key="e" t="ABC" />],
};
export default art;
