import API_BASE_URL from "@/config/api.config";
import { getCookie } from "./cookies";
import { clearAuthCookies } from "@/lib/cookies";
import { getLocalStorage } from "./localStorage";
import { announceAction, notifyDataChanged } from "./dataSync";

let signingOut = false; // cleared by the full page load that opens the login page

const getAuth = () => {
  if (typeof window === "undefined") return {};
  return {
    token: getLocalStorage("token"),
  };
};

// The browser only says "Failed to fetch" when a request gets no answer. Say what happened instead.
const noAnswerError = async (method, data) => {
  if (data instanceof FormData) {
    for (const v of data.values()) {
      if (!(v instanceof File) || !v.size) continue;
      try {
        await v.slice(0, 1).arrayBuffer();
      } catch {
        // the browser refuses to send a file that was saved again, moved or deleted after it was chosen
        return new Error(`"${v.name}" was changed or moved after you attached it. Attach it again, then save.`);
      }
    }
  }
  return new Error(method === "GET"
    ? "Could not reach the server. Check your internet connection and try again."
    : "No answer from the server. Check your internet connection, and check the list before trying again.");
};

export const apiRequest = async ({
  url,
  method = "GET",
  data,
  headers = {},
  params,
  requireAuth = true,
}) => {
  const { token } = getAuth();
  const isFormData = data instanceof FormData;

  const query =
    params && Object.keys(params).length
      ? `?${new URLSearchParams(params).toString()}`
      : "";

  const finalHeaders = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(requireAuth && token && { Authorization: `Bearer ${token}` }),
    ...headers,
  };

  const res = await fetch(`${API_BASE_URL}${url}${query}`, {
    method,
    headers: finalHeaders,
    body: data
      ? isFormData
        ? data //raw FormData
        : JSON.stringify(data)
      : undefined,
  }).catch(async (err) => {
    throw err?.name === "TypeError" ? await noAnswerError(method, data) : err;
  });

  let result;
  try {
    result = await res.json();
  } catch {
    result = null;
  }

  if (!res.ok) {
    if (res.status === 401 && requireAuth && typeof window !== "undefined") {
      const alreadyOnLogin = window.location.pathname === "/login";
      // answer to a call made before this browser changed login (another tab, or a Master ID
      // entering / leaving an account): the login in use now is not the one that ended
      const now = getLocalStorage("token");
      if (now && now !== token) return;
      // Master ID inside someone's account: the visit is over, not the master's own login
      if (getLocalStorage("masterVisit")) {
        import("./masterId").then((m) => m.backToUserList("Your time inside that account is over. Enter it again to continue."));
        return;
      }
      if (!alreadyOnLogin) {
        // several requests of one page fail together: one message, one redirect
        if (signingOut) return;
        signingOut = true;
        const msg = result?.message || result?.msg || "You have been logged out. Please sign in again.";
        clearAuthCookies();
        import("sonner").then(({ toast }) => {
          toast.error(msg, { duration: 4000 });
        });
        setTimeout(() => {
          window.location.href = "/login";
        }, 1500);
        return;
      }
    }
    if (res.status === 403 && typeof window !== "undefined") {
      import("sonner").then(({ toast }) => {
        const inside = getLocalStorage("masterVisit"); // Master ID: the server says what is blocked inside
        toast.error((inside && result?.message) || "You don't have permission to perform this action");
      });
    }
    announceAction(method, url, false);
    let msg = result?.message || result?.msg;
    // refused by the server's request limit, before the ERP saw it (deploy/nginx/erp-limits.sh)
    if (!msg && res.status === 429) msg = "Too many requests. Please wait a few seconds and try again.";
    const err = new Error(msg || "API Error");
    err.status = res.status;          // e.g. 409 needsOvertime from the MIS task clock
    err.data = result?.data;
    throw err;
  }

  // tell other open windows that data changed (create / update / delete)
  notifyDataChanged(method, url);
  announceAction(method, url, true);

  // auto-publish audit meta for single-record GET responses
  // handles both array-of-one  (data: [{...}])  and plain-object  (data: {...})
  if (method === "GET" && typeof window !== "undefined" && result?.data) {
    const d = result.data;
    const r = Array.isArray(d) && d.length === 1
      ? d[0]
      : (!Array.isArray(d) && typeof d === "object" ? d : null);
    if (r) {
      const createdAt = r.createdAt || r.created_at || null;
      const updatedAt = r.updatedAt || r.updated_at || null;
      const createdBy = r.createdBy || r.created_by || null;
      const updatedBy = r.updatedBy || r.updated_by || null;
      if (createdAt || updatedAt || createdBy || updatedBy) {
        window.dispatchEvent(
          new CustomEvent("erp:recordmeta", {
            detail: {
              createdAt: typeof createdAt === "string" ? createdAt : null,
              updatedAt: typeof updatedAt === "string" ? updatedAt : null,
              createdBy: typeof createdBy === "string" ? createdBy : null,
              updatedBy: typeof updatedBy === "string" ? updatedBy : null,
            },
          })
        );
      }
    }
  }

  return result;
};
