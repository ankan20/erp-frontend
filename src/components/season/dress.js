// What an event day puts on the pages themselves, drawn in the colours of the day and worn by frost.css / frost.js:
//   cap      along the top edge of buttons (80 × 12: 12 px ends keep their shape, the middle repeats, so
//            whatever is drawn must repeat every 14 px)
//   flakes   the faint pattern behind a page
//   corner   the larger drawing in the corners of a page, drawn for the top left
//   menu     the colours of the side menu
// Which set a day wears is its `dress` in config/events.config.js.
const N = [-2, 12, 26, 40, 54, 68]; // where the 14 px pieces start
const each = (step, fn, from = -2, to = 82) => { let s = ""; for (let x = from, i = 0; x <= to; x += step, i++) s += fn(x, i); return s; };
const lum = (h) => parseInt(h.slice(1, 3), 16) * 0.3 + parseInt(h.slice(3, 5), 16) * 0.59 + parseInt(h.slice(5, 7), 16) * 0.11;
const uri = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>${body}</svg>`)}")`;
const f1 = (n) => +n.toFixed(1);

// ─── along the buttons
const GOO = "M0 6C0 2.6 4 1.5 12 1.5H68C76 1.5 80 2.6 80 6C80 8.6 77 8.4 75 7C73 5.8 70 5.6 68 5.6C64 5.6 63 10.6 60 10.6S56 5.6 52 5.4S45 8 42 8S37 5 33 5.2S27 11.4 24 11.4S20 5.6 12 5.6C9 5.6 7 7 5 7.8C2 8.8 0 8.6 0 6Z";
const goo = (c, edge, more = "") => `<path d='${GOO}' fill='${c}' stroke='${edge}' stroke-width='.9'/><path d='M5 3.2H34M42 3.2H58' stroke='#fff' stroke-opacity='.65' stroke-width='1.1' stroke-linecap='round'/>${more}`;
const flower = (x, y, c, m, r = 2) => `${[0, 72, 144, 216, 288].map((a) => `<circle cx='${f1(x + Math.sin(a / 57.3) * r)}' cy='${f1(y - Math.cos(a / 57.3) * r)}' r='${f1(r * 0.82)}' fill='${c}'/>`).join("")}<circle cx='${x}' cy='${y}' r='${f1(r * 0.6)}' fill='${m}'/>`;
const band = (id, fill, inner) => `<clipPath id='${id}'><rect x='.5' y='2.6' width='79' height='5.6' rx='2.4'/></clipPath><g clip-path='url(#${id})'><rect width='80' height='12' fill='${fill}'/>${inner}</g>`;
const twig = (c) => `<path d='M-2 5${N.map((_, i) => `q7 ${i % 2 ? 4 : -4} 14 0`).join("")}' fill='none' stroke='${c}' stroke-width='1.3'/>`;
const star = (x, y, r, c, e) => `<path d='M${x} ${f1(y - r)}Q${x} ${y} ${f1(x + r)} ${y}Q${x} ${y} ${x} ${f1(y + r)}Q${x} ${y} ${f1(x - r)} ${y}Q${x} ${y} ${x} ${f1(y - r)}Z' fill='${c}' stroke='${e}' stroke-width='.5'/>`;

const CAPS = {
  bulbs: ([a, b, c], g, v) => `<path d='M0 2.6H80' stroke='${g}' stroke-width='1'/>${each(14, (x, i) => `<path d='M${x - 1.2} 2h2.4v2.2h-2.4z' fill='${g}'/><ellipse cx='${x}' cy='6.8' rx='2.4' ry='3.1' fill='${[a, b, c, a][(i + v) % 4]}'/><ellipse cx='${x - 0.8}' cy='5.8' rx='.7' ry='1' fill='#fff' opacity='.8'/>`, 5)}`,
  swag: (cs, g) => cs.slice(0, 3).map((c, k) => `<path d='${N.map((x) => `M${x} ${1.6 + k * 2}q7 4.6 14 0`).join("")}' fill='none' stroke='${c}' stroke-width='2.1'/>`).join("") + `<path d='${N.map((x) => `M${x} 6.8q7 4.6 14 0`).join("")}' fill='none' stroke='${g}' stroke-opacity='.45' stroke-width='.6'/>${each(14, (x) => `<circle cx='${x}' cy='3.4' r='1.5' fill='${cs[1] === "#ffffff" ? g : cs[1]}'/>`)}`,
  marigold: ([a, b], g) => each(3.5, (x, i) => `<circle cx='${x}' cy='${[3, 5, 6.2, 5][i % 4]}' r='2.3' fill='${i % 2 ? a : b}' stroke='${g}' stroke-opacity='.35' stroke-width='.5'/><circle cx='${x}' cy='${[3, 5, 6.2, 5][i % 4]}' r='.8' fill='${i % 2 ? b : a}'/>`),
  grass: (cs, g, v) => `<path d='M1 8Q0 6 3 6H77Q80 6 79 8Z' fill='#3f8f3a'/>${each(3.5, (x, i) => `<path d='M${x} 7q${i % 2 ? 0.4 : 1.6} -2 ${i % 2 ? -0.6 : 2} ${-[5, 3.6, 4.6, 3.2][(i + v) % 4]}q1.4 2.4 .8 5z' fill='${i % 3 ? "#4fa845" : "#2f7a33"}'/>`)}${v ? flower(33, 3.4, "#fff", cs[0], 1.3) : ""}`,
  vine: ([a, b], g, v) => `${twig(g)}${each(14, (x, i) => `<path d='M${x} 5q${i % 2 ? "1 -5 6 -4.4q-.6 5 -6 4.4" : "1 5 6 5q-.6 -5 -6 -5"}z' fill='${(i + v) % 2 ? a : b}' stroke='${g}' stroke-opacity='.5' stroke-width='.5'/>`, 5)}`,
  blossom: (cs, g, v) => `${twig("#4d8a4a")}${each(14, (x, i) => i % 2 ? `<path d='M${x} 5q2 -4 5 -3q-1 4 -5 3' fill='#5fa866'/>` : flower(x, 5, cs[v ? 1 : 0], cs[v ? 0 : 1], 2), 5)}`,
  hazard: ([a, b], g) => band("h", a, each(7, (x) => `<path d='M${x} 9l6 -7h3.4l-6 7z' fill='${b}'/>`, -9)),
  brick: ([a, , c]) => band("b", a, `<path d='M0 5.4H80${each(14, (x) => `M${x} 2v3.4M${x + 7} 5.4v3.4`)}' stroke='#fff' stroke-opacity='.85' stroke-width='.8' fill='none'/><path d='M0 2.8H80' stroke='${c}' stroke-opacity='.25'/>`),
  ruler: (cs, g) => `${band("r", "#fff6d8", `<path d='M0 7.9H80' stroke='${cs[0]}' stroke-width='1.2'/><path d='${each(3.5, (x, i) => `M${x} 2.6v${i % 4 ? 1.6 : 3.2}`)}' stroke='${g}' stroke-width='.7'/>`)}<rect x='.5' y='2.6' width='79' height='5.6' rx='2.4' fill='none' stroke='${g}' stroke-opacity='.5' stroke-width='.7'/>`,
  web: ([a, , c], g, v) => v ? goo(a, "#7a3300") : `<g fill='none' stroke='#4a4458' stroke-width='.8'><path d='M0 1.6H80' stroke-width='1.1'/><path d='${N.map((x) => `M${x} 1.6q7 6.4 14 0M${x} 1.6q7 11.5 14 0M${x + 7} 1.6v5.8`).join("")}'/></g><path d='M33 1.6v5' stroke='#4a4458' stroke-width='.6'/><circle cx='33' cy='8.4' r='2' fill='${c === "#ffffff" ? "#2b1b3d" : g}'/><path d='M30 6.6l1.6 1.2M36 6.6l-1.6 1.2M29.6 9.4h1.8M36.4 9.4h-1.8' stroke='${g}' stroke-width='.6'/>`,
  drip: ([a, b, c]) => goo(b, c, `<path d='M12 4.6q3.5 -1.6 7 0t7 0 7 0 7 0 7 0 7 0 7 0 7 0' stroke='${a}' fill='none' stroke-width='.9'/>`),
  icing: ([a, b, c], g) => goo("#fff4f7", a, each(7, (x, i) => `<path d='M${x} ${i % 2 ? 4.6 : 2.8}l${i % 3 ? 2 : 1.2} ${i % 3 ? 0.9 : -1.4}' stroke='${[a, b, c][i % 3]}' stroke-width='1.3' stroke-linecap='round'/>`, 5, 76)),
  cloud: ([a]) => `<g fill='#fff' stroke='#8fb3cc' stroke-width='.9'>${each(7, (x, i) => `<circle cx='${x}' cy='${i % 2 ? 6 : 5}' r='${i % 2 ? 3 : 4}'/>`, -2)}</g><path d='M0 6.4H80V8.4H0z' fill='#fff'/><path d='M0 8.6H80' stroke='#8fb3cc' stroke-width='.8'/>${each(28, (x) => `<circle cx='${x}' cy='4' r='1.1' fill='${a}' opacity='.8'/>`, 19, 70)}`,
  pencil: ([a, b], g, v) => { const c = v && b !== "#ffffff" ? b : a; return `<g stroke='${g}' stroke-opacity='.55' stroke-width='.6'><path d='M3 2.8h5v5.4H3q-2.4 0-2.4-2.7T3 2.8z' fill='#f59aa5'/><path d='M8 2.8h4v5.4H8z' fill='#cfd6de'/><path d='M12 2.8h56v5.4H12z' fill='${c}'/><path d='M68 2.8l9 2.7-9 2.7z' fill='#f1d3a1'/></g><path d='M76 4.9l3.6 .6L76 6.1z' fill='${g}'/><path d='M12 4.6h56' stroke='#fff' stroke-opacity='.55' stroke-width='1'/><path d='M12 6.6h56' stroke='#000' stroke-opacity='.18' stroke-width='.9'/>`; },
  pulse: ([a, , c]) => { const d = `M0 5.6H-2${N.map((x, i) => (i % 2 ? "h14" : "h3l1.4 -3.4 2 6.6 1.8 -4.6 1 1.4h4.8")).join("")}`; return `<path d='${d}' fill='none' stroke='#fff' stroke-width='3.4' stroke-linejoin='round'/><path d='${d}' fill='none' stroke='${c || a}' stroke-width='1.5' stroke-linejoin='round'/>`; },
  fizz: ([a, b], g, v) => each(7, (x, i) => { const r = [3, 1.8, 2.4, 1.4][(i + v) % 4]; return `<circle cx='${x}' cy='${i % 2 ? 4 : 5.6}' r='${r}' fill='${i % 2 ? a : b}' fill-opacity='.85' stroke='${g}' stroke-opacity='.45' stroke-width='.6'/><circle cx='${f1(x - r * 0.35)}' cy='${f1((i % 2 ? 4 : 5.6) - r * 0.35)}' r='${f1(r * 0.28)}' fill='#fff'/>`; }),
  stars: ([a, b], g, v) => `<path d='M2 5.4H78' stroke='${g}' stroke-opacity='.35' stroke-width='.8' stroke-dasharray='1 2.5'/>${each(14, (x, i) => star(x, 5.2, [4.4, 2.4][(i + v) % 2], i % 2 ? b : a, g), 5)}`,
};

// for square icon buttons: both ends and one single piece between them
const small = (body) => uri(38, 12, `<svg width='26' height='12' viewBox='0 0 26 12'>${body}</svg><svg x='26' width='12' height='12' viewBox='68 0 12 12'>${body}</svg>`);

// ─── behind the page: line drawings around 0,0, about 40 px wide
const around = (n, fn) => Array.from({ length: n }, (_, i) => fn((i / n) * 6.2832, i)).join("");
const at = (a, r) => `${f1(Math.cos(a) * r)} ${f1(Math.sin(a) * r)}`;
const ring = (r) => `M${r} 0A${r} ${r} 0 1 1 ${-r} 0A${r} ${r} 0 1 1 ${r} 0`;
const MARKS = {
  burst: around(12, (a, i) => `M${at(a, 7)}L${at(a, i % 2 ? 14 : 19)}`),
  bulb: `M-5 9h10M-4 13h8M-5 9q0-4-3-7a9 9 0 1 1 16 0q-3 3-3 7`,
  wheel: `${ring(18)}${ring(3)}${around(24, (a) => `M${at(a, 3)}L${at(a, 18)}`)}`,
  kite: `M0-18L12-4L0 14L-12-4ZM0-18V14M-12-4H12M0 14q5 4 0 7t0 6`,
  rosette: `${ring(5)}${around(8, (a) => `M${at(a - 0.3, 6)}Q${at(a, 26)} ${at(a + 0.3, 6)}`)}`,
  ball: `${ring(14)}M-6-12.6Q2 0-6 12.6M-2-13.8Q6 0-2 13.8`,
  leaf: `M-14 12Q-14-10 14-14Q12 12-14 12M-14 12L6-7M-5 3v-7M-5 3h8`,
  flower: `${ring(4)}${around(5, (a) => `M${at(a - 0.5, 5)}Q${at(a - 0.45, 19)} ${at(a, 17)}Q${at(a + 0.45, 19)} ${at(a + 0.5, 5)}`)}`,
  gear: `${ring(6)}${around(8, (a, i) => `${i ? "L" : "M"}${at(a - 0.24, 12)}L${at(a - 0.16, 17)}L${at(a + 0.16, 17)}L${at(a + 0.24, 12)}`)}Z`,
  helmet: `M-18 8H18M-15 8Q-15-12 0-12T15 8M-5-11V2M5-11V2`,
  square: `M-15 14V-16L16 14ZM-8 7V-3L3 7ZM-15 8h3M-15 2h3M-15-4h3`,
  bat: `M0-3l-2-4-2 3Q-12-9-21-5q5 4 5 11 6-4 10 1L0 13l6-6q4-5 10-1 0-7 5-11Q12-9 4-4l-2-3z`,
  web: `${around(8, (a) => `M0 0L${at(a, 18)}`)}${[7, 12, 17].map((r) => around(8, (a) => `M${at(a, r)}Q${at(a + 0.39, r * 0.76)} ${at(a + 0.785, r)}`)).join("")}`,
  drop: `M0-16Q12 0 9 8A9.6 9.6 0 0 1-9 8Q-12 0 0-16M-4 9q0 4 4 4`,
  ripple: `M-18 0q4.500-5 9 0t9 0 9 0 9 0M-14 7q4.500-5 9 0t9 0 9 0M-14-7q4.500-5 9 0t9 0 9 0`,
  book: `M0-8Q-9-14-19-10V10Q-9 6 0 12Q9 6 19 10V-10Q9-14 0-8V12M-14-4q5-1 9 1M-14 1q5-1 9 1M14-4q-5-1-9 1`,
  pencil: `M-16 10L8-14L14-8L-10 16L-18 18ZM-16 10L-10 16M4-10L10-4`,
  plus: `M-5-14H5V-5H14V5H5V14H-5V5H-14V-5H-5Z`,
  beat: `M-20 0h9l4-11 6 21 5-15 3 5h13`,
  atom: `${ring(3)}M-18 0Q0-13 18 0Q0 13-18 0M-9-15.600Q11-9 9 15.600Q-11 9-9-15.600M9-15.600Q-11-9-9 15.600Q11 9 9-15.600`,
  hex: `${around(6, (a, i) => `${i ? "L" : "M"}${at(a, 10)}`)}ZM10 0h7M-5 8.700l-3.500 6M-5-8.700l-3.500-6`,
  star: `${around(5, (a, i) => `${i ? "L" : "M"}${at(a - 1.571, 15)}L${at(a - 0.942, 6)}`)}Z`,
  planet: `${ring(9)}M-8-4Q-20 5-16 8T10 1T16-8T8-5`,
  cloud: `M-13 8a7 7 0 0 1 0-13a10 10 0 0 1 18-3a7.500 7.500 0 0 1 8 16z`,
  balloon: `M0 9Q-11 1-11-6A11 11 0 0 1 11-6Q11 1 0 9l-2 3h4zM0 12q4 5 0 9`,
  smile: `${ring(14)}M-7 3q7 8 14 0M-5-5v2M5-5v2`,
  cake: `M-14 12V1h28v11zM-14 5q3.500 4 7 0t7 0 7 0 7 0M0 1V-6M0-13q3 4 0 5.500q-3-1.500 0-5.500`,
};
const SPOTS = [[60, 70, 1.25], [230, 45, 0.7], [335, 150, 1.5], [150, 190, 0.85], [45, 285, 0.8], [262, 308, 1.15], [385, 355, 0.65], [118, 372, 0.7]];
const pattern = (names, ink, alpha) => uri(420, 420, `<g fill='none' stroke='${ink}' stroke-opacity='${alpha}' stroke-linecap='round' stroke-linejoin='round'>${SPOTS.map(([x, y, s], i) => `<path transform='translate(${x} ${y}) rotate(${(i * 53) % 44 - 22}) scale(${s})' stroke-width='${f1(1.5 / s)}' d='${MARKS[names[i % names.length]]}'/>`).join("")}</g>`);

// ─── corners: a quarter circle around 0,0 that fades outwards
const arc = (r) => `M${r} 0A${r} ${r} 0 0 1 0 ${r}`;
const fan = (n, fn) => Array.from({ length: n }, (_, i) => fn(((i + 0.5) / n) * 1.5708, i)).join("");
const CORNERS = {
  web: () => { const a = [0, 0.3, 0.62, 0.95, 1.27, 1.5708]; return `${a.map((t) => `M0 0L${at(t, 185)}`).join("")}${[30, 58, 88, 120, 155].map((r) => a.slice(1).map((t, i) => `M${at(a[i], r)}Q${at((a[i] + t) / 2, r * 0.84)} ${at(t, r)}`).join("")).join("")}`; },
  rays: () => `${fan(9, (a, i) => `M${at(a, 34)}L${at(a, i % 2 ? 96 : 140)}M${at(a, i % 2 ? 106 : 152)}L${at(a, i % 2 ? 112 : 160)}`)}${arc(22)}`,
  rangoli: () => `${arc(26)}${arc(62)}${arc(66)}${arc(118)}${arc(122)}${fan(3, (a) => `M${at(a - 0.2, 28)}Q${at(a, 82)} ${at(a + 0.2, 28)}`)}${fan(6, (a) => `M${at(a - 0.12, 68)}Q${at(a, 146)} ${at(a + 0.12, 68)}`)}${fan(10, (a) => `M${at(a - 0.07, 124)}Q${at(a, 180)} ${at(a + 0.07, 124)}`)}`,
  plan: () => `${arc(150)}${arc(136)}${arc(70)}${arc(40)}${Array.from({ length: 31 }, (_, i) => { const a = (i / 30) * 1.5708; return `M${at(a, i % 5 ? 143 : 130)}L${at(a, 150)}`; }).join("")}M0 0L${at(0.785, 168)}M${at(0.785, 168)}l-9-1m9 1l-1-9`,
  orbit: () => `${arc(48)}${arc(92)}${arc(94)}${arc(140)}${[[0.5, 48, 7], [1.1, 93, 11], [0.35, 140, 8], [1.35, 140, 4]].map(([a, r, s]) => { const x = Math.cos(a) * r, y = Math.sin(a) * r; return `M${f1(x + s)} ${f1(y)}a${s} ${s} 0 1 1 ${-2 * s} 0a${s} ${s} 0 1 1 ${2 * s} 0`; }).join("")}`,
  ripple: () => [30, 55, 82, 111, 142, 172].map((r, k) => Array.from({ length: 6 + k * 2 }, (_, i, all = 6 + k * 2) => { const a = (i / all) * 1.5708, b = ((i + 1) / all) * 1.5708; return `${i ? "" : `M${at(a, r)}`}Q${at((a + b) / 2, r + (i % 2 ? 7 : -7))} ${at(b, r)}`; }).join("")).join(""),
  spray: () => [[0.26, 175], [0.785, 150], [1.31, 175]].map(([a, len]) => { let d = `M0 0L${at(a, len)}`; for (let r = 30; r < len; r += 24) for (const s of [-1, 1]) d += `M${at(a, r)}Q${at(a + s * 0.24 * (60 / (r + 10)), r + 24)} ${at(a + s * 0.1 * (90 / (r + 10)), r + 30)}Q${at(a + s * 0.02, r + 20)} ${at(a, r)}`; return d; }).join(""),
};
const corner = (name, ink, alpha) => uri(200, 200, `<defs><radialGradient id='g' cx='0' cy='0' r='200' gradientUnits='userSpaceOnUse'><stop offset='0' stop-color='${ink}'/><stop offset='.55' stop-color='${ink}' stop-opacity='.75'/><stop offset='1' stop-color='${ink}' stop-opacity='0'/></radialGradient></defs><g fill='none' stroke='url(#g)' stroke-opacity='${alpha}' stroke-width='1.3' stroke-linecap='round'><path d='${CORNERS[name]()}'/></g>`);

// ─── the sets: cap, pattern, corner
export const DRESSES = {
  lights: ["bulbs", ["burst", "star"], "rays"],
  power: ["bulbs", ["bulb", "leaf"], "rays"],
  tricolour: ["swag", ["wheel", "kite"], "rangoli"],
  marigold: ["marigold", ["rosette"], "rangoli"],
  turf: ["grass", ["ball", "star"], "rays"],
  garden: ["grass", ["leaf", "flower"], "spray"],
  leaves: ["vine", ["leaf"], "spray"],
  blossom: ["blossom", ["flower", "leaf"], "spray"],
  lotus: ["blossom", ["flower", "ripple"], "ripple"],
  safety: ["hazard", ["helmet", "gear"], "plan"],
  bricks: ["brick", ["helmet", "gear"], "plan"],
  drawing: ["ruler", ["square", "gear"], "plan"],
  haunted: ["web", ["bat", "web"], "web"],
  water: ["drip", ["drop", "ripple"], "ripple"],
  school: ["pencil", ["book", "pencil"], "plan"],
  clinic: ["pulse", ["plus", "beat"], "plan"],
  lab: ["fizz", ["atom", "hex"], "orbit"],
  space: ["stars", ["planet", "star"], "orbit"],
  sky: ["cloud", ["cloud", "balloon"], "rays"],
  smiles: ["cloud", ["smile", "balloon"], "rays"],
  party: ["icing", ["balloon", "cake"], "rays"],
};

const dressed = new Map();
/** The CSS variables of an event's drawings, for startFrost(). Made once. */
export function dressVars(event) {
  if (!dressed.has(event.id)) {
    const [cap, marks, edge] = DRESSES[event.dress] || DRESSES.lights;
    const ink = event.colors.find((c) => lum(c) < 150) || event.ground;
    dressed.set(event.id, {
      "--frost-cap-a": uri(80, 12, CAPS[cap](event.colors, event.ground, 0)),
      "--frost-cap-b": uri(80, 12, CAPS[cap](event.colors, event.ground, 1)),
      "--frost-cap-s": small(CAPS[cap](event.colors, event.ground, 1)),
      "--frost-flakes": pattern(marks, ink, 0.13),
      "--frost-ice": corner(edge, ink, 0.42),
    });
  }
  return dressed.get(event.id);
}

/** The side menu in the colours of the day. Lightness is fixed, so the text stays as readable as in the normal menu. */
export function menuVars({ tint: { h, c, p, pc } }) {
  const strong = Math.min(0.13 * c, 0.14), soft = Math.min(0.06 * pc, 0.075);
  const color = (l, ch, hue) => `oklch(${l} ${ch.toFixed(3)} ${hue})`;
  const warm = p > 55 && p < 115; // the yellow "you are here" would drown in a yellow menu
  return {
    "--menu-rail": color(0.93, soft * 0.35, p), "--menu-line": color(0.99, 0.004, p), "--menu-ink": "#1b1b1f",
    "--menu-0": color(0.83, soft, p), "--menu-0-hover": color(0.77, soft * 1.15, p),
    "--menu-0-on": color(0.45, strong, h), "--menu-0-on-ink": "#ffffff",
    "--menu-1": color(0.72, strong * 0.72, h), "--menu-2": color(0.86, strong * 0.36, h), "--menu-3": color(0.92, strong * 0.22, h),
    ...(warm && { "--menu-on": "#ffa94d", "--menu-on-soft": "rgb(255 169 77 / .85)" }),
    "--menu-pop": color(0.96, soft * 0.4, p), "--menu-pop-head": color(0.87, strong * 0.34, h), "--menu-pop-ink": color(0.3, strong * 0.6, h), "--menu-pop-hover": color(0.88, strong * 0.3, h),
  };
}
