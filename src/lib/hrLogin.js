// HR login: a mail ID and password of its own, made by the super admin (Settings > User ID & Password).
// It opens the whole HRMS for every project and nothing else; the person's normal login ID opens the
// normal ERP. The server decides (backend app/modules/hr/access.py); this only shows the right screens.
import { ROLE_HOME } from "@/config/role.config";
import { getCookie } from "@/lib/cookies";
import { getLocalStorage } from "@/lib/localStorage";

export const HR_LOGIN_KEY = "hrLogin"; // { payroll: bool }, only while logged in as HR
export const HR_HOME = "/hr-management/dashboard";

// Pages only an HR login opens (HR_ONLY in the backend). A right from Role & Designation opens none of them;
// everyone still reads their own attendance, leave, KRA and notices (selfService in sidebar.config.js).
export const HR_ONLY_KEYS = new Set([
  "recruitment", "offer_letter", "appointment_letter", "onboarding", "employee_management", "employee_fnf", "hr_attendance",
  "leave", "payroll", "statutory_compliance", "performance_appraisal", "fy_kra", "circular", "notice",
]);

export const isHrLogin = () => !!getLocalStorage(HR_LOGIN_KEY);
export const hasPayroll = () => !!getLocalStorage(HR_LOGIN_KEY)?.payroll;

/** Where this login starts. */
export const homePath = (fallback = "/dashboard") => (isHrLogin() ? HR_HOME : ROLE_HOME[getCookie("role")] || fallback);
