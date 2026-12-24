// How far the page itself was just scrolled, in px (down = positive). Lists and menus that scroll inside
// the page count as 0. `tops` is a WeakMap the caller keeps: element → where it was.
export function scrolledBy(e, tops) {
  const el = e.target === document ? document.scrollingElement : e.target;
  if (!el || el.nodeType !== 1) return 0;
  const was = tops.get(el);
  tops.set(el, el.scrollTop);
  if (el.clientHeight < window.innerHeight * 0.45 || el.clientWidth < window.innerWidth * 0.55) return 0;
  return el.scrollTop - (was ?? 0);
}
