import { tone } from "../tone";
const Balloon = ({ c }) => (
  <g><path d="M16 21q-2 5 1 10" stroke="#5a0f35" strokeWidth=".8" fill="none" /><ellipse cx="16" cy="11.5" rx="8.5" ry="10" fill={tone(c)} /><path d="M14 21h4l-2-2.4z" fill={tone(c)} /><ellipse cx="13" cy="7.5" rx="2" ry="3" fill="#fff" opacity=".55" /></g>
);
const art = {
  Load: () => (
    <g>
      <path d="M60 0L18 92M60 0L102 92" stroke="#5a0f35" strokeWidth="1.4" />
      <rect x="12" y="92" width="96" height="6" rx="2" fill={tone("#5a0f35")} />
      <rect x="22" y="70" width="76" height="22" rx="4" fill={tone("#e8386d")} />
      <path d="M22 76q6.3 9 12.7 0t12.7 0 12.7 0 12.7 0 12.7 0 12.5 0V74a4 4 0 0 0-4-4H26a4 4 0 0 0-4 4z" fill={tone("#fff")} />
      <rect x="32" y="50" width="56" height="20" rx="4" fill={tone("#0b9ba5")} />
      <path d="M32 56q5.6 8 11.2 0t11.2 0 11.2 0 11.2 0 11.2 0V54a4 4 0 0 0-4-4H36a4 4 0 0 0-4 4z" fill={tone("#ffe08a")} />
      <g fill={tone("#fff")}><rect x="43" y="36" width="4" height="14" /><rect x="58" y="33" width="4" height="17" /><rect x="73" y="36" width="4" height="14" /></g>
      <g className="ev-a-glow" fill={tone("#ff8a1f")}><path d="M45 27q4 5 0 8-4-3 0-8z" /><path d="M60 23q4.5 6 0 9-4.5-3 0-9z" /><path d="M75 27q4 5 0 8-4-3 0-8z" /></g>
    </g>
  ),
  sprites: [
    <rect key="a" x="11" y="7" width="8" height="16" rx="1" fill={tone("#e8386d")} />,
    <path key="b" d="M8 6q9 4 3 10t4 11" stroke="#0b9ba5" strokeWidth="3.5" fill="none" strokeLinecap="round" />,
    <circle key="c" cx="16" cy="16" r="5" fill={tone("#fff")} />,
    <Balloon key="d" c="#c2185b" />,
    <rect key="e" x="9" y="11" width="13" height="7" rx="1" fill={tone("#0b9ba5")} />,
    <path key="f" d="M16 5l3 7 7.5.6-5.7 5 1.8 7.4L16 21l-6.6 4 1.8-7.4-5.7-5L13 12z" fill={tone("#fff3c4")} />,
  ],
};
export default art;
