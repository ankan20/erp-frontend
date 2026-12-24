import { tone } from "../tone";
import { Arm, Eyes, Mouth } from "./rig";
const buddy = {
  name: "sprout", hello: "Good morning, sunshine.",
  say: { approve: "Growing nicely!", reject: "Needs a little water.", delete: "Composted.", save: "Planted safely.", fail: "Rocky soil, that." },
  exit: "wilt", ouch: ["Ow, my leaves.", "Gently! I am potted."], last: "Water… please…", back: "Rain came. All good.", wheee: "Not without my roots!",
  Draw: () => (
    <g>
      <path d="M60 44Q58 26 62 16" stroke="#3f8f3a" strokeWidth="5" fill="none" strokeLinecap="round" /><g className="bd-cape"><path d="M61 22Q38 24 34 2q26-2 27 20z" fill={tone("#5cb04a")} /><path d="M62 18Q66-4 90 2 86 24 62 18z" fill={tone("#8cc152")} /><path d="M59 20Q48 10 40 6M64 16q10-8 20-11" stroke="#fff" strokeWidth="1.5" opacity=".6" fill="none" /></g>
      <Arm side={-1} x={30} y={88} sleeve="#5cb04a" hand="#8cc152" w={7} /><Arm side={1} x={30} y={88} sleeve="#5cb04a" hand="#8cc152" w={7} />
      <path d="M26 50h68l-9 78q-1 6-8 6H43q-7 0-8-6z" fill={tone("#c9683c")} /><path d="M60 50h34l-9 78q-1 6-8 6H60z" fill={tone("#b0562e")} /><rect x="20" y="42" width="80" height="16" rx="6" fill={tone("#dc7d4e")} /><ellipse cx="60" cy="43" rx="34" ry="5" fill={tone("#5a3a24")} />
      <circle cx="40" cy="90" r="5" fill="#ff9a7a" opacity=".6" /><circle cx="80" cy="90" r="5" fill="#ff9a7a" opacity=".6" /><Eyes y={78} gap={13} r={8} /><Mouth y={93} />
    </g>
  ),
};
export default buddy;
