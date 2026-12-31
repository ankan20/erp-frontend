// Every module and group of the side menu has a page of its own that lists what is inside:
//   /modules                               all modules
//   /modules/finance-management            one module
//   /modules/finance-management/accounts   one group
// The addresses come from the menu titles (config/sidebar.config.js), so a new module or group has its page at once.
export const HUB_ROOT = "/modules";

const slug = (title) => String(title || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Writes the address of its page on every menu entry that has entries below it (hubPath). Called once, by the menu config. */
export function addHubPaths(items, base = HUB_ROOT) {
  for (const item of items || []) {
    if (!item?.children) continue;
    item.hubPath = `${base}/${slug(item.title)}`;
    addHubPaths(item.children, item.hubPath);
  }
  return items;
}

/** The menu entries from the module down to the one this address belongs to, or null. */
export function findHub(items, path, above = []) {
  for (const item of items || []) {
    if (!item?.hubPath || !(path === item.hubPath || path.startsWith(`${item.hubPath}/`))) continue;
    const chain = [...above, item];
    return path === item.hubPath ? chain : findHub(item.children, path, chain);
  }
  return null;
}

/** The pages in a module or group, those in its groups too. */
export const pagesIn = (item) =>
  (item?.children || []).flatMap((c) => (c?.children ? pagesIn(c) : c?.path && !c.permissionOnly ? [c] : []));

/** Where a click on a module or group leads: to its page, or straight to the only page it has. */
export function hubLink(item) {
  const pages = pagesIn(item);
  return pages.length === 1 ? pages[0].path : item.hubPath;
}
