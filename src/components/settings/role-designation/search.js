// Searching on the Role & Designation page: every typed word must be found, in any order,
// and what was found is marked yellow.
export const FOUND = "bg-[#ffe14d] text-black font-semibold rounded-[2px]";
export const searchWords = (q) => String(q || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
export const matchesAll = (text, words) => {
  const t = String(text || "").toLowerCase();
  return words.every((w) => t.includes(w));
};
