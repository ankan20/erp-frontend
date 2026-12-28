/** Rows matching the search bar: any cell contains the text, `dateKey` (YYYY-MM-DD) within the range. */
export const filterRows = (rows, { search, from, to }, dateKey) => {
  const q = (search || "").toLowerCase();
  return rows.filter((r) => {
    const day = (r[dateKey] || "").slice(0, 10);
    if ((from || to) && !day) return false;
    if ((from && day < from) || (to && day > to)) return false;
    return !q || Object.values(r).some((v) => String(v ?? "").toLowerCase().includes(q));
  });
};
