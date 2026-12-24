import { tone } from "../tone";
import { Arm, Eyes, Mouth } from "./rig";
const buddy = {
  name: "astronaut", hello: "Do you read me?",
  say: { approve: "You are go for launch!", reject: "Abort. Try the next window.", delete: "Jettisoned.", save: "Logged, mission control.", fail: "We have a small problem." },
  exit: "drift", ouch: ["Easy on the suit.", "Suit breach! Almost."], last: "Lost… my… footing…", back: "Re-entry complete.", wheee: "Zero gravity!",
  Draw: () => (
    <g>
      <rect x="24" y="82" width="72" height="50" rx="12" fill={tone("#9aa5bd")} /><path d="M32 134q0-50 28-50t28 50z" fill={tone("#f4f6fb")} /><rect x="46" y="100" width="28" height="18" rx="4" fill={tone("#d3daea")} /><circle cx="53" cy="109" r="3.5" fill={tone("#e2504f")} /><path d="M60 106h10M60 111h10" stroke="#3d7fd6" strokeWidth="2.5" /><path d="M34 90h10v4H34z" fill={tone("#ff8a1f")} /><path d="M34 94h10v3.5H34z" fill={tone("#fff")} /><path d="M34 97.5h10v4H34z" fill={tone("#138808")} />
      <Arm side={-1} sleeve="#e4e9f4" hand="#ff8a1f" w={12} /><Arm side={1} sleeve="#e4e9f4" hand="#ff8a1f" w={12} />
      <circle cx="60" cy="52" r="34" fill={tone("#f4f6fb")} /><circle cx="60" cy="53" r="26" fill={tone("#1b2a52")} /><circle cx="60" cy="55" r="22" fill={tone("#c48361")} /><path d="M38 52q2-20 22-20t22 20q-10-10-22-10T38 52z" fill={tone("#241712")} /><Eyes y={54} gap={10} r={6.5} /><Mouth y={66} /><path d="M40 44q5-13 18-15" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" opacity=".7" /><rect x="22" y="46" width="7" height="16" rx="3" fill={tone("#ff8a1f")} /><rect x="91" y="46" width="7" height="16" rx="3" fill={tone("#ff8a1f")} />
    </g>
  ),
};
export default buddy;
