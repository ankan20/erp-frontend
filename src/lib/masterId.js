// Master ID: a special login that sees every user and can enter their account.
//
// localStorage while inside someone's account:
//   token / userName / cookies …  the entered user's, exactly as after their own login
//   masterLogin                   the master's own login, to come back to
//   masterVisit                   { name, login, expiresAt }: what the yellow bar shows
// Entering and coming back wipe everything the previous person left in this browser and load the
// page afresh, so no project, permission or unsaved filter is carried over. `masterVisit` is always
// written last: other open tabs watch it and reload themselves (MasterBar).
import API_BASE_URL, { API_ENDPOINTS } from "@/config/api.config";
import { ROLE, ROLE_HOME } from "@/config/role.config";
import { clearAuthCookies, getCookie, setCookie } from "@/lib/cookies";
import { setPerson } from "@/lib/eventDay";
import { HR_LOGIN_KEY } from "@/lib/hrLogin";
import { getLocalStorage, setLocalStorage } from "@/lib/localStorage";

const LOGIN_KEY = "masterLogin";
export const VISIT_KEY = "masterVisit";
const NOTE_KEY = "masterNote"; // message to show on the user list after coming back

export const getVisit = () => getLocalStorage(VISIT_KEY);
export const isVisiting = () => !!getVisit();
export const isMasterHome = () => getCookie("role") === ROLE.MASTER;

/** Save a login (the answer of /auth/login or /master-access/enter) in this browser. */
export async function applyLogin(user) {
  let companyId = null;
  if (user.role === ROLE.SUPER_ADMIN) {
    const res = await call(API_ENDPOINTS.GET_COMPANIES, { token: user.token });
    companyId = res?.data?.[0]?.companyId;
  }
  setLocalStorage("token", user.token);
  setCookie("userId", user.id);
  setLocalStorage("userName", user.username);
  setPerson(user); // birthday and gender, for the event days
  setCookie("role", user.role);
  if (user.role === ROLE.SUPER_ADMIN) setCookie("companyId", companyId);
  localStorage.removeItem(HR_LOGIN_KEY);
  if (user.hrLogin) { // logged in as HR: its rights come with the login, there is no project to choose
    setLocalStorage(HR_LOGIN_KEY, { payroll: !!user.hrLogin.payroll });
    setLocalStorage("permissions", user.hrLogin.permissions);
  }
}

// Not apiRequest: these calls carry a chosen token, and a 401 here must not sign the browser out.
async function call(url, { token, method = "GET", data } = {}) {
  const res = await fetch(`${API_BASE_URL}${url}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: data ? JSON.stringify(data) : undefined,
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(body?.message || body?.msg || "Something went wrong");
    err.status = res.status;
    throw err;
  }
  return body;
}

/** Forget everything the last person left, except look-and-feel marks and the master's own keys. */
export function wipeBrowser() {
  clearAuthCookies();
  const keep = (k) => k === LOGIN_KEY || k === VISIT_KEY || (k.startsWith("edox:") && k !== "edox:me");
  Object.keys(localStorage).filter((k) => !keep(k)).forEach((k) => localStorage.removeItem(k));
  sessionStorage.clear();
}

export async function enterUser(userId) {
  const master = {
    token: getLocalStorage("token"),
    id: getCookie("userId"),
    username: getLocalStorage("userName"),
    role: ROLE.MASTER,
  };
  const res = await call(API_ENDPOINTS.MASTER_ID.ENTER, { token: master.token, method: "POST", data: { userId } });
  const user = res.data[0];
  setLocalStorage(LOGIN_KEY, master);
  wipeBrowser();
  await applyLogin(user);
  setLocalStorage("consent_accepted", "true"); // the consent form is for the real person to answer
  setLocalStorage(VISIT_KEY, { name: user.username, login: user.loginUserName, expiresAt: user.expiresAt });
  window.location.replace(ROLE_HOME[user.role] || "/dashboard");
}

let leaving = false;

/** Back to the user list. `note` is shown there (e.g. when the time ran out). */
export async function backToUserList(note) {
  if (leaving) return;
  leaving = true;
  const master = getLocalStorage(LOGIN_KEY);
  if (!master) { // another tab is already back (or the browser was cleared)
    if (isVisiting()) { wipeBrowser(); localStorage.removeItem(VISIT_KEY); }
    window.location.replace("/");
    return;
  }
  try {
    await call(API_ENDPOINTS.MASTER_ID.LEAVE, { token: master.token, method: "POST" });
  } catch { /* the visit also ends by itself when its time is over */ }
  wipeBrowser();
  await applyLogin(master);
  setLocalStorage("consent_accepted", "true");
  if (note) sessionStorage.setItem(NOTE_KEY, note);
  localStorage.removeItem(LOGIN_KEY);
  localStorage.removeItem(VISIT_KEY);
  window.location.replace(ROLE_HOME.master);
}

export const takeNote = () => {
  const note = sessionStorage.getItem(NOTE_KEY);
  sessionStorage.removeItem(NOTE_KEY);
  return note;
};

/** Headers for the logout call: inside an account, Logout signs out the master as well. */
export const logoutHeaders = () => {
  const master = isVisiting() ? getLocalStorage(LOGIN_KEY) : null;
  return master ? { Authorization: `Bearer ${master.token}` } : {};
};
