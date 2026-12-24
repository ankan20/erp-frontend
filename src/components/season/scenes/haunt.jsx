import Ghost from "../figures/Ghost";
import Moon from "../figures/Moon";
import Witch from "../figures/Witch";
import { Lin, Rad } from "../figures/parts";
import { Hero, Outburst, Stars } from "./parts";

const LAND = { viewBox: "0 0 1200 300", preserveAspectRatio: "xMidYMax slice" };
const Lamp = ({ x, y, s }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><ellipse cx="0" cy="17" rx="26" ry="5" fill="#ff9a2a" opacity=".35" /><path d="M-3-16q-1-8 5-10l3 3q-4 2-3 7z" fill="#4c6b22" /><ellipse cx="-10" rx="10" ry="15" fill="#b3420a" /><ellipse cx="10" rx="10" ry="15" fill="#8f3206" /><ellipse rx="11" ry="16.5" fill="#e0641a" /><path d="M-11-3l5-6 4 6zM3-3l4-6 5 6zM-13 4q13 5 26 0-4 9-13 9t-13-9z" fill="#ffe27a" /></g>
);
/** Halloween: a crooked house on the hill, and somebody on a broom crossing the moon. */
export default function Haunt({ art }) {
  return (
    <>
      <Stars />
      <Moon className="sc-moonbig" />
      <Outburst art={art} count={16} />
      <Hero art={art} enter="pop" idle="breathe" />
      <div className="sc-witch"><Witch /></div>
      <svg {...LAND} className="sc-land sc-town sc-up sc-d0"><defs><Lin id="hn-f" stops={[[0, "#4a1d4e"], [1, "#1d0a2c"]]} /></defs><path d="M0 300V214q90-34 190-20t190-6 210 14 200-24 210 16 200-10v116z" fill="url(#hn-f)" opacity=".8" /></svg>
      <svg {...LAND} className="sc-land sc-town sc-up sc-d1">
        <defs>
          <Lin id="hn-g" stops={[[0, "#2b1038"], [0.35, "#160721"], [1, "#07020d"]]} /><Lin id="hn-w" x1={0} x2={1} y2={0} stops={[[0, "#3b1f47"], [0.5, "#241030"], [1, "#0f0518"]]} /><Lin id="hn-r" stops={[[0, "#4d2a57"], [1, "#12061b"]]} /><Rad id="hn-l" cx={0.5} cy={0.5} r={0.5} stops={[[0, "#ffb545", 0.6], [1, "#ff8a1f", 0]]} /><Lin id="hn-n" stops={[[0, "#fff0a8"], [0.6, "#ffb02e"], [1, "#d9540f"]]} />
        </defs>
        <path d="M0 300v-64q160-60 330-30t290 20 280-40 300 30v84z" fill="url(#hn-g)" />
        {/* the house */}
        <path d="M928 192V96l74-4v100zM1002 192v-84h66v84z" fill="url(#hn-w)" /><path d="M912 98l44-72 52 66zM994 112l38-62 46 58z" fill="url(#hn-r)" /><path d="M948 26l8-16 4 18z" fill="#4d2a57" /><g stroke="#0a0312" strokeWidth="1.6" opacity=".7">{[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${922 + i * 5} ${90 - i * 9}l${74 - i * 11} ${-2 - i}M${1000 + i * 5} ${104 - i * 8}l${70 - i * 10} ${-2}`} />)}{[0, 1, 2, 3, 4, 5, 6].map((i) => <path key={`p${i}`} d={`M928 ${108 + i * 12}h140`} opacity=".5" />)}</g>
        <path d="M1040 66V40h12v36z" fill="#241030" /><path d="M1037 38h18v5h-18z" fill="#4d2a57" />
        <circle cx="957" cy="128" r="46" fill="url(#hn-l)" /><circle cx="1032" cy="140" r="40" fill="url(#hn-l)" /><g fill="url(#hn-n)"><path d="M946 142v-22q10-16 20 0v22zM1022 152v-18q10-13 20 0v18zM950 66q8-12 14 0v14h-14z" /></g><path d="M956 112v30M946 128h20M1032 126v26M1022 140h20M957 62v18" stroke="#12061b" strokeWidth="2.4" /><path d="M976 192v-32q12-15 24 0v32z" fill="#0a0312" /><circle cx="995" cy="178" r="1.8" fill="#ffb02e" />
        {/* the tree */}
        <path d="M138 226q14-60-4-104-14-22-46-32 30 0 44 14-2-34-22-54 26 14 32 44 6-30 32-46-10 26-18 52 20-14 46-14-34 10-48 34-8 50 12 106z" fill="url(#hn-w)" /><path d="M150 214q4-50-6-88M146 126q6-24 14-38" stroke="#6d4478" strokeWidth="2" fill="none" opacity=".6" /><path d="M196 88v22" stroke="#8a6a92" strokeWidth="1.4" /><path d="M190 110h12l3 16h-18z" fill="#2b1038" /><path d="M192 113h8v10h-8z" fill="url(#hn-n)" /><circle cx="196" cy="118" r="22" fill="url(#hn-l)" />
        {/* stones, fence, lamps */}
        <g fill="url(#hn-w)"><path d="M270 214v-26q12-16 24 0v28zM320 210v-20h-8v-7h8v-10h7v10h8v7h-8v21zM360 212l3-24q11-13 22 2l-2 24z" /></g><path d="M278 192h9M278 198h9M369 194h9" stroke="#6d4478" strokeWidth="1.8" />
        <path d="M820 200v-30M838 198v-30M856 196v-30M874 194v-30M892 192v-30M812 180l90-8M812 190l90-8" stroke="#12061b" strokeWidth="4" /><Lamp x={236} y={214} s={0.9} /><Lamp x={1100} y={196} s={1.05} /><Lamp x={712} y={206} s={0.7} />
      </svg>
      {/* boo */}
      <div className="mo-ghost"><Ghost /></div>
      <div className="sc-fog" /><div className="sc-fog sc-f2" />
    </>
  );
}
