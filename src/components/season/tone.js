// Shaded colour for the drawings: tone("#e2492b") is that colour lit from the top left, for use as an svg fill.
// Each colour is one gradient, kept once in a hidden svg and shared by every drawing on the page.
const made = new Set();
let store = null;
const NS = "http://www.w3.org/2000/svg";
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const css = (c) => `rgb(${c.join(",")})`;

export function tone(color) {
  if (typeof color !== "string" || color[0] !== "#") return color;
  const hex = color.length === 4 ? `#${[...color.slice(1)].map((c) => c + c).join("")}` : color;
  const id = `t-${hex.slice(1).toLowerCase()}`;
  if (typeof document !== "undefined" && !made.has(id)) {
    if (!store?.isConnected) {
      made.clear();
      store = document.createElementNS(NS, "svg");
      store.setAttribute("aria-hidden", "true");
      store.setAttribute("data-keep-colors", "art");
      store.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
      document.body.append(store);
    }
    made.add(id);
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const light = (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255;
    const g = document.createElementNS(NS, "radialGradient");
    Object.entries({ id, cx: 0.33, cy: 0.22, r: 0.95 }).forEach(([k, v]) => g.setAttribute(k, v));
    const stops = [[0, mix(c, [255, 255, 255], light > 0.9 ? 1 : light < 0.2 ? 0.26 : 0.4)], [0.42, c], [1, mix(c, light > 0.8 ? [84, 98, 140] : [22, 10, 40], light > 0.8 ? 0.42 : 0.42)]];
    for (const [o, v] of stops) { const s = document.createElementNS(NS, "stop"); s.setAttribute("offset", o); s.setAttribute("stop-color", css(v)); g.append(s); }
    store.append(g);
  }
  return `url(#${id})`;
}
