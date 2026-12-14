const ones = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
  "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
  "Seventeen", "Eighteen", "Nineteen",
];
const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function wordsIN(n) {
  if (n === 0) return "";
  if (n < 20)  return ones[n] + " ";
  if (n < 100) return tens[Math.floor(n / 10)] + " " + wordsIN(n % 10);
  if (n < 1000)      return ones[Math.floor(n / 100)]      + " Hundred "   + wordsIN(n % 100);
  if (n < 100000)    return wordsIN(Math.floor(n / 1000))  + "Thousand "   + wordsIN(n % 1000);
  if (n < 10000000)  return wordsIN(Math.floor(n / 100000))  + "Lakh "     + wordsIN(n % 100000);
  return               wordsIN(Math.floor(n / 10000000)) + "Crore "        + wordsIN(n % 10000000);
}

/**
 * Converts a numeric amount to Indian-system words, paise included.
 *   1500000    → "Rupees Fifteen Lakh Only"
 *   24600.40   → "Rupees Twenty Four Thousand Six Hundred and Forty Paise Only"
 *   0.75       → "Rupees Zero and Seventy Five Paise Only"
 * Works in whole paise (rounded to 2 decimals) so float noise such as
 * 0.1 + 0.2 never turns into an extra paisa.
 */
export function amountToWordsIN(amount) {
  const paiseTotal = Math.round(Math.abs(Number(amount) || 0) * 100);
  const rupees = Math.floor(paiseTotal / 100);
  const paise = paiseTotal % 100;
  const rupeeWords = rupees === 0 ? "Zero" : wordsIN(rupees).replace(/\s+/g, " ").trim();
  if (paise === 0) return `Rupees ${rupeeWords} Only`;
  const paiseWords = wordsIN(paise).replace(/\s+/g, " ").trim();
  return `Rupees ${rupeeWords} and ${paiseWords} Paise Only`;
}
