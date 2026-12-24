import { tone } from "../tone";
import { Arm, Eyes, Mouth } from "./rig";
const buddy = {
  name: "robot", hello: "Systems nominal.",
  say: { approve: "Tolerance check: passed.", reject: "Recalculating…", delete: "Memory freed.", save: "Write complete.", fail: "Error. Not mine, surely." },
  exit: "shutdown", ouch: ["Bzzt. Please do not touch.", "Warranty void."], last: "Sys… tem… fail…", back: "Rebooted. What year is it?", wheee: "Altitude. Unexpected.",
  Draw: () => (
    <g>
      <path d="M60 26V10" stroke="#7b8aa3" strokeWidth="4" /><circle className="bd-spark" cx="60" cy="9" r="6" fill={tone("#ffb13d")} />
      <rect x="32" y="84" width="56" height="54" rx="10" fill={tone("#c3cede")} /><path d="M60 84h18q10 0 10 10v44H60z" fill={tone("#a4b2c8")} /><rect x="42" y="94" width="36" height="22" rx="4" fill={tone("#0d2a52")} /><path d="M46 106h6l4-7 5 12 4-7h9" stroke="#8fd0ff" strokeWidth="2" fill="none" /><circle cx="48" cy="124" r="3.5" fill={tone("#e2504f")} /><circle cx="60" cy="124" r="3.5" fill={tone("#ffd23f")} /><circle cx="72" cy="124" r="3.5" fill={tone("#3ecf8e")} />
      <Arm side={-1} x={30} sleeve="#8d9cb5" hand="#5c6b85" /><Arm side={1} x={30} sleeve="#8d9cb5" hand="#5c6b85" />
      <rect x="27" y="50" width="7" height="16" rx="3" fill={tone("#7b8aa3")} /><rect x="86" y="50" width="7" height="16" rx="3" fill={tone("#7b8aa3")} /><rect x="32" y="26" width="56" height="54" rx="14" fill={tone("#dbe4f0")} /><path d="M60 26h14q14 0 14 14v26q0 14-14 14H60z" fill={tone("#c3cede")} /><rect x="38" y="36" width="44" height="36" rx="10" fill={tone("#0d2a52")} />
      <Eyes y={50} gap={11} r={6.5} white="#8ff0ff" ink="#04203c" /><g className="bd-lit"><Mouth y={62} ink="#8ff0ff" /></g>
    </g>
  ),
};
export default buddy;
