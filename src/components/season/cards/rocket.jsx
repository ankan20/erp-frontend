import { tone } from "../tone";
import { Rocket } from "../art/birthday-rocket";
import { Bit, Group } from "./parts";

const SMOKE = [[240, 44, 0], [196, 36, 0.05], [286, 38, 0.1], [150, 30, 0.18], [332, 32, 0.22], [110, 24, 0.3], [372, 26, 0.32]];
const card = {
  action: "Launch", done: "Lift-off! Next stop: another great year.",
  Scene: () => (
    <>
      <Bit>
      <g fill={tone("#fff")}>{Array.from({ length: 34 }, (_, i) => <circle key={i} cx={(i * 83) % 480} cy={(i * i * 17) % 330} r={0.8 + (i % 3) * 0.7} opacity={0.4 + (i % 4) * 0.15} />)}</g>
      <circle cx="388" cy="92" r="40" fill={tone("#ffe1b8")} /><circle cx="374" cy="82" r="8" fill={tone("#f0c290")} /><circle cx="402" cy="106" r="11" fill={tone("#f0c290")} /><circle cx="398" cy="74" r="5" fill={tone("#f0c290")} />
      <path d="M0 440q120-34 240-24t240 4v100H0z" fill={tone("#1b1640")} /><path d="M0 470q160-24 480-6v56H0z" fill={tone("#0d0a24")} />
      {/* tower */}
      <path d="M118 436V150M158 436V150M118 150h40M118 190l40 40M158 190l-40 40M118 230l40 40M158 230l-40 40M118 270l40 40M158 270l-40 40M118 310l40 40M158 310l-40 40M118 350l40 40M158 350l-40 40M118 390l40 40M158 390l-40 40" stroke="#6f6a9c" strokeWidth="4" fill="none" />
      <path d="M176 428h128l14 14H162z" fill={tone("#3b3568")} />
      </Bit>
      <Bit box={[156, 210, 42, 100]} className="cs-arm"><path d="M158 214h38v7h-38zM158 300h34v7h-34z" fill={tone("#8f89c2")} /></Bit>
      <Bit box={[130, 134, 16, 16]} className="ev-a-glow"><circle cx="138" cy="142" r="6" fill={tone("#ff5a3c")} /></Bit>
      <Group className="cs-fly">
        <Bit box={[164, 396, 152, 180]} className="cs-burn"><g transform="translate(114 156) scale(2.1 2.55)"><path d="M48 100h24q2 32-12 62-14-30-12-62z" fill={tone("#ffb347")} /><path d="M54 100h12q1 20-6 38-7-18-6-38z" fill={tone("#fff6c9")} /><path d="M28 96h10q1 18-5 34-6-16-5-34zM82 96h10q1 18-5 34-6-16-5-34z" fill={tone("#ffb347")} /></g></Bit>
        <Bit box={[160, 116, 160, 304]}><g transform="translate(114 156) scale(2.1 2.55)"><Rocket id="cd" burn={false} /></g></Bit>
      </Group>
      {SMOKE.map(([x, r, d]) => <Bit key={x} box={[x - r, 428 - r, r * 2, r * 2]} className="cs-smoke" style={{ animationDelay: `${d}s` }}><circle cx={x} cy="428" r={r} fill={tone("#ffe9dc")} /></Bit>)}
    </>
  ),
};
export default card;
