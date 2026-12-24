import { tone } from "../tone";
const Sign = ({ t, c }) => <text x="16" y="25" textAnchor="middle" fontSize="26" fontWeight="800" fill={c}>{t}</text>;
const Beat = () => <g><path d="M16 28C6 21 2 15.5 2 10.5A7 7 0 0 1 16 8a7 7 0 0 1 14 2.5C30 15.5 26 21 16 28z" fill={tone("#e2504f")} /><path d="M3 15h7l3-6 4 11 3-5h9" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinejoin="round" /></g>;
const art = {
  // a ledger with a stethoscope round it
  Load: () => (
    <g>
      <path d="M60 0L22 34M60 0L98 34" stroke="#ffe0a0" strokeWidth="1.3" />
      <rect x="18" y="32" width="84" height="80" rx="5" fill={tone("#a8322f")} /><path d="M18 37a5 5 0 0 1 5-5h9v80h-9a5 5 0 0 1-5-5z" fill={tone("#7d2220")} /><path d="M36 106h64v5H36z" fill={tone("#fff6e0")} />
      <rect x="44" y="42" width="46" height="24" rx="2" fill={tone("#ffe0a0")} /><text x="67" y="61" textAnchor="middle" fontSize="19" fontWeight="800" fill="#5c1917">₹ A/c</text>
      <path d="M46 72q-1 20 14 20t14-20M60 92q0 14 14 14t15-13" fill="none" stroke="#0c3436" strokeWidth="4" strokeLinecap="round" /><circle cx="89" cy="87" r="7" fill={tone("#e9f1f2")} stroke="#0c3436" strokeWidth="3" /><path d="M43.5 72h5M71.5 72h5" stroke="#e9f1f2" strokeWidth="4" strokeLinecap="round" />
    </g>
  ),
  sprites: [<Sign key="a" t="+" c="#ffe0a0" />, <Beat key="b" />, <Sign key="c" t="₹" c="#ffffff" />, <Sign key="d" t="%" c="#8fe6cf" />, <Sign key="e" t="=" c="#ffe0a0" />],
};
export default art;
