import { tone } from "../tone";
import { Arm, Eyes, Mouth } from "./rig";
const buddy = {
  name: "tiger", hello: "Jai Hind!",
  say: { approve: "Shabash! Approved.", reject: "Never mind. Once more.", delete: "Off the field.", save: "Safe and sound.", fail: "Grr. Not this time." },
  exit: "pounce", ouch: ["Grr. That tickles.", "Careful, I bite. Biscuits."], last: "Catch me first!", back: "Went round the block.", wheee: "Flying tiger!",
  Draw: () => (
    <g>
      <path d="M34 134q0-52 26-52t26 52z" fill={tone("#f2912c")} /><path d="M46 134q0-34 14-34t14 34z" fill={tone("#fff3e0")} /><path d="M35 108l10 3-11 4zM85 108l-10 3 11 4zM36 122l9 2-10 4zM84 122l-9 2 10 4z" fill={tone("#33201a")} />
      <Arm side={-1} sleeve="#f2912c" hand="#fff3e0" w={11} /><Arm side={1} sleeve="#f2912c" hand="#fff3e0" w={11} />
      <circle cx="37" cy="34" r="11" fill={tone("#f2912c")} /><circle cx="83" cy="34" r="11" fill={tone("#f2912c")} /><circle cx="37" cy="35" r="6" fill={tone("#33201a")} /><circle cx="83" cy="35" r="6" fill={tone("#33201a")} />
      <ellipse cx="60" cy="55" rx="30" ry="27" fill={tone("#f2912c")} /><path d="M60 28l4 11h-8zM48 31l6 10-7-2zM72 31l-6 10 7-2zM30 52l11 3-11 4zM90 52l-11 3 11 4zM32 64l10 1-8 5zM88 64l-10 1 8 5z" fill={tone("#33201a")} />
      <ellipse cx="60" cy="68" rx="17" ry="12" fill={tone("#fff3e0")} /><Eyes y={51} gap={12} r={7} /><path d="M55 60h10l-5 6z" fill={tone("#c2475a")} /><Mouth y={69} />
      <path d="M37 80q23 12 46 0v5q-23 12-46 0z" fill={tone("#ff8a1f")} /><path d="M37 85q23 12 46 0v4q-23 12-46 0z" fill={tone("#fff")} /><path d="M37 89q23 12 46 0v5q-23 12-46 0z" fill={tone("#138808")} />
    </g>
  ),
};
export default buddy;
