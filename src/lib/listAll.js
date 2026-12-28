/**
 * Every row of a paged list, for boards and drop-downs that show all of them.
 *
 *   const r = await listAll((page) => followupApi.list({ scope: "mine", perPage: 300, page }));
 *   r.data.items
 *
 * The server gives a limited number of rows at a time. Asking once left out the rest without a word; this asks for
 * the other pages too, three at a time. `key` is where the rows are in `data`.
 */
export async function listAll(getPage, key = "items") {
  const first = await getPage(1);
  const rows = first?.data?.[key] || [];
  const total = first?.pagination?.total ?? first?.data?.total ?? rows.length;
  const pages = rows.length ? Math.ceil(total / rows.length) : 1;
  if (pages <= 1) return first;

  const all = [rows];
  for (let from = 2; from <= pages; from += 3) {
    const batch = Array.from({ length: Math.min(3, pages - from + 1) }, (_, i) => getPage(from + i));
    (await Promise.all(batch)).forEach((r) => all.push(r?.data?.[key] || []));
  }
  // a row that moved to another page meanwhile is not shown twice
  const seen = new Set();
  const merged = all.flat().filter((row) => row?.id == null || (!seen.has(row.id) && seen.add(row.id)));
  return { ...first, data: { ...first.data, [key]: merged } };
}
