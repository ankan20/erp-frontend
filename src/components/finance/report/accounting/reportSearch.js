// Find-in-report helpers shared by the P&L / Balance Sheet tables.
//
// A table gets `searchTerm`; account rows whose CC code or name contain it
// are "hits". Hits get a highlight background and data-search-hit, and every
// group above a hit is forced open (without touching the user's own
// expand / collapse state). <ReportSearchBar> then steps through the hits.

export const HIT_BG = "#fff1b8";

const norm = (s) => String(s || "").toLowerCase();

/** true when an account row's code or name contains the term */
export function isSearchHit(row, term) {
  const t = norm(term).trim();
  if (!t || !row) return false;
  const isGroupish = row.type === "group" || row.type === "subGroup" || row.type === "grp" || row.type === "section";
  if (isGroupish) return false;
  return norm(row.code).includes(t) || norm(row.label).includes(t);
}

/** ids of every group / sub-group that has a hit somewhere below it */
export function forcedOpenIds(rows, term) {
  const open = new Set();
  if (!norm(term).trim()) return open;
  (rows || []).forEach((r) => {
    if (isSearchHit(r, term)) (r.ancestors || []).forEach((a) => open.add(a));
  });
  return open;
}

/** row visible = none of its ancestors collapsed, unless search forces it open */
export function isRowVisible(row, collapsed, forced) {
  return !(row.ancestors || []).some((a) => collapsed.has(a) && !forced.has(a));
}

/** props for a hit row: data attribute + highlight background */
export function hitProps(hit) {
  return hit ? { "data-search-hit": "1" } : {};
}
