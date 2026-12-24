import { tone } from "../tone";
import { Arm, Eyes } from "./rig";
const buddy = {
  name: "owl", hello: "Who? You. Welcome.",
  say: { approve: "Full marks!", reject: "See me after class.", delete: "Wiped off the board.", save: "Noted neatly.", fail: "Check your working." },
  exit: "moult", ouch: ["Hoo! Manners.", "Ruffled. Properly ruffled."], last: "I shall be in the library!", back: "Back. Feathers counted.", wheee: "I can do this myself, you know!",
  Draw: () => (
    <g>
      <path d="M26 134V62q0-34 34-34t34 34v72z" fill={tone("#8a5f3c")} /><path d="M36 134v-26q0-18 24-18t24 18v26z" fill={tone("#e6cda4")} /><path d="M46 106q4 5 8 0M58 106q4 5 8 0M70 106q4 5 8 0M52 116q4 5 8 0M64 116q4 5 8 0M46 126q4 5 8 0M58 126q4 5 8 0M70 126q4 5 8 0" stroke="#b08a58" strokeWidth="2" fill="none" strokeLinecap="round" />
      <Arm side={-1} x={30} y={82} w={14} sleeve="#6e4829" hand="#6e4829" /><Arm side={1} x={30} y={82} w={14} sleeve="#6e4829" hand="#6e4829" />
      <circle cx="46" cy="58" r="16" fill={tone("#e6cda4")} /><circle cx="74" cy="58" r="16" fill={tone("#e6cda4")} /><Eyes y={58} gap={14} r={10} /><path d="M46 46a12 12 0 1 0 .1 0M74 46a12 12 0 1 0 .1 0M58 57q2-2 4 0" fill="none" stroke="#2a2a35" strokeWidth="2" /><path d="M60 64l6 7-6 9-6-9z" fill={tone("#f2a53c")} />
      <path d="M60 12L16 28l44 16 44-16z" fill={tone("#23303c")} /><path d="M36 36v10q24 12 48 0V36L60 44z" fill={tone("#33434f")} /><path d="M100 29v18" stroke="#ffe27a" strokeWidth="2.5" /><circle cx="100" cy="49" r="4" fill={tone("#ffe27a")} />
    </g>
  ),
};
export default buddy;
