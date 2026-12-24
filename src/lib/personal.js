// Date of birth and gender of a person, the same rules as the backend (hr/employee/personal.py).
export const GENDERS = ["Male", "Female", "Other"].map((g) => ({ label: g, value: g }));
export const OLDEST_DOB = "1900-01-01";

export const todayISO = () => {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
};

/** What is wrong with a date of birth, or "" (blank is allowed). */
export function dobError(value) {
  if (!value) return "";
  if (value > todayISO()) return "Date of birth cannot be in the future";
  if (value < OLDEST_DOB) return "Date of birth must be after 1900";
  return "";
}
