import { tone } from "../tone";
import { Arm, Eyes, Mouth } from "./rig";
const buddy = {
  name: "party bear", hello: "Is there cake?",
  say: { approve: "Hooray! Approved!", reject: "Aw. Have some cake anyway.", delete: "Swept up.", save: "Wrapped and saved.", fail: "Oops. Try again?" },
  exit: "balloon", ouch: ["Hehe, stop it.", "I am full of cake!"], last: "Uh oh. Too much cake…", back: "Pop! New one, same bear.", wheee: "I can fly!",
  Draw: () => (
    <g>
      <g className="bd-cape"><path d="M86 118Q112 92 104 50" stroke="#7a5a48" strokeWidth="1.2" fill="none" /><ellipse cx="104" cy="32" rx="14" ry="17" fill={tone("#e8386d")} /><ellipse cx="99" cy="26" rx="3.5" ry="5.5" fill="#fff" opacity=".5" /></g>
      <path d="M32 134q0-52 28-52t28 52z" fill={tone("#a9744a")} /><ellipse cx="60" cy="118" rx="18" ry="20" fill={tone("#e3c39a")} />
      <Arm side={-1} sleeve="#a9744a" hand="#8a5a36" w={12} /><Arm side={1} sleeve="#a9744a" hand="#8a5a36" w={12} />
      <circle cx="36" cy="38" r="12" fill={tone("#a9744a")} /><circle cx="84" cy="38" r="12" fill={tone("#a9744a")} /><circle cx="36" cy="38" r="6" fill={tone("#e3c39a")} /><circle cx="84" cy="38" r="6" fill={tone("#e3c39a")} /><circle cx="60" cy="58" r="28" fill={tone("#b98455")} /><ellipse cx="60" cy="70" rx="15" ry="11" fill={tone("#e9cfa9")} /><Eyes y={54} gap={12} r={6.5} /><ellipse cx="60" cy="64" rx="5" ry="3.5" fill={tone("#33201a")} /><Mouth y={70} />
      <path d="M60 2L42 34q18 7 36 0z" fill={tone("#0b9ba5")} /><path d="M54 13l13 7M48 23l23 10" stroke="#ffd23f" strokeWidth="4" /><circle cx="60" cy="3" r="5" fill={tone("#ffd23f")} /><path d="M46 88l14 7 14-7v14l-14-7-14 7z" fill={tone("#e8386d")} />
    </g>
  ),
};
export default buddy;
