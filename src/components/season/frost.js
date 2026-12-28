import { fxQuality } from "@/lib/fxQuality";

/**
 * Dressed-up buttons, icons and page backgrounds: snow at Christmas, the day's own drawings on event
 * days (dress.js). The drawing is all in frost.css; this only finds what should wear it, because the
 * app's buttons share no class:
 *
 *  - [data-frost]       a button or icon box with a visible shape gets a cap along its top edge
 *                       ("before" / "after" = the free pseudo-element; "inside" = it clips; "small" = an icon button)
 *  - [data-frost-page]  a large page surface gets faint drawings behind its content. They are painted
 *                       on what scrolls ("scroll" = the scrolling box itself), so they move with the
 *                       page; "corners" also puts the larger art into the corners of the page
 *
 * Everything is switched by <html data-frost="on | event">, so removing that turns it all off at once.
 * The side menu ([data-keep-colors]) is never touched.
 */
const BUTTONS = "button,a[href],[role=button]";
const SKIP = "[data-keep-colors],[role=tab],[role=checkbox],[role=radio],[role=switch],[role=option],[role=combobox],[role=gridcell],.step-tab";
const MENU = "[data-keep-colors=menu]";
const CLEAR = /^(transparent|rgba\(.*, 0\)|.*\/ 0\))$/;

const seen = (color) => !CLEAR.test(color);
const hasShape = (cs) =>
  seen(cs.backgroundColor) || cs.backgroundImage !== "none" || (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== "none" && seen(cs.borderTopColor));

// an element that holds one icon and nothing else
function holdsOnlyIcon(el) {
  const kid = el.children.length === 1 && !el.textContent.trim() && el.firstElementChild;
  return kid && (kid.localName === "svg" || kid.localName === "img") ? kid : null;
}

function capFor(el, isButton) {
  const r = el.getBoundingClientRect();
  if (!r.width) return el.dataset.frost || null; // hidden for now
  if (r.height < 18 || r.height > 72 || r.width < 18 || r.width > 420) return null;
  if (!isButton && (r.width > 72 || Math.abs(r.width - r.height) > 8)) return null;
  const cs = getComputedStyle(el);
  const icon = isButton && holdsOnlyIcon(el);
  if (!hasShape(cs) && !(icon && icon.localName === "img" && r.height <= icon.getBoundingClientRect().height + 8)) return null;
  if (el.dataset.frost) return el.dataset.frost;
  const side = ["before", "after"].find((s) => /^(none|normal)$/.test(getComputedStyle(el, `::${s}`).content));
  if (!side) return null;
  return `${side}${/visible/.test(cs.overflowY) ? "" : " inside"}${r.width < 56 ? " small" : ""}`;
}

// The big coloured areas beside the menu → Map(element, "scroll corners" | …)
function pageSurfaces() {
  const area = document.querySelector("[data-sync-root]")?.closest("[data-page-area]") || document.querySelector(MENU)?.parentElement?.nextElementSibling || document.body;
  const surfaces = [];
  const scrollers = [];
  const look = (el, depth) => {
    const r = el.getBoundingClientRect();
    if (r.width < window.innerWidth * 0.55 || r.height < window.innerHeight * 0.45) return;
    if (el.matches("[role=dialog],table,canvas,svg,img,video,iframe")) return;
    const cs = getComputedStyle(el);
    if (cs.position === "fixed") return; // the shade behind a popup, not a page
    if (cs.backgroundImage === "none" || el.hasAttribute("data-frost-page")) {
      if (seen(cs.backgroundColor)) surfaces.push(el);
      // only boxes that really scroll now, and not the frame of a long table: its rows would cover the drawings
      if (/auto|scroll/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1 && el !== document.body && !el.querySelector(":scope > table")) scrollers.push(el);
    }
    if (depth < 7) for (const kid of el.children) look(kid, depth + 1);
  };
  look(area, 0);
  // no surface of its own: the colour comes from something around it
  for (let el = area; !surfaces.length && el; el = el.parentElement) {
    if (seen(getComputedStyle(el).backgroundColor)) surfaces.push(el);
  }
  // a frame that stands still around a scrolling box: the box carries the drawings, or they would hang in the window
  const pages = new Set();
  for (const el of surfaces) {
    const inner = scrollers.filter((s) => el === s || el.contains(s));
    if (scrollers.includes(el) && inner.length === 1) pages.add(el);
    else if (inner.length) pages.add(inner[inner.length - 1]);
    else pages.add(el);
  }
  const list = [...pages];
  return new Map(list.map((el, i) => [el, [scrollers.includes(el) && "scroll", i === list.length - 1 && "corners"].filter(Boolean).join(" ")]));
}

function scan(look) {
  const wanted = new Map();
  // table rows stay plain: a cap on every row crowds the small buttons there, and slows long lists
  const skip = `${SKIP},td${look === "event" ? ",[data-text-field]" : ""}`;
  for (const el of document.querySelectorAll(BUTTONS)) {
    if (!el.closest(skip)) wanted.set(el, capFor(el, true));
  }
  for (const icon of document.querySelectorAll("svg,img")) {
    const box = icon.parentElement;
    if (!box || wanted.has(box) || box.closest(skip) || box.closest(BUTTONS) || !holdsOnlyIcon(box)) continue;
    wanted.set(box, capFor(box, false));
  }

  const pages = pageSurfaces();

  // write only after all the reading
  for (const el of document.querySelectorAll("[data-frost]:not(html)")) if (!wanted.get(el)) el.removeAttribute("data-frost");
  for (const [el, cap] of wanted) if (cap && el.dataset.frost !== cap) el.dataset.frost = cap;
  for (const el of document.querySelectorAll("[data-frost-page]:not([data-frost-keep])")) if (!pages.has(el)) el.removeAttribute("data-frost-page");
  for (const [el, kind] of pages) if (el.getAttribute("data-frost-page") !== kind) el.setAttribute("data-frost-page", kind);
}

// The corner picture is drawn for the top left; the page also needs it mirrored.
function mirrored(url, [sx, sy], opacity) {
  const move = `translate(${sx < 0 ? 200 : 0} ${sy < 0 ? 200 : 0}) scale(${sx} ${sy})`;
  return url.replace(/(viewBox=(?:'|%27)0(?: |%20)0(?: |%20)200(?: |%20)200(?:'|%27)(?:>|%3E))/, `$1%3Cg opacity='${opacity}' transform='${move}'%3E`).replace(/(<|%3C)\/svg(>|%3E)|%3C%2Fsvg%3E/, "%3C/g%3E%3C/svg%3E");
}

let stopLast = null; // only one look at a time
/** look: "on" = snow, "event" = the drawings of the day, given in `vars`. Returns how to stop it. */
export function startFrost(look = "on", vars = {}) {
  stopLast?.();
  const root = document.documentElement;
  const lite = fxQuality() === "lite";
  root.setAttribute("data-frost", look);
  root.toggleAttribute("data-frost-lite", lite);
  for (const k in vars) root.style.setProperty(k, vars[k]);
  const corner = getComputedStyle(root).getPropertyValue("--frost-ice").trim();
  const corners = { "--frost-tr": mirrored(corner, [-1, 1], 0.6), "--frost-bl": mirrored(corner, [1, -1], 0.75), "--frost-br": mirrored(corner, [-1, -1], 0.75) };
  for (const k in corners) root.style.setProperty(k, corners[k]);

  let timer = 0;
  let stopped = false;
  const run = () => { timer = 0; if (!stopped) scan(look); };
  // weak devices look around when they have nothing else to do
  // The side menu is sliding (its width changes). Dressing measures every button on the page, so it
  // waits for the end of the slide instead of falling into the middle of it.
  let slideEnds = 0;
  const onSlide = (e) => { if (e.propertyName === "width" && e.target.offsetHeight > 200) slideEnds = performance.now() + 360; };
  window.addEventListener("transitionrun", onSlide, { capture: true, passive: true });
  const later = () => { if (!timer) timer = setTimeout(() => { if (lite && window.requestIdleCallback) requestIdleCallback(run, { timeout: 800 }); else run(); }, Math.max(lite ? 300 : 180, slideEnds - performance.now())); };
  // the snow lying on tables is put in and taken out by snowEngine: nothing new to dress
  const ownSnow = (n) => n.nodeType !== 1 || n.classList.contains("season-table-snow");
  const watcher = new MutationObserver((list) => {
    if (list.some((m) => ![...m.addedNodes, ...m.removedNodes].every(ownSnow))) later();
  });
  watcher.observe(document.body, { childList: true, subtree: true });
  // a click can change which button is filled in, or fold the menu
  const events = lite ? ["click", "keyup", "resize"] : ["click", "keyup", "resize", "transitionend"];
  const onEvent = (e) => { if (e.type !== "keyup" || e.key === "Enter" || e.key === " ") later(); }; // not on every letter typed
  events.forEach((e) => window.addEventListener(e, onEvent, { capture: true, passive: true }));
  scan(look);
  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (stopLast === stop) stopLast = null;
    clearTimeout(timer);
    watcher.disconnect();
    window.removeEventListener("transitionrun", onSlide, { capture: true });
    events.forEach((e) => window.removeEventListener(e, onEvent, { capture: true }));
    root.removeAttribute("data-frost");
    root.removeAttribute("data-frost-lite");
    for (const k in { ...vars, ...corners }) root.style.removeProperty(k);
    document.querySelectorAll("[data-frost]").forEach((el) => el.removeAttribute("data-frost"));
    document.querySelectorAll("[data-frost-page]:not([data-frost-keep])").forEach((el) => el.removeAttribute("data-frost-page"));
  };
  return (stopLast = stop);
}
