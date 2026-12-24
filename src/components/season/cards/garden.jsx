import { tone } from "../tone";
import { Bit, Group } from "./parts";

const Rose = ({ x, y, s, c, d, i }) => (
  <Bit box={[x - 36, y - 36, 72, 72]} className="cs-bloom" style={{ transitionDelay: `${i * 0.13}s`, "--s": s }}><g transform={`translate(${x} ${y})`}>
    {[0, 60, 120, 180, 240, 300].map((r) => <ellipse key={r} cy="-19" rx="16" ry="17" fill={tone(c)} transform={`rotate(${r})`} />)}{[30, 102, 174, 246, 318].map((r) => <ellipse key={r} cy="-12" rx="12" ry="12" fill={d} opacity=".75" transform={`rotate(${r})`} />)}
    <circle r="11" fill={tone(d)} /><path d="M-6 1q0-8 7-7 7 2 5 9-3 6-9 3-3-4 1-6" stroke="#fff" strokeWidth="1.8" fill="none" opacity=".7" strokeLinecap="round" />
  </g></Bit>
);
const ROSES = [[120, 250, 1.1], [190, 196, 1.35], [272, 168, 1.6], [350, 214, 1.25], [156, 318, 1], [236, 262, 1.5], [318, 292, 1.2], [392, 300, 0.95], [84, 336, 0.85]];
const card = {
  action: "Water the garden", done: "Look at that. Everything opened at once, for you.",
  Scene: ({ look }) => (
    <>
      <Bit>
      <circle cx="392" cy="86" r="46" fill="#fff" opacity=".7" /><path d="M0 330q120-60 240-30t240-20v240H0z" fill="#fff" opacity=".28" />
      <g fill="none" stroke="#3f7d46" strokeWidth="6" strokeLinecap="round">{ROSES.map(([x, y]) => <path key={x} d={`M240 460Q${(x + 240) / 2} ${y + 130} ${x} ${y}`} />)}</g>
      <g fill={tone("#4f9a56")}>{ROSES.map(([x, y], i) => <path key={x} d={`M${(x * 2 + 240) / 3} ${y + 58}q${i % 2 ? 34 : -34}-22 ${i % 2 ? 46 : -46} 10 ${i % 2 ? -26 : 26} 14 ${i % 2 ? -46 : 46}-10z`} />)}</g>
      </Bit>
      <Bit box={[150, 394, 180, 114]}>
        <path d="M164 412h152l-20 82q-2 10-12 10h-88q-10 0-12-10z" fill={tone("#c9683c")} /><path d="M240 412h76l-20 82q-2 10-12 10h-44z" fill={tone("#9c4a26")} /><rect x="154" y="398" width="172" height="26" rx="6" fill={tone("#dc7d4e")} />
      </Bit>
      {ROSES.map(([x, y, s], i) => <Rose key={x} x={x} y={y} s={s} i={i} c={[look.colors[0], look.colors[1], "#fff"][i % 3]} d={["#a3104e", look.colors[0], "#ffb3c6"][i % 3]} />)}
      <Group className="cs-can"><Bit box={[0, 80, 170, 94]}><path d="M20 96h86l-8 74H30z" fill={tone("#7fb8c9")} /><path d="M62 96h44l-8 74H62z" fill={tone("#5a95a8")} /><path d="M98 130l52-34 8 8-56 52z" fill={tone("#7fb8c9")} /><path d="M146 84l22 22-8 6-20-20z" fill={tone("#a9d6e3")} /><path d="M24 104Q-14 120 28 152" fill="none" stroke="#5a95a8" strokeWidth="9" /></Bit>
        <Bit box={[160, 100, 50, 70]} className="cs-drops"><path d="M172 112l10 26M182 104l16 30M164 122l4 26M178 146l8 22M196 140l12 24" stroke="#e6f8ff" strokeWidth="4" strokeLinecap="round" /></Bit></Group>
    </>
  ),
};
export default card;
