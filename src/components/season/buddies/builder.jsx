import { tone } from "../tone";
import { Arm, Eyes, Mouth } from "./rig";
const buddy = {
  name: "builder", hello: "Helmet on? Good.",
  say: { approve: "Good to pour!", reject: "Back to the drawing.", delete: "Cleared from site.", save: "Fixed and level.", fail: "Hold on, check that joint." },
  exit: "trapdoor", ouch: ["Oi! Helmet, luckily.", "Mind the edge!"], last: "Who left that hatch op…", back: "Took the hoist back up.", wheee: "Man overboard!",
  Draw: () => (
    <g>
      <path d="M34 134q0-50 26-50t26 50z" fill={tone("#ff7a00")} /><path d="M46 88l4 46h-8l-4-34zM74 88l-4 46h8l4-34z" fill={tone("#fff3a0")} /><path d="M36 112h48v7H35z" fill={tone("#fff3a0")} />
      <Arm side={-1} sleeve="#2d5f9a" hand="#a86b48" /><Arm side={1} sleeve="#2d5f9a" hand="#a86b48"><path d="M97 122l-3-30" stroke="#8a5a33" strokeWidth="4" strokeLinecap="round" /><path d="M84 86h22v10H84z" fill={tone("#6b7480")} /></Arm>
      <circle cx="60" cy="58" r="25" fill={tone("#b97a56")} /><Eyes y={56} gap={11} r={7} /><path d="M48 68q6-4 12 0 6-4 12 0-5 5-12 2-7 3-12-2z" fill={tone("#2a1c14")} /><Mouth y={74} />
      <path d="M32 46q0-28 28-28t28 28z" fill={tone("#ffc400")} /><path d="M54 46V18q0-4 6-4t6 4v28z" fill={tone("#e0a800")} /><path d="M27 45h66q5 0 5 4t-6 4H28q-6 0-6-4t5-4z" fill={tone("#ffd23f")} />
    </g>
  ),
};
export default buddy;
