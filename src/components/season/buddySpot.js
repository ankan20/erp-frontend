// Keeps the character off buttons and fields at the bottom of the page (Submit, Delete, page numbers …):
// it stands at the right, and steps to the left until nothing you may need is behind it.
const NEEDED = "button,a,input,select,textarea,label,[role=button],[role=combobox]";
const HOME = 74;  // px from the right edge, as in buddy.css
const WIDE = 108;
const TALL = 92;  // how far it looks over the edge, at rest
const STEP = 36;
const LOOK_MS = 900;

function isFree(right) {
  const left = window.innerWidth - right - WIDE;
  for (let y = window.innerHeight - 8; y > window.innerHeight - TALL; y -= 20) {
    for (let x = left - 4; x <= left + WIDE + 4; x += 23) if (document.elementFromPoint(x, y)?.closest(NEEDED)) return false;
  }
  return true;
}

/** playing() = in the air or held: leave it alone. Returns how to stop. */
export function keepClear(box, playing) {
  let at = HOME;
  const look = () => {
    if (document.hidden || playing()) return;
    let right = HOME;
    const last = window.innerWidth * 0.75;
    while (right < last && !isFree(right)) right += STEP;
    const none = right >= last;
    box.toggleAttribute("data-away", none); // no room anywhere: it waits below the edge
    if (none || right === at) return;
    const from = right - at; // it starts from where it stood
    at = right;
    box.style.right = `${right}px`;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) box.animate([{ transform: `translate3d(${from}px, 0, 0)` }, { transform: "none" }], { duration: 420, easing: "cubic-bezier(.4, 0, .2, 1)" });
  };
  look();
  const timer = setInterval(look, LOOK_MS);
  return () => clearInterval(timer);
}
