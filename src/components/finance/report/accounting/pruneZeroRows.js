// Drop zero rows from a Group → Sub Group → Account tree (P&L / Balance Sheet).
// The backend sends every group and sub-group in master order; this only hides
// accounts with no debit, credit or balance, then any node left empty. Order
// and totals are untouched.

const isZeroAccount = (a) =>
  !a?.debit && !a?.credit && !a?.net && !a?.budget && !a?.workDone && !a?.billed && !a?.stock;

function pruneSubGroup(sg) {
  const accounts = (sg.accounts || []).filter((a) => !isZeroAccount(a));
  const children = (sg.children || []).map(pruneSubGroup).filter(Boolean);
  if (!accounts.length && !children.length && !sg.total) return null;
  return { ...sg, accounts, children };
}

export function pruneZeroGroups(groups) {
  return (groups || [])
    .map((grp) => {
      const accounts = (grp.accounts || []).filter((a) => !isZeroAccount(a));
      const subGroups = (grp.subGroups || []).map(pruneSubGroup).filter(Boolean);
      if (!accounts.length && !subGroups.length && !grp.total) return null;
      return { ...grp, accounts, subGroups };
    })
    .filter(Boolean);
}
