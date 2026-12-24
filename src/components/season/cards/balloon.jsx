import { tone } from "../tone";
import { Bit, Group } from "./parts";

const card = {
  action: "Untie the ropes", done: "Up you go. Wave to the office on your way.",
  Scene: ({ look }) => (
    <>
      <Bit>
      <defs><radialGradient id="ba" cx=".34" cy=".28" r=".85"><stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset=".45" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".34" /></radialGradient></defs>
      <g fill={tone("#fff")}><path opacity=".9" d="M20 130q-24 0-20-22 6-18 26-14 10-24 36-16 18 6 18 22 26-4 26 16 0 14-18 14zM360 90q-20 0-18-18 6-16 24-12 8-20 30-14 16 6 16 18 22-4 22 14 0 12-16 12z" /></g>
      <path d="M0 440q120-50 240-26t240-14v120H0z" fill={tone("#8cc97a")} /><path d="M0 470q170-34 480-10v60H0z" fill={tone("#5fa85a")} />
      <path d="M124 440h12v22h-12zM342 440h12v22h-12z" fill={tone("#7c4720")} />
      </Bit>
      <Bit box={[130, 390, 220, 66]} className="cs-ropes"><path d="M210 396L132 452M270 396l78 56" fill="none" stroke="#7c4720" strokeWidth="3" /></Bit>
      <Group className="cs-lift"><Bit box={[100, 38, 280, 382]}>
        <path d="M240 40c92 0 138 62 138 130 0 58-54 96-88 142H190c-34-46-88-84-88-142C102 102 148 40 240 40z" fill={tone(look.colors[0])} />
        <path d="M240 40c62 0 92 62 92 130 0 58-34 96-56 142h-72c-22-46-56-84-56-142 0-68 30-130 92-130z" fill={tone(look.colors[1])} /><path d="M240 40c30 0 44 62 44 130 0 58-16 96-26 142h-36c-10-46-26-84-26-142 0-68 14-130 44-130z" fill={tone(look.colors[2])} />
        <path d="M104 160q136 46 272 0l2 14q-138 46-276 0z" fill="#fff" opacity=".85" /><path d="M240 40c92 0 138 62 138 130 0 58-54 96-88 142H190c-34-46-88-84-88-142C102 102 148 40 240 40z" fill="url(#ba)" />
        <path d="M190 312h100l-6 12h-88z" fill={tone("#8f2f10")} /><path d="M200 324l10 40M280 324l-10 40M226 324l2 40M254 324l-2 40" stroke="#6b4323" strokeWidth="2.4" />
        <path d="M204 364h72l-6 46q-1 6-8 6h-44q-7 0-8-6z" fill={tone("#b87840")} /><path d="M206 378h68M208 392h64M222 364l3 52M240 364v52M258 364l-3 52" stroke="#82501f" strokeWidth="2.2" /><rect x="198" y="358" width="84" height="10" rx="5" fill={tone("#8a5528")} /><circle cx="226" cy="346" r="10" fill={tone("#b97a56")} /><path d="M216 344q0-12 10-12t10 12z" fill={tone("#2a1c1c")} /><path d="M234 356l14-22" stroke="#b97a56" strokeWidth="5" strokeLinecap="round" />
      </Bit><Bit box={[230, 314, 20, 30]} className="wc-flame"><path d="M240 316q9 14 0 26-9-12 0-26z" fill={tone("#ff9320")} /></Bit></Group>
      <Bit box={[56, 226, 380, 60]} className="cs-birds"><g fill="none" stroke="#0d3550" strokeWidth="3" strokeLinecap="round"><path d="M60 250q9-10 16 0 8-10 16 0M96 280q7-8 13 0 6-8 13 0M400 240q8-9 15 0 7-9 15 0" /></g></Bit>
    </>
  ),
};
export default card;
