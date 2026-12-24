/**
 * Snowy look for buttons, icons and page backgrounds. The drawing is all in frost.css;
 * this only finds what should wear it, because the app's buttons share no class:
 *
 *  - [data-frost]       a button or icon box with a visible shape gets a cap of snow
 *                       ("before" / "after" = the free pseudo-element)
 *  - [data-frost-page]  a large page surface gets faint snowflakes behind its content
 *
 * Everything is switched by <html data-frost>, so removing that turns it all off at once.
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
  return /visible/.test(cs.overflowY) ? side : `${side} inside`;
}

function scan() {
  const wanted = new Map();
  for (const el of document.querySelectorAll(BUTTONS)) {
    if (!el.closest(SKIP)) wanted.set(el, capFor(el, true));
  }
  for (const icon of document.querySelectorAll("svg,img")) {
    const box = icon.parentElement;
    if (!box || wanted.has(box) || box.closest(SKIP) || box.closest(BUTTONS) || !holdsOnlyIcon(box)) continue;
    wanted.set(box, capFor(box, false));
  }

  // page surfaces: the big coloured areas beside the menu
  const area = document.querySelector(MENU)?.parentElement?.nextElementSibling || document.body;
  const pages = [];
  const look = (el, depth) => {
    const r = el.getBoundingClientRect();
    if (r.width < window.innerWidth * 0.55 || r.height < window.innerHeight * 0.45) return;
    if (el.matches("[role=dialog],table,canvas,svg,img,video,iframe")) return;
    const cs = getComputedStyle(el);
    if (cs.position === "fixed") return; // the shade behind a popup, not a page
    if (seen(cs.backgroundColor) && (cs.backgroundImage === "none" || el.hasAttribute("data-frost-page"))) pages.push(el);
    if (depth < 7) for (const kid of el.children) look(kid, depth + 1);
  };
  look(area, 0);
  // no surface of its own: the colour comes from something around it
  for (let el = area; !pages.length && el; el = el.parentElement) {
    if (seen(getComputedStyle(el).backgroundColor)) pages.push(el);
  }

  // write only after all the reading
  for (const el of document.querySelectorAll("[data-frost]:not(html)")) if (!wanted.get(el)) el.removeAttribute("data-frost");
  for (const [el, cap] of wanted) if (cap && el.dataset.frost !== cap) el.dataset.frost = cap;
  for (const el of document.querySelectorAll("[data-frost-page]")) if (!pages.includes(el)) el.removeAttribute("data-frost-page");
  for (const el of pages) if (!el.hasAttribute("data-frost-page")) el.setAttribute("data-frost-page", "");

  // the ice in the corners stays clear of the navbar and the side menu
  const root = document.documentElement.style;
  const menu = document.querySelector(MENU)?.getBoundingClientRect();
  const bar = document.querySelector("[data-season-navbar]")?.getBoundingClientRect();
  root.setProperty("--frost-left", `${Math.round(menu?.right || 0)}px`);
  root.setProperty("--frost-top", `${Math.round(bar?.bottom || 0)}px`);
}

export function startFrost() {
  const root = document.documentElement;
  root.setAttribute("data-frost", "on");
  let timer = 0;
  let stopped = false;
  const later = () => { if (!timer) timer = setTimeout(() => { timer = 0; if (!stopped) scan(); }, 180); };
  const watcher = new MutationObserver(later);
  watcher.observe(document.body, { childList: true, subtree: true });
  // a click can change which button is filled in, or fold the menu
  const events = ["click", "keyup", "resize", "transitionend"];
  events.forEach((e) => window.addEventListener(e, later, { capture: true, passive: true }));
  scan();
  return () => {
    stopped = true;
    clearTimeout(timer);
    watcher.disconnect();
    events.forEach((e) => window.removeEventListener(e, later, { capture: true }));
    root.removeAttribute("data-frost");
    root.style.removeProperty("--frost-left");
    root.style.removeProperty("--frost-top");
    document.querySelectorAll("[data-frost],[data-frost-page]").forEach((el) => {
      el.removeAttribute("data-frost");
      el.removeAttribute("data-frost-page");
    });
  };
}
