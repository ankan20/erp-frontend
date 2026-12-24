import { tone } from "../tone";
import { Arm, Eyes, Mouth } from "./rig";
const HAIR = Array.from({ length: 22 }, (_, i) => { const s = i % 2 ? 1 : -1; const k = Math.floor(i / 2); return [`M${60 + s * (18 + k * 0.9)} ${44 + k}Q${60 + s * (30 + (k % 4) * 2.4)} ${74 + k * 1.4} ${60 + s * (22 + k * 2.1)} ${100 + (k % 5) * 3.4}`, ["#8a2c0a", "#c2480f", "#ea7424", "#ffa04a"][(i * 3) % 4]]; });
const buddy = {
  name: "witch", hello: "Boo! Only me.",
  say: { approve: "Spell approved!", reject: "Back into the cauldron.", delete: "Poof! Gone.", save: "Brewed and saved.", fail: "That spell fizzled." },
  exit: "poof", ouch: ["Hey! Mind the hat.", "One more and I vanish."], last: "That's it. Poof!", back: "Missed me? Took the broom.", wheee: "Wheee, no broom!",
  Draw: () => (
    <g>
      {HAIR.map((h, i) => <path key={i} d={h[0]} stroke={h[1]} strokeWidth="3.4" fill="none" strokeLinecap="round" />)}<path d="M32 134Q32 84 60 84t28 50z" fill={tone("#4a1a6e")} /><path d="M46 90l14 14 14-14-14-5z" fill={tone("#9bd13c")} /><path d="M36 120h48v7H35z" fill={tone("#1c0f2c")} /><rect x="54" y="118" width="12" height="11" rx="2" fill="none" stroke="#ffbc5c" strokeWidth="2.6" />
      <Arm side={-1} sleeve="#4a1a6e" hand="#a9cf74" /><Arm side={1} sleeve="#4a1a6e" hand="#a9cf74"><path d="M99 128l9-30" stroke="#6b3d18" strokeWidth="3" strokeLinecap="round" /><path className="bd-spark" d="M108 86l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill={tone("#ffe27a")} /></Arm>
      <circle cx="60" cy="56" r="25" fill={tone("#a9cf74")} /><circle cx="42" cy="64" r="4.5" fill="#e98b6d" opacity=".55" /><circle cx="78" cy="64" r="4.5" fill="#e98b6d" opacity=".55" /><path d="M58 53q-1 7-4 9 4 3 9 0-1-5-2-9z" fill={tone("#8fb857")} /><circle cx="63.5" cy="60" r="1.3" fill="#5d7f34" /><path d="M45 40q6-4 11-1M64 39q5-3 11 1" stroke="#8a2c0a" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <Eyes y={51} gap={11} r={7} /><Mouth y={67} />
      <path d="M22 40q38-14 76 0-4 6-10 4-28-9-56 0-6 2-10-4z" fill={tone("#1c0f2c")} /><path d="M38 36Q44 6 70 0q-8 8-2 14 10 10 14 22-22-6-44 0z" fill={tone("#1c0f2c")} /><path d="M39 33q21-7 42 0l1 5q-22-7-44 0z" fill={tone("#ff7a1a")} />
    </g>
  ),
};
export default buddy;
