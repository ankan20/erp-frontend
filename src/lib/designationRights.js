// Page rights of a designation, listed and numbered the way the menu is
// (1 Resources Management › 1.1 Procurement › 1.1.1 Indent). Same numbers as the Approval path.
import { sidebarConfig } from "@/config/sidebar.config";
import { HR_ONLY_KEYS } from "@/lib/hrLogin";

// A group shown as one line in the menu (Order → Material / Service) has one right
const ownKey = (item) => item.permissionKey || item.children?.find((c) => c.permissionKey)?.permissionKey;

/**
 * Flat rows in menu order: { serial, title, depth, keys, isPage, trail }
 * A page has one key; a heading holds the keys of everything below it.
 */
export const RIGHTS_ROWS = (() => {
  const rows = [];
  const walk = (items, prefix, depth, trail) => {
    const keys = [];
    items.forEach((item, i) => {
      const title = (item.title || "").trim();
      const row = { serial: `${prefix}${i + 1}`, title, depth, keys: [], trail };
      const isGroup = item.children?.length && item.showChildrenInPermission !== false;
      if (!isGroup) {
        const key = ownKey(item);
        if (!key || HR_ONLY_KEYS.has(key)) return; // HR pages open with an HR login, not with a right
        rows.push({ ...row, keys: [key], isPage: true });
        keys.push(key);
        return;
      }
      rows.push(row);
      row.keys = [...new Set(walk(item.children, `${row.serial}.`, depth + 1, [...trail, row.serial]))];
      keys.push(...row.keys);
    });
    return keys;
  };
  walk(sidebarConfig.filter((m) => !m.hideInPermissions), "", 0, []);
  return rows.filter((r) => r.keys.length);
})();

export const ALL_KEYS = [...new Set(RIGHTS_ROWS.flatMap((r) => r.keys))];

const titles = new Map(RIGHTS_ROWS.filter((r) => r.isPage).map((r) => [r.keys[0], r.title]));
export const pageTitle = (key) => titles.get(key) || key;

export const NONE = 0;
export const VIEW = 1;
export const EDIT = 2;

/** granted = Set of "page.VIEW" / "page.EDIT" */
export const levelOf = (granted, key) => (granted.has(`${key}.EDIT`) ? EDIT : granted.has(`${key}.VIEW`) ? VIEW : NONE);

export function withLevel(granted, keys, level) {
  const next = new Set(granted);
  keys.forEach((k) => {
    next.delete(`${k}.VIEW`);
    next.delete(`${k}.EDIT`);
    if (level >= VIEW) next.add(`${k}.VIEW`);
    if (level >= EDIT) next.add(`${k}.EDIT`);
  });
  return next;
}

export const sameRights = (a, b) => a.size === b.size && [...a].every((k) => b.has(k));
