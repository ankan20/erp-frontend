/**
 * Christmas dark theme, made from the app's own styles.
 *
 * The app has hundreds of hard-coded colours. Rather than keep a second list of them,
 * this reads the loaded stylesheets, writes the same rules again with every colour
 * moved to a dark one, and switches that copy on. New pages are covered on their own,
 * and with the theme off nothing here is active.
 *
 * Selectors, layers and order stay as they were, so the same rule wins as before.
 * Anything inside [data-keep-colors] (the side menu) is left alone.
 */

// ─── colour maths (sRGB → OKLCH: lightness 0–1, chroma, hue)
function toOklch([r, g, b]) {
  const f = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const R = f(r), G = f(g), B = f(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const Q = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { L, C: Math.hypot(A, Q), H: ((Math.atan2(Q, A) * 180) / Math.PI + 360) % 360 };
}

const PINE = 168; // hue of the dark surfaces
const isBlue = (c) => c.C > 0.025 && c.H > 205 && c.H < 275;

// role: "bg" | "text" | "line" | "shadow"
function darken({ L, C, H, a }, role) {
  const grey = C < 0.025;
  if (role === "text") {
    if (L > 0.7) return null; // already light
    const nl = 0.94 - L * 0.32;
    if (grey) return [nl, 0.012, 95];
    if (isBlue({ C, H }) && C < 0.1) return [0.87, 0.065, 86]; // navy labels → warm gold
    return [Math.max(nl, 0.78), Math.min(C, 0.13), H];
  }
  if (role === "shadow") return L > 0.45 && C < 0.05 ? [0.1, 0.015, PINE] : null; // pale card edges
  if (role === "line") {
    if (L < 0.55) return grey ? [0.52, 0.02, PINE] : [0.45, Math.min(C, 0.08), isBlue({ C, H }) ? PINE : H];
    return [0.33 + (1 - L) * 0.35, grey ? 0.022 : Math.min(C, 0.06), grey || isBlue({ C, H }) ? PINE : H];
  }
  // backgrounds
  if (L >= 0.72) {
    const nl = L >= 0.955 ? 0.255 - (1 - L) * 1.1 : 0.215 + (0.955 - L) * 0.75;
    if (grey || (isBlue({ C, H }) && C < 0.06)) return [nl, 0.026, PINE];
    return [nl + 0.05, Math.min(Math.max(C, 0.045), 0.085), H];
  }
  if (isBlue({ C, H }) && (L < 0.5 || (L < 0.66 && C < 0.13))) return [0.37 + Math.max(0, L - 0.45) * 0.3, 0.075, 158]; // navy headers / buttons → fir green
  if (grey) return a < 0.95 ? null : [Math.min(Math.max(L, 0.33), 0.42), 0.02, PINE]; // see-through black stays black
  return [L * 0.86, C * 0.92, H];
}

// Event days (lib/eventDay): only the app's blues move to the colour of the day. Lightness stays, so
// text is as readable as before, and red / green / yellow keep their meaning.
const tint = ({ h, c, p, pc }) => ({ L, C, H }) => {
  if (C < 0.012 || H < 205 || H > 285) return null;
  return L > 0.86 ? [L, Math.min(C * pc, 0.075), p] : [L, Math.min(C * c, 0.19), h];
};

let painter = darken;

// ─── reading colours
let probe = null;
let pen = null;
const cache = new Map();
const NOT_A_COLOR = "rgb(1, 2, 3)";

function resolve(token) {
  if (cache.has(token)) return cache.get(token);
  probe.style.color = "";
  probe.style.color = token;
  const css = probe.style.color ? getComputedStyle(probe).color : NOT_A_COLOR;
  let out = null;
  if (css !== NOT_A_COLOR) {
    pen.clearRect(0, 0, 1, 1);
    pen.fillStyle = "#000";
    pen.fillStyle = css;
    pen.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
    out = a ? { ...toOklch([r, g, b]), a: a / 255 } : null;
  }
  cache.set(token, out);
  return out;
}

function convert(token, role) {
  const c = resolve(token);
  if (!c) return token;
  const d = painter(c, role);
  if (!d) return token;
  const alpha = c.a < 0.995 ? ` / ${c.a.toFixed(3)}` : "";
  return `oklch(${d[0].toFixed(3)} ${d[1].toFixed(3)} ${d[2].toFixed(1)}${alpha})`;
}

const COLOR_FN = /^(rgba?|hsla?|hwb|oklch|oklab|lab|lch|color|color-mix|var)$/i;
const NAMED = /^(white|black|gr[ae]y|red|green|blue|yellow|orange|whitesmoke|lightgr[ae]y|silver|navy|gold)$/i;

// Swap every colour in a CSS value, leaving url(...) and everything else untouched.
function mapValue(value, role) {
  let out = "";
  let i = 0;
  while (i < value.length) {
    const rest = value.slice(i);
    const hex = /^#[0-9a-f]{3,8}\b/i.exec(rest);
    if (hex) { out += convert(hex[0], role); i += hex[0].length; continue; }
    const word = /^-*[a-z][\w-]*/i.exec(rest);
    if (!word) { out += value[i++]; continue; }
    const name = word[0];
    if (value[i + name.length] !== "(") {
      out += NAMED.test(name) ? convert(name, role) : name;
      i += name.length;
      continue;
    }
    let end = i + name.length;
    for (let depth = 0, quote = ""; end < value.length; end++) {
      const ch = value[end];
      if (quote) { if (ch === quote) quote = ""; continue; }
      if (ch === '"' || ch === "'") quote = ch;
      else if (ch === "(") depth++;
      else if (ch === ")" && --depth === 0) { end++; break; }
    }
    const call = value.slice(i, end);
    if (COLOR_FN.test(name)) out += convert(call, role);
    else if (/^url$/i.test(name)) out += call;
    else out += `${name}(${mapValue(call.slice(name.length + 1, -1), role)})`;
    i = end;
  }
  return out;
}

function roleOf(prop) {
  if (/^(background|background-color|background-image|--tw-gradient-(from|via|to)|--step-tint)$/.test(prop)) return "bg";
  if (/^(color|fill|stroke|caret-color|-webkit-text-fill-color)$/.test(prop)) return "text";
  if (/^(box-shadow|--tw-shadow)$/.test(prop)) return "shadow";
  if (/^(border|outline|column-rule|text-decoration)(-(top|right|bottom|left|block|inline)(-(start|end))?)?(-color)?$/.test(prop)) return "line";
  return null;
}

// "a: b; c: url(x;y)" → [["a","b"], …]
function declarations(text) {
  const out = [];
  let depth = 0, quote = "", start = 0;
  const push = (end) => {
    const part = text.slice(start, end);
    const at = part.indexOf(":");
    if (at > 0) out.push([part.slice(0, at).trim(), part.slice(at + 1).trim()]);
    start = end + 1;
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) { if (ch === quote && text[i - 1] !== "\\") quote = ""; }
    else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if (ch === ";" && !depth) push(i);
  }
  push(text.length);
  return out;
}

function mapDeclarations(style) {
  let out = "";
  for (const [prop, value] of declarations(style.cssText)) {
    // line drawings kept as data images (the stepped tabs) are dark ink on light
    if (value.includes("data:image/svg") && value.includes("%231f2937")) {
      out += `${prop}:${value.replaceAll("%231f2937", "%23e6cf95")};`;
      continue;
    }
    const role = roleOf(prop);
    // unchanged colours are repeated too, so the winner between two rules stays the same
    if (role) out += `${prop}:${mapValue(value, role)};`;
  }
  return out;
}

function mapRule(rule) {
  if (rule instanceof CSSStyleRule) {
    const body = mapDeclarations(rule.style) + mapRules(rule.cssRules);
    return body && `${rule.selectorText}{${body}}`;
  }
  if (rule instanceof CSSKeyframesRule || rule instanceof CSSImportRule) return "";
  if (rule instanceof CSSMediaRule && /^print/.test(rule.media.mediaText)) return "";
  if (rule.cssRules) {
    const body = mapRules(rule.cssRules);
    return body && `${rule.cssText.slice(0, rule.cssText.indexOf("{"))}{${body}}`;
  }
  return rule.constructor.name === "CSSNestedDeclarations" ? mapDeclarations(rule.style) : "";
}
function mapRules(rules) {
  let out = "";
  for (const r of rules || []) out += mapRule(r);
  return out;
}

// @scope must sit inside a layer, not around it, or the layers would stop matching.
const SCOPE = "@scope (html) to ([data-keep-colors])";
function mapTop(rules) {
  let out = "";
  let plain = "";
  const flush = () => { if (plain) out += `${SCOPE}{${plain}}`; plain = ""; };
  for (const r of rules || []) {
    if (r.constructor.name === "CSSLayerBlockRule") {
      flush();
      const body = mapTop(r.cssRules);
      if (body) out += `@layer ${r.name}{${body}}`;
    } else plain += mapRule(r);
  }
  flush();
  return out;
}

// ─── colours written on elements: style="…" and svg fill / stroke
const inlineSeen = new Set();
let inlineCss = "";
const quoteAttr = (s) => s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\a ");

function readInline(el) {
  const text = el.getAttribute?.("style");
  if (text && !inlineSeen.has(text) && inlineSeen.size < 3000 && /#|rgb|var\(|white|black|gr[ae]y/i.test(text)) {
    inlineSeen.add(text);
    let body = "";
    for (const [prop, value] of declarations(text)) {
      const role = roleOf(prop);
      if (!role) continue;
      const next = mapValue(value.replace(/\s*!important/, ""), role);
      if (next !== value) body += `${prop}:${next} !important;`;
    }
    if (body) inlineCss += `[style="${quoteAttr(text)}"]{${body}}`;
  }
  if (el instanceof SVGElement) {
    for (const attr of ["fill", "stroke"]) {
      const v = el.getAttribute(attr);
      const isText = el.localName === "text" || el.localName === "tspan";
      const key = `${attr}|${v}|${isText}`;
      if (!v || inlineSeen.has(key) || !/^(#|rgb|white$|black$)/i.test(v)) continue;
      inlineSeen.add(key);
      const next = mapValue(v, isText ? "text" : attr === "stroke" ? "line" : "bg");
      if (next !== v) {
        inlineCss += `${isText ? ":is(text,tspan)" : ":not(text,tspan)"}[${attr}="${quoteAttr(v)}"]{${attr}:${next}}`;
      }
    }
  }
}

// ─── on / off
let sheet = null;
let inlineSheet = null;
let watcher = null;
let headWatcher = null;
let timer = 0;

function build() {
  let css = "";
  for (const s of document.styleSheets) {
    try {
      if (!s.disabled && !s.ownerNode?.hasAttribute("data-christmas-extra")) css += mapTop(s.cssRules);
    } catch { /* a stylesheet from another site cannot be read */ }
  }
  sheet.replaceSync(css);
}
const applyInline = () => inlineSheet.replaceSync(inlineCss && `${SCOPE}{${inlineCss}}`);

export function christmasOn() {
  paintWith(darken);
  watchInline();
  document.documentElement.setAttribute("data-christmas", "on");
}

/** Colour of the day. Stylesheets only: elements are not watched, so it costs nothing after this call. */
export function eventTintOn(colors) {
  paintWith(tint(colors));
}

function paintWith(paint) {
  const root = document.documentElement;
  if (painter !== paint) {
    painter = paint;
    inlineSeen.clear();
    inlineCss = "";
  }
  if (!sheet) {
    sheet = new CSSStyleSheet({ media: "screen" });
    inlineSheet = new CSSStyleSheet({ media: "screen" });
    pen = Object.assign(document.createElement("canvas"), { width: 1, height: 1 })
      .getContext("2d", { willReadFrequently: true });
  }
  if (!probe?.isConnected) {
    const holder = document.createElement("div");
    holder.style.cssText = `display:none;color:${NOT_A_COLOR}`;
    probe = holder.appendChild(document.createElement("i"));
    root.appendChild(holder);
  }
  build();
  applyInline();
  const others = document.adoptedStyleSheets.filter((s) => s !== sheet && s !== inlineSheet);
  document.adoptedStyleSheets = [...others, sheet, inlineSheet];

  // pages load more styles as you move around
  headWatcher?.disconnect();
  headWatcher = new MutationObserver((list) => {
    const isStyle = (n) => n.localName === "style" || n.localName === "link" || n.parentNode?.localName === "style";
    if (!list.some((m) => m.target.localName === "style" || [...m.addedNodes, ...m.removedNodes].some(isStyle))) return;
    clearTimeout(timer);
    timer = setTimeout(build, 30);
    for (const m of list) for (const n of m.addedNodes) if (n.localName === "link") n.addEventListener("load", build, { once: true });
  });
  headWatcher.observe(document.head, { childList: true, subtree: true });
}

function watchInline() {
  document.querySelectorAll("[style],[fill],[stroke]").forEach(readInline);
  applyInline();
  watcher?.disconnect();
  watcher = new MutationObserver((list) => {
    const before = inlineCss.length;
    for (const m of list) {
      if (m.type === "attributes") readInline(m.target);
      else for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue;
        readInline(n);
        n.querySelectorAll("[style],[fill],[stroke]").forEach(readInline);
      }
    }
    if (inlineCss.length !== before) applyInline();
  });
  watcher.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["style", "fill", "stroke"] });
}

export function christmasOff() {
  document.documentElement.removeAttribute("data-christmas");
  paintOff();
}
export const eventTintOff = paintOff;

function paintOff() {
  clearTimeout(timer);
  headWatcher?.disconnect();
  watcher?.disconnect();
  if (sheet) document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet && s !== inlineSheet);
}
