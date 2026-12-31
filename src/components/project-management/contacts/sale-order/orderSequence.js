// A sale order comes from the API as two lists (Non-BOQ and BOQ). `serial` is each
// line's place in the whole order, in the sequence it was entered or uploaded.
export function linesInOrder(order) {
  const rows = [
    ...(order?.items || []).filter(Boolean).map((it) => ({ ...it, type: "non-boq" })),
    ...(order?.boqItems || []).filter(Boolean).map((it) => ({ ...it, type: "boq" })),
  ];
  return rows.map((r, i) => [r, r.serial ?? i + 1]).sort((a, b) => a[1] - b[1]).map(([r]) => r);
}

/** For print: the same with the lines an amendment deleted, at their number and without figures. */
export function linesWithDeleted(order) {
  const gone = (order?.removedLines || []).map((r) => ({
    ...r, removed: true, itemName: `${r.itemName || ""} (deleted by ${r.removedBy})`, itemNameDesc: undefined,
    orderQty: 0, rate: 0, amount: 0, gstPercent: 0, gstAmount: 0,
  }));
  return gone.length ? [...linesInOrder(order), ...gone].sort((a, b) => a.serial - b.serial) : linesInOrder(order);
}
