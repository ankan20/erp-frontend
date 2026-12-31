// Where this window has been, for the Back button (components/common/NavButtons) and "Go to List".
//
//   Back  the page the person came from: a GRN opened from an Order goes back to that Order.
//         Nothing before it (a link opened in a new tab): one step up, as the path line shows it
//         (record → its list → its group → its module → all modules → home).
//
// Kept per window (each split view window has its own) and through a refresh; a new login or project starts empty.
// Entry screens (/new, /bulk-upload) are not remembered: after saving, Back must not open an empty form.
import { closestList, getBreadcrumbTrail, isListPath } from "@/lib/breadcrumbs";
import { getCookie } from "@/lib/cookies";
import { homePath } from "@/lib/hrLogin";
import { getLocalStorage } from "@/lib/localStorage";
import { HUB_ROOT } from "@/lib/moduleHub";
import { canOpenRoute } from "@/lib/routeAccess";

const MAX = 30;
const isEntryScreen = (path) => /\/(new|bulk-upload)$/.test(path);
const same = (a, b) => a.path === b.path;

// ─── the rules, on a plain list [{ path, href }], oldest first

/**
 * The list after a page has opened.
 *   how   "push" | "replace" (the page before forwarded here) | "traverse" (the browser's own back / forward)
 *   from  the path of the page before
 */
export function afterVisit(trail, page, how = "push", from = null) {
  if (isEntryScreen(page.path)) return trail;
  let list = trail;
  // forwarded: going back to that page would only lead here again
  if (how === "replace" && list.length && list[list.length - 1].path === from) list = list.slice(0, -1);
  const at = list.findIndex((p) => same(p, page));
  if (how === "traverse" && at >= 0) return [...list.slice(0, at), page];
  // back in a list: its records just seen are done with (one of them may have been deleted)
  if (isListPath(page.path)) {
    let end = list.length;
    while (end > 0 && !isListPath(list[end - 1].path) && closestList(list[end - 1].path) === page.path) end--;
    list = list.slice(0, end);
  }
  return [...list.filter((p) => !same(p, page)), page].slice(-MAX);
}

/** The place in the list Back leads to, or -1. */
export function placeBefore(trail, path, canOpen = () => true) {
  let i = trail.length - 1;
  while (i >= 0 && (trail[i].path === path || !canOpen(trail[i].path))) i--;
  return i;
}

// ─── this window's list
const KEY = "erp:trail:";
let own = null;     // { who, list }
let current = null; // the open page, entry screens too

const who = () => `${getCookie("userId") || ""}|${getLocalStorage("projectInfo")?.projectCode || ""}`;
const key = () => KEY + (window.self === window.top ? "" : window.name);

function read() {
  const me = who();
  if (!own) {
    try { own = JSON.parse(sessionStorage.getItem(key()) || "null"); } catch { /* starts empty */ }
  }
  if (own?.who !== me || !Array.isArray(own.list)) own = { who: me, list: [] };
  return own.list;
}
function write(list) {
  own = { who: who(), list };
  try { sessionStorage.setItem(key(), JSON.stringify(own)); } catch { /* memory is enough */ }
}

/** Called on every page change by components/layout/TrackPages. */
export function trackPage(path, search, how) {
  write(afterVisit(read(), { path, href: path + search }, how, current));
  current = path;
}
/** The open page changed its address without leaving (a tab, a filter): Back returns to it as it was. */
export function trackSearch(path, search) {
  const list = read();
  const last = list[list.length - 1];
  if (last?.path === path && last.href !== path + search) write([...list.slice(0, -1), { path, href: path + search }]);
}

const canOpen = (path) => canOpenRoute(path).allowed;

function oneUp(path) {
  const up = getBreadcrumbTrail(path).filter((c) => c.href && canOpen(c.href)).pop();
  if (up) return up.href;
  return path === HUB_ROOT ? homePath() : HUB_ROOT;
}

/** Back. fallback: where to go when nothing came before, instead of one step up. */
export function goBack(router, fallback) {
  const path = window.location.pathname;
  const list = read();
  const i = placeBefore(list, path, canOpen);
  write(list.slice(0, i + 1));
  router.push(i >= 0 ? list[i].href : fallback || oneUp(path));
}

/** Where "Go to List" leads: the list of the open record, or home when a list is open already. */
export function listOrHome(path) {
  const list = closestList(path);
  return list && canOpen(list) ? { href: list, isList: true } : { href: homePath(), isList: false };
}
