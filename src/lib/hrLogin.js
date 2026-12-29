// HR login: a mail ID and password of its own, made by the super admin (Settings > User ID & Password).
// It opens the whole HRMS for every project and nothing else; the person's normal login ID opens the
// normal ERP. The server decides (backend app/modules/hr/access.py); this only shows the right screens.
import { ROLE_HOME } from "@/config/role.config";
import { getCookie } from "@/lib/cookies";
import { getLocalStorage } from "@/lib/localStorage";

export const HR_LOGIN_KEY = "hrLogin"; // { payroll: bool }, only while logged in as HR
export const HR_HOME = "/hr-management/dashboard";

export const isHrLogin = () => !!getLocalStorage(HR_LOGIN_KEY);
export const hasPayroll = () => !!getLocalStorage(HR_LOGIN_KEY)?.payroll;

/** Where this login starts. */
export const homePath = (fallback = "/dashboard") => (isHrLogin() ? HR_HOME : ROLE_HOME[getCookie("role")] || fallback);
