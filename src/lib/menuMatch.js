/**
 * Which menu address the open page belongs to: the longest one the page address starts with.
 * "/hr-management/employee" (Employee Master) is also the start of
 * "/hr-management/employee/recruitment", so only the closest match may light up.
 */
const pathsOf = (item) => [item?.path, item?.hubPath, ...(item?.activePaths || [])].filter(Boolean);

export function activeMenuPath(items, pathname) {
  let best = "";
  const visit = (list) => (list || []).forEach((item) => {
    pathsOf(item).forEach((p) => {
      if (p.length > best.length && pathname.startsWith(p)) best = p;
    });
    visit(item?.children);
  });
  visit(items);
  return best;
}

export const isActiveItem = (item, activePath) => !!activePath && pathsOf(item).includes(activePath);

export const hasActiveItem = (item, activePath) =>
  isActiveItem(item, activePath) || (item?.children || []).some((c) => hasActiveItem(c, activePath));
