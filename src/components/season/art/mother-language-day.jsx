import { tone } from "../tone";
const L = ({ t, c }) => <text x="16" y="25" textAnchor="middle" fontSize="25" fontWeight="700" fill={c}>{t}</text>;
const art = {
  // the red sun, with the first letter of Bengali
  Load: () => (
    <g>
      <path d="M60 0L44 26M60 0L76 26" stroke="#ff9d8a" strokeWidth="1.4" />
      <circle cx="60" cy="68" r="46" fill={tone("#d3222a")} /><circle cx="60" cy="68" r="40" fill="none" stroke="#fff" strokeWidth="1.3" strokeDasharray="1 6" strokeLinecap="round" />
      <text x="60" y="90" textAnchor="middle" fontSize="60" fontWeight="700" fill="#fff">অ</text>
    </g>
  ),
  sprites: ["আ", "अ", "ক", "த", "A", "ਅ", "ఆ", "અ", "ا"].map((t, i) => <L key={t} t={t} c={["#ffffff", "#ff9d8a", "#f2b134"][i % 3]} />),
};
export default art;
