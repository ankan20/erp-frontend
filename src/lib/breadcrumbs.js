import { routeMetaConfig } from "@/config/route-meta.config";
import { sidebarConfig } from "@/config/sidebar.config";
import { findHub, HUB_ROOT, hubLink } from "@/lib/moduleHub";

const clean = (pathname) => String(pathname || "").split(/[?#]/)[0].replace(/(.)\/$/, "$1");
const under = (path, base) => path === base || path.startsWith(`${base}/`);

// ─── read once from the two configs
const routes = routeMetaConfig
  .map((route) => ({
    ...route,
    isDynamic: route.basePath.includes("["),
    regex: new RegExp(`^${route.basePath.replace(/\[.*?\]/g, "[^/]+")}$`),
  }))
  // static routes first, then the longer (more specific) ones
  .sort((a, b) => a.isDynamic - b.isDynamic || b.basePath.length - a.basePath.length);

const menuPages = []; // { item, groups: [module, group, …], bases }
(function collect(items, groups) {
  for (const item of items || []) {
    if (item?.path) menuPages.push({ item, groups, bases: [item.path, ...(item.activePaths || [])] });
    if (item?.children) collect(item.children, [...groups, item]);
  }
})(sidebarConfig, []);

// the addresses that show a list
const listPaths = new Set([
  ...routes.filter((r) => !r.isDynamic && !/\/(new|bulk-upload)$/.test(r.basePath)).map((r) => r.basePath),
  ...menuPages.map((p) => p.item.path),
]);

const findRoute = (path) => routes.find((r) => r.regex.test(path));

// the menu page an address belongs to: the closest one
function menuPageOf(path) {
  let best = null;
  let length = -1;
  for (const page of menuPages) {
    for (const base of page.bases) if (base.length > length && under(path, base)) { best = page; length = base.length; }
  }
  return best;
}

// the lists an address runs through, the outer one first: …/petty-cash/budget/4 → [petty-cash, petty-cash/budget]
function listsOn(path) {
  const found = [];
  for (let p = path; p.lastIndexOf("/") > 0; p = p.slice(0, p.lastIndexOf("/"))) if (listPaths.has(p)) found.unshift(p);
  return found;
}

// names for a page without an entry in route-meta
function namesFromMenu(path, page, groups) {
  const names = groups.map((g) => g.title);
  const last = path.slice(path.lastIndexOf("/") + 1);
  if (!page) return names.length ? [...names, last.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())] : [];
  names.push(page.item.title);
  if (path !== page.item.path) names.push(last === "new" ? "New" : last === "bulk-upload" ? "Bulk Upload" : "Details");
  return names;
}

function build(path) {
  if (under(path, HUB_ROOT)) {
    const chain = findHub(sidebarConfig, path) || [];
    return chain.map((item, i) => ({ label: item.title, href: i < chain.length - 1 ? hubLink(item) : null }));
  }
  const route = findRoute(path);
  const page = menuPageOf(route?.menuPath || path);
  const owner = page ? null : sidebarConfig.find((m) => m.basePath && under(path, m.basePath));
  const groups = page?.groups || (owner ? [owner] : []);
  const names = route?.breadcrumbs || namesFromMenu(path, page, groups);

  // "Sale Invoice > List": the name before is this very page. "DLR > Report": it is the list above.
  const lists = listsOn(path).filter((l) => l !== path || /\bList$/.test(names[names.length - 1]));
  const between = names.length - 1 - groups.length; // names between the groups and the open page: its lists

  return names.map((name, i) => {
    if (i === names.length - 1) return { label: name.trim(), href: null }; // the open page
    let href;
    if (i < groups.length) href = hubLink(groups[i]);
    else {
      // the last of them is the closest list; with more names than lists, the rest share it
      const at = i - groups.length + Math.max(0, lists.length - between);
      href = lists[Math.min(at, lists.length - 1)] || page?.item.path || null;
    }
    return { label: name.trim(), href: href === path ? null : href };
  });
}

const trails = new Map(); // each address is worked out once

/** The path line of a page: [{ label, href }], href null where there is nothing to open (the open page itself). */
export function getBreadcrumbTrail(pathname) {
  const path = clean(pathname);
  if (!trails.has(path)) {
    if (trails.size > 300) trails.clear();
    trails.set(path, build(path));
  }
  return trails.get(path);
}

/** The list a record, an entry screen or a list inside a list belongs to; null for a page of the menu. */
export function closestList(pathname) {
  const path = clean(pathname);
  if (menuPages.some((p) => p.item.path === path)) return null;
  const above = listsOn(path).filter((l) => l !== path).pop();
  return above || menuPageOf(findRoute(path)?.menuPath || path)?.item.path || null;
}

/** Only the names. */
export const getBreadcrumbs = (pathname) =>
  findRoute(clean(pathname))?.breadcrumbs || getBreadcrumbTrail(pathname).map((c) => c.label);

/** A list page, as against one where a record is entered or changed. */
export const isListPath = (pathname) => listPaths.has(clean(pathname)) || under(clean(pathname), HUB_ROOT);
