import { tone } from "../tone";
const Air = ({ a, b }) => <g><path d="M16 2q11 0 11 11 0 6-8 11h-6q-8-5-8-11Q5 2 16 2z" fill={tone(a)} /><path d="M16 2q5 2 5 11 0 6-3 11h-4q-3-5-3-11 0-9 5-11z" fill={tone(b)} /><path d="M13 24l.5 3M19 24l-.5 3" stroke="#0d3550" strokeWidth=".8" /><rect x="13" y="27" width="6" height="4" rx="1" fill={tone("#8a5a33")} /></g>;
const Cloud = () => <path d="M8 24q-6 0-6-5t6-5q1-7 8-7t8 6q6 0 6 6t-6 5z" fill="#fff" opacity=".9" />;
const art = {
  Load: () => (
    <g>
      <path d="M60 0v6" stroke="#2a6a8f" strokeWidth="1.6" />
      <path d="M60 4q42 0 42 40 0 22-28 40H46Q18 66 18 44 18 4 60 4z" fill={tone("#ff7043")} /><path d="M60 4q26 4 28 40 0 24-18 40H50Q32 68 32 44 34 8 60 4z" fill={tone("#ffca3a")} /><path d="M60 4q12 8 12 40 0 24-7 40H55q-7-16-7-40 0-32 12-40z" fill={tone("#1f9d94")} />
      <path d="M30 24q4-10 13-14" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" opacity=".6" /><path d="M46 84h28l-3 5H49z" fill={tone("#b03a10")} /><path d="M50 89l2 10M70 89l-2 10" stroke="#2a6a8f" strokeWidth="1.5" /><path className="ev-a-glow" d="M60 88q4 5 0 9-4-4 0-9z" fill={tone("#ff8a1f")} />
      <path d="M48 98h24l-2 18H50z" fill={tone("#a8693a")} /><path d="M49 104h22M50 110h20" stroke="#7c4720" strokeWidth="1.3" /><rect x="46" y="96" width="28" height="4" rx="2" fill={tone("#7c4720")} />
    </g>
  ),
  sprites: [<Air key="a" a="#ff7043" b="#ffca3a" />, <Cloud key="b" />, <Air key="c" a="#1f9d94" b="#bff0e6" />, <Cloud key="d" />, <Air key="e" a="#5b8def" b="#ffffff" />],
};
export default art;
