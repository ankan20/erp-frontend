import { tone } from "../tone";
import { Bit, Group } from "./parts";

const C = [240, 236];
const card = {
  action: "Start the wheel", done: "Round it goes. Best seat is at the top, and it is yours.",
  Scene: ({ look }) => (
    <>
      <Bit>
      <g fill={tone("#fff")}>{Array.from({ length: 30 }, (_, i) => <circle key={i} cx={(i * 101) % 480} cy={(i * i * 13) % 200} r={1 + (i % 3) * 0.5} opacity=".6" />)}</g>
      <path d="M20 448V360l50-44 50 44v88zM360 448V360l50-44 50 44v88z" fill={tone("#fff")} /><path d="M20 360l50-44 50 44zM360 360l50-44 50 44z" fill={tone(look.colors[1])} /><path d="M37 360h17v88H37zM71 360h17v88H71zM377 360h17v88h-17zM411 360h17v88h-17z" fill={tone(look.colors[1])} /><path d="M70 316v-22l20 7-20 8M410 316v-22l20 7-20 8" fill={tone(look.colors[0])} />
      <path d={`M${C[0]} ${C[1]}L150 452M${C[0]} ${C[1]}L330 452`} stroke="#ffe27a" strokeWidth="13" strokeLinecap="round" /><path d="M120 446h240v14H120z" fill={tone("#4a1a6a")} />
      </Bit>
      <Group className="cs-wheel">
        <Bit>
        <g fill="none" stroke="#fff"><circle cx={C[0]} cy={C[1]} r="152" strokeWidth="7" /><circle cx={C[0]} cy={C[1]} r="128" strokeWidth="3" opacity=".7" />{Array.from({ length: 8 }, (_, i) => <path key={i} d={`M${C[0]} ${C[1]}V84`} strokeWidth="4" transform={`rotate(${i * 45} ${C})`} />)}</g>
        </Bit>
        {[0, 1, 2].map((g) => <Bit key={g} className={`sc-chase sc-c${g}`}>{Array.from({ length: 8 }, (_, i) => { const a = ((i * 3 + g) / 24) * Math.PI * 2; return <circle key={i} cx={C[0] + Math.cos(a) * 140} cy={C[1] + Math.sin(a) * 140} r="6" fill={tone(look.colors[g])} />; })}</Bit>)}
        {Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; const x = C[0] + Math.sin(a) * 152; const y = C[1] - Math.cos(a) * 152; const c = look.colors[i % 3]; return <Bit key={i} box={[x - 24, y, 48, 48]} className="cs-cabin"><g transform={`translate(${x} ${y})`}><path d="M0 0v10" stroke="#fff" strokeWidth="4" /><path d="M-22 10h44l-6-14h-32z" fill={tone(c)} /><path d="M-19 26h38v8q0 12-12 12H-7q-12 0-12-12z" fill={tone(c)} /><path d="M-17 10v18M17 10v18" stroke="#fff" strokeWidth="3" /><circle cx="-6" cy="22" r="6" fill={tone("#c48361")} /><circle cx="7" cy="21" r="6" fill={tone("#8a5a3c")} /></g></Bit>; })}
      </Group>
      <Bit>
      <circle cx={C[0]} cy={C[1]} r="24" fill={tone(look.colors[1])} /><circle cx={C[0]} cy={C[1]} r="12" fill={tone("#fff")} /><path d="M0 456h480v64H0z" fill={tone("#16083a")} />
      </Bit>
    </>
  ),
};
export default card;
