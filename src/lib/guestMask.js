// Guest users must not see who the company is or anyone's contact details.
// maskText() rewrites a piece of text; isGuest() reads the logged-in role.
import { getCookie } from "@/lib/cookies";
import { ROLE } from "@/config/role.config";

export const isGuest = () => getCookie("role") === ROLE.GUEST;

const MASK = "XXXXXXXX";

// Order matters: the longest / most specific patterns go first.
const RULES = [
  // website / email domains of the company
  [/(https?:\/\/)?(www\.)?dishaan[\w-]*\.[a-z.]+/gi, "www.XXXXXXXX.com"],
  // any email address
  [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "XXXXXXXX@XXXX.com"],
  // company name, with or without "(India) Pvt. Ltd."
  [/dishaan[\s-]*hi[\s-]*tech(\s*\(india\))?(\s*(pvt\.?|private))?(\s*(ltd\.?|limited))?/gi, MASK],
  [/dishaan\w*/gi, MASK],
  // company GSTIN / PAN, address, signatory
  [/19AAGCD1136P1ZC/gi, "XXXXXXXXXXXXXXX"],
  [/AAGCD1136P/gi, "XXXXXXXXXX"],
  [/narayan\s*pakuria\s*uttarpara/gi, MASK],
  [/kolaghat/gi, MASK],
  [/\b721\s?151\b/g, "XXXXXX"],
  [/biswajit\s+dinda/gi, "XXXXXXXX XXXXX"],
  // Indian mobile numbers: 9876543210, 98765 43210, +91-9876543210
  [/(\+?91[\s-]?)?(?<!\d)[6-9]\d{4}[\s-]?\d{5}(?!\d)/g, "XXXXXXXXXX"],
];

const QUICK = /dishaan|@|\d{5}|19AAGCD|AAGCD|pakuria|kolaghat|721|biswajit/i;

export function maskText(text) {
  if (!text || !QUICK.test(text)) return text;
  let out = text;
  for (const [re, rep] of RULES) out = out.replace(re, rep);
  return out;
}
