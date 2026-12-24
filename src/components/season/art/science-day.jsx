import { tone } from "../tone";
const Atom = ({ c }) => <g fill="none" stroke={c} strokeWidth="1.5">{[0, 60, 120].map((r) => <ellipse key={r} cx="16" cy="16" rx="13" ry="5" transform={`rotate(${r} 16 16)`} />)}<circle cx="16" cy="16" r="2.6" fill={tone(c)} stroke="none" /></g>;
const Bubble = ({ c }) => <g><circle cx="16" cy="16" r="9" fill={c} opacity=".28" /><circle cx="16" cy="16" r="9" fill="none" stroke={c} strokeWidth="1.5" /><path d="M10.5 14q1-3.5 4.5-4.5" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinecap="round" /></g>;
const art = {
  Load: () => (
    <g>
      <path d="M60 0L50 22M60 0L70 22" stroke="#8ff5cf" strokeWidth="1.4" />
      <path d="M48 24v24L20 98q-5 12 8 14h64q13-2 8-14L72 48V24z" fill="#dffaff" opacity=".28" />
      <path d="M35.5 72h49L99 98q5 12-7 14H28q-12-2-7-14z" fill={tone("#2fe0ae")} /><path d="M35.5 72q12 7 24.5 0t24.5 0l4 7H31.5z" fill={tone("#a8ffdf")} />
      <path d="M48 24v24L20 98q-5 12 8 14h64q13-2 8-14L72 48V24" fill="none" stroke="#ecffff" strokeWidth="3" /><path d="M43 23h34" stroke="#ecffff" strokeWidth="5" strokeLinecap="round" />
      <g className="ev-a-steam" fill={tone("#ecffff")}><circle cx="50" cy="94" r="5" /><circle cx="68" cy="86" r="3.5" /><circle cx="75" cy="100" r="4" /><circle cx="60" cy="60" r="3" /><circle cx="63" cy="46" r="2" /></g>
    </g>
  ),
  sprites: [<Bubble key="a" c="#8ff5cf" />, <Atom key="b" c="#7ad7ff" />, <Bubble key="c" c="#7ad7ff" />, <Atom key="d" c="#ffd166" />],
};
export default art;
