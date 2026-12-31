// Amounts of a sale claim / certified (RA) bill — one place for both forms.
//
//   This Bill (Basic)  = sum of qty × rate, each line rounded to paise (same as the server)
//   Total Bill         = This Bill + its GST
//   Pre Certified      = basic the client certified on earlier bills of the order (from the server)
//   Cumulative         = Pre Certified + This Bill, both basic

export const round2 = (n) => Math.round(Number(((Number(n) || 0) * 100).toPrecision(15))) / 100;

export const lineAmount = (qty, rate) => round2(Number(qty || 0) * Number(rate || 0));

export const lineGst = (qty, rate, gstPercent) => round2((lineAmount(qty, rate) * Number(gstPercent || 0)) / 100);

export const sumOf = (rows, pick) => round2((rows || []).reduce((s, r) => s + Number(pick(r) || 0), 0));

// Claimed qty not on another certified bill yet (qty is kept to 4 decimals)
export const qtyLeft = (claimed, done) => Math.max(Number((Number(claimed || 0) - Number(done || 0)).toFixed(4)), 0);

const lineKey = (type, slNo) => `${type}:${slNo}`;

// Fresh "previous" figures from order-lookup put on the lines already in the form; what was typed stays.
export const mergePrevious = (items, lookup, keys) => {
  const fresh = new Map([
    ...(lookup?.boqItems || []).map((it) => [lineKey("boq", it.slNo), it]),
    ...(lookup?.items || []).map((it) => [lineKey("non-boq", it.slNo), it]),
  ]);
  return (items || []).map((it) => {
    const f = fresh.get(lineKey(it.type, it.slNo));
    return f ? { ...it, ...Object.fromEntries(keys.map((k) => [k, f[k] ?? 0])) } : it;
  });
};

// A complete, sensible date only: half-typed years are not sent
export const usableDate = (d) => (/^20\d{2}-\d{2}-\d{2}$/.test(d || "") ? d : "");

// Keeps the saved value readable when it is not among the options (other project open, order sent back…)
export const withSaved = (options, valueKey, value, option) =>
  !value || options.some((o) => String(o[valueKey]) === String(value)) ? options : [...options, { [valueKey]: value, ...option }];
