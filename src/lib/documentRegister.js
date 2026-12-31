// Document Register: pages of important documents kept in Edox Drive. Every call goes to the
// ERP backend (/document-register), which asks Drive for the signed-in user.
// Previews and downloads come straight from Drive, by a 10-minute address.
import { useSyncExternalStore } from "react";
import API_BASE_URL from "@/config/api.config";
import { apiRequest } from "@/lib/apiClient";
import { getLocalStorage } from "@/lib/localStorage";

const ROOT = "/document-register";
const PIECE = 4 * 1024 * 1024;
const RETRIES = 5;

export const call = (path = "", method = "GET", data) =>
  apiRequest({ url: `${ROOT}${path}`, method, data }).then((r) => r?.data);

export const ROLES = [["view", "View", "see, preview and download"], ["add", "Add", "also upload and edit details"],
  ["manage", "Manage", "also delete, share and give access"]];

// ── menu item: shown to super admins and to people who were given a page ──
let status = null;
let loading = null;
let forToken = null;
const listeners = new Set();
const OFF = { showMenu: false, canCreate: false };

export function refreshRegisterStatus() {
  forToken = getLocalStorage("token");
  loading = call("/status")
    .then((d) => { status = { ...OFF, ...(d || {}) }; })
    .catch(() => { status = OFF; })
    .finally(() => { loading = null; listeners.forEach((l) => l()); });
  return loading;
}

function subscribe(listener) {
  listeners.add(listener);
  const stale = status && forToken !== getLocalStorage("token"); // another user logged in
  if ((!status || stale) && !loading) refreshRegisterStatus();
  return () => listeners.delete(listener);
}

export const useRegisterStatus = () => useSyncExternalStore(subscribe, () => status, () => null);

// ── files ──
const SHOWN = ["application/pdf", "image/png", "image/jpeg", "image/gif", "image/webp", "video/mp4", "video/webm",
  "audio/mpeg", "text/plain"];
export const canShow = (doc) => SHOWN.includes(doc.mime_type);

export const ticket = (pageId, kind, docIds) => call(`/${pageId}/tickets`, "POST", { kind, doc_ids: docIds }).then((d) => d.url);

export async function startDownload(pageId, kind, docIds) {
  const a = document.createElement("a");
  a.href = await ticket(pageId, kind, docIds);
  a.rel = "noreferrer";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

async function sendPiece(url, body) {
  let res;
  try {
    res = await fetch(`${API_BASE_URL}${ROOT}${url}`, {
      method: "PUT", body, headers: { Authorization: `Bearer ${getLocalStorage("token")}`, "Content-Type": "application/octet-stream" },
    });
  } catch {
    throw Object.assign(new Error("The connection was lost while uploading."), { again: true });
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(json?.message || `Upload failed (${res.status}).`), { again: res.status >= 500 || res.status === 409 });
  return json.data;
}

// One file, in pieces; carries on where it stopped after a dropped connection.
export async function uploadDoc(pageId, file, details, onProgress) {
  const base = `/${pageId}/uploads`;
  const up = await call(base, "POST", { file_name: file.name, size: file.size });
  let offset = 0;
  let failures = 0;
  try {
    while (offset < file.size) {
      try {
        offset = (await sendPiece(`${base}/${up.id}?offset=${offset}`, file.slice(offset, offset + Math.min(PIECE, up.chunk_bytes)))).received;
        failures = 0;
      } catch (e) {
        if (!e.again || ++failures > RETRIES) throw e;
        await new Promise((r) => setTimeout(r, 1000 * 2 ** failures));
        offset = (await call(`${base}/${up.id}`)).received;
      }
      onProgress?.(offset / file.size);
    }
    return (await call(`${base}/${up.id}/complete`, "POST", details)).document;
  } catch (e) {
    call(`${base}/${up.id}`, "DELETE").catch(() => {});
    throw e;
  }
}

// ── text ──
export const day = (iso) => (iso ? iso.slice(0, 10).split("-").reverse().join("-") : "");
export const dayTime = (iso) => (iso ? new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "");
export function size(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}
export function expiryState(doc) {
  if (!doc.expiry_date) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Math.round((new Date(`${doc.expiry_date}T00:00:00`) - today) / 86400000);
  if (days < 0) return { label: "Expired", className: "text-red-600" };
  if (days <= 30) return { label: days === 0 ? "Expires today" : `${days} day${days === 1 ? "" : "s"} left`, className: "text-amber-700" };
  return null;
}
export const matches = (doc, text) => {
  const t = text.trim().toLowerCase();
  return !t || [doc.title, doc.doc_no, doc.category, doc.remarks, doc.file_name].some((v) => (v || "").toLowerCase().includes(t));
};
