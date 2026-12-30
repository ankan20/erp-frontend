/**
 * Balance Sheet / P&L tree → export rows [Particulars, Debit, Credit, Amount],
 * every sub-group level included (the screens open to any depth, so the PDF and
 * Excel must print any depth too, or the lines would not add up to the totals).
 *
 * num: how an amount is written — formatAmount for PDF, (v) => v || 0 for Excel
 */
export function flattenGroups(letter, groups, num) {
  const rows = [];
  const pad = (depth) => "  ".repeat(depth);
  const account = (acc, no, depth) =>
    rows.push([`${pad(depth)}${no}  ${acc.ccCode} - ${acc.ccName}`, num(acc.debit || 0), num(acc.credit || 0), num(acc.net || 0)]);

  // accounts first, then the sub-groups, numbered in one run (as on screen)
  const inside = (node, children, no, depth) => {
    const accounts = node.accounts || [];
    accounts.forEach((acc, i) => account(acc, `${no}.${i + 1}`, depth + 1));
    (children || []).forEach((sg, i) => {
      const sgNo = `${no}.${accounts.length + i + 1}`;
      rows.push([`${pad(depth)}${sgNo}  ${sg.subGroupName}`, "", "", num(sg.total || 0)]);
      inside(sg, sg.children, sgNo, depth + 1);
    });
  };

  (groups || []).forEach((grp, i) => {
    const no = `${letter}.${i + 1}`;
    rows.push([`  ${no}  ${grp.groupName}`, "", "", num(grp.total || 0)]);
    inside(grp, grp.subGroups, no, 2);
  });
  return rows;
}

/** Rows outside the groups that count in the totals: debtors, creditors, banks, P&L A/c. */
export function flattenExtras(extras, num) {
  const rows = [];
  (extras || []).filter((e) => !e.isMemo).forEach((e) => {
    rows.push([`  ${e.label}`, "", "", num(e.balance || 0)]);
    (e.details || []).forEach((d) => rows.push([`      ${d.code || ""} - ${d.name || ""}`, "", "", num(d.balance || 0)]));
  });
  return rows;
}
