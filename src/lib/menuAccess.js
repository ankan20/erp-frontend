// Which modules a login sees. Used by the side menu, the module pages (/modules) and the path line of the page header.
import { ROLE } from "@/config/role.config";
import { isHrLogin } from "@/lib/hrLogin";

/** onMaster: Master shows in the menu only while one of its pages is open. */
export function isModuleVisible(item, { role, onMaster, showIssues, showRegister }) {
  if (isHrLogin()) return item.key === "hr"; // logged in as HR: HRMS only
  // Issues & Requests: own access list + kill switch, decided by the backend
  if (item.issueTracker) return showIssues;
  if (item.documentRegister) return showRegister; // own access lists, decided by the backend
  if (role === ROLE.SUPER_ADMIN) {
    if (item.title === "Settings") return true;
    if (item.title === "MIS") return true; // super admin sees / edits everyone's tasks
    if (item.title === "Master") return onMaster;
    return false;
  }
  if (role === ROLE.ADMIN) return item.title === "Master";
  if (role === ROLE.ADMIN2) return item.key === "hr"; // only Organization Structure, see canOpenRoute
  // General user: Resources etc., plus Master only when on a /master/* page
  if (item.title === "Settings") return false;
  if (item.title === "Master") return onMaster;
  return true;
}
