import { tone } from "../tone";
const Petal = ({ c }) => <path d="M16 3q12 9 2 26-1 1-3 0Q3 13 16 3z" fill={tone(c)} />;
const Rose = ({ c, d, x = 0, y = 0, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><g fill={tone(c)}>{[0, 72, 144, 216, 288].map((r) => <ellipse key={r} cx="16" cy="9" rx="8" ry="7.5" transform={`rotate(${r} 16 16)`} />)}</g><circle cx="16" cy="16" r="7.5" fill={tone(d)} /><path d="M12 16q0-5 5-4 4 1 3 5-2 3-5 1-1-2 1-3" stroke="#fff" strokeWidth="1.3" fill="none" opacity=".75" strokeLinecap="round" /></g>
);
const art = {
  // a hanging basket of roses
  Load: () => (
    <g>
      <path d="M60 0L18 74M60 0L102 74M60 0v50" stroke="#6d1237" strokeWidth="1.3" />
      <g fill={tone("#5fa866")}><path d="M22 72q-18 2-18 22 16-2 22-16zM98 72q18 2 18 22-16-2-22-16zM36 46q-12-12-24-4 6 14 22 12zM84 46q12-12 24-4-6 14-22 12z" /></g>
      <Rose c="#ff8fb0" d="#e8386d" x={8} y={44} s={1.1} /><Rose c="#fff0f4" d="#ffb3c6" x={40} y={26} s={1.25} /><Rose c="#e8386d" d="#a3104e" x={76} y={44} s={1.1} /><Rose c="#e8386d" d="#a3104e" x={28} y={52} s={1.05} /><Rose c="#ff8fb0" d="#e8386d" x={56} y={52} s={1.1} />
      <path d="M18 80h84q-4 34-42 36Q22 114 18 80z" fill={tone("#b5733c")} /><path d="M20 90h80M24 100h72M34 80l8 32M52 80l3 36M68 80l-3 36M86 80l-8 32" stroke="#7c4720" strokeWidth="1.6" /><rect x="14" y="76" width="92" height="7" rx="3.5" fill={tone("#d08b4e")} />
    </g>
  ),
  sprites: [<Petal key="a" c="#e8386d" />, <Petal key="b" c="#ffd3de" />, <Rose key="c" c="#ff8fb0" d="#e8386d" />, <Petal key="d" c="#ff7fa3" />],
};
export default art;
