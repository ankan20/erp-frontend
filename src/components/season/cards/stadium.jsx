import { tone } from "../tone";
import { Bit } from "./parts";

const card = {
  action: "Hit the six", done: "That is huge! Gone all the way, still not out.",
  Scene: ({ look }) => (
    <>
      <Bit>
      <g fill={tone("#03181c")}><path d="M48 60h10v300H48zM422 60h10v300h-10zM20 34h66v44H20zM394 34h66v44h-66z" /></g><g fill={tone("#fffbd6")}>{[0, 1, 2, 3, 4, 5].map((i) => <g key={i}><circle cx={33 + (i % 3) * 20} cy={46 + Math.floor(i / 3) * 20} r="7" /><circle cx={407 + (i % 3) * 20} cy={46 + Math.floor(i / 3) * 20} r="7" /></g>)}</g>
      <path d="M53 78L250 470H0V250zM427 78L230 470h250V250z" fill="#fffbd6" opacity=".12" />
      <path d="M0 300q240-54 480 0v60H0z" fill={tone("#062f35")} />
      </Bit>
      {[0, 1, 2, 3, 4, 5].map((g) => <Bit key={g} box={[g * 80, 270, 80, 90]} className="cs-crowd" style={{ transitionDelay: `${0.5 + g * 0.09}s` }}>{Array.from({ length: 54 }, (_, i) => (Math.floor((i % 18) / 3) === g ? <circle key={i} cx={12 + (i % 18) * 27} cy={306 + Math.floor(i / 18) * 18 - Math.sin(((i % 18) / 17) * Math.PI) * 22} r="8" fill={tone(look.colors[i % 4])} /> : null))}</Bit>)}
      <Bit>
      <path d="M0 356q240-40 480 0v164H0z" fill={tone("#2f9a48")} /><path d="M170 356h140l60 164H110z" fill={tone("#cfae74")} /><path d="M150 420h180" stroke="#fff" strokeWidth="4" />
      <g fill={tone("#f3dfb2")}><path d="M322 330h7v92h-7zM336 330h7v92h-7zM350 330h7v92h-7z" /><path d="M320 326h40v5h-40z" /></g>
      <g><rect x="172" y="96" width="136" height="84" rx="8" fill={tone("#0a1f24")} stroke="#5f8a8f" strokeWidth="4" /></g>
      {/* the batter */}
      <g fill={tone("#fff")}><path d="M206 398l-14 74h20l12-60 16 60h20l-18-80z" fill={tone("#f5f7fa")} /><path d="M196 320q22-16 44 0l6 80h-56z" /><path d="M240 334l4 60h-14z" fill={tone("#dfe5ec")} /></g><circle cx="218" cy="298" r="17" fill={tone("#b97a56")} /><path d="M199 298q0-22 20-22t20 20h10l-2 6h-48z" fill={tone("#0d5b8a")} />
      </Bit>
      <Bit box={[200, 110, 80, 60]} className="cs-was"><text x="240" y="156" textAnchor="middle" fontSize="46" fontWeight="800" fill="#ffd23f">?</text></Bit><Bit box={[200, 110, 80, 60]} className="cs-now"><text x="240" y="158" textAnchor="middle" fontSize="54" fontWeight="800" fill="#fff07a">6</text></Bit>
      <Bit box={[230, 328, 100, 138]} className="cs-bat"><path d="M232 330l34 26-8 10-32-20z" fill={tone("#fff")} /><circle cx="262" cy="362" r="8" fill={tone("#e23b3b")} /><path d="M258 360l12-6 10 20-10 6z" fill={tone("#26323b")} /><path d="M268 378l16-8 34 66q4 12-7 17t-15-6z" fill={tone("#e8c086")} /><path d="M276 374l8-4 34 66q4 12-7 17z" fill={tone("#c99a5a")} /></Bit>
      <Bit box={[318, 418, 24, 24]} className="cs-ball"><circle cx="330" cy="430" r="11" fill={tone("#c62828")} /><path d="M323 423q8 6 9 17M328 420q8 6 9 17" stroke="#fff" strokeWidth="1.3" strokeDasharray="2 1.5" fill="none" /></Bit>
    </>
  ),
};
export default card;
