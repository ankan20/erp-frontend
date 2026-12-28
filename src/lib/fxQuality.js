// How much a device can carry: event days, the snow, the side menu, blur behind pop-ups.
//   lite : detailed drawings, few moving parts, nothing drawn per frame (phones with little memory, old laptops)
//   rich : the same, plus light, smoke, fire and sparks drawn by the graphics chip (components/season/fx)
// The first guess comes from what the browser tells about the device. The fx engine then measures itself: a device
// that turns out slow is remembered as "lite" for a week, then it gets another chance. The Christmas snow
// (season/snowEngine.js) and, all year, the side menu (layout/SideMenu.jsx) watch the device too. Everything switches
// over at once, without a reload (useFxLite). "Reduce motion" and data saver always mean lite.
import { useSyncExternalStore } from "react";
import { getCookie, setCookie } from "@/lib/cookies";

const SLOW_COOKIE = "edox_fx_lite";
const TEST_KEY = "edox:fxTest"; // Settings > Event Themes: "rich" / "lite", this tab only

export const getFxTest = () => { try { return sessionStorage.getItem(TEST_KEY) || ""; } catch { return ""; } };
export const setFxTest = (v) => { try { if (v) sessionStorage.setItem(TEST_KEY, v); else sessionStorage.removeItem(TEST_KEY); } catch { /* automatic */ } };

function guess() {
  if (navigator.connection?.saveData) return "lite";
  const cores = navigator.hardwareConcurrency || 2;
  const memory = navigator.deviceMemory; // Chrome only: 0.25 … 8
  const phone = window.matchMedia("(pointer: coarse)").matches;
  if (phone) return cores >= 6 && (memory === undefined || memory >= 8) ? "rich" : "lite";
  if (cores < 4 || memory < 4 || (cores <= 4 && memory <= 4)) return "lite"; // 4 threads with 4 GB: the usual old office PC
  return "rich";
}
export function fxQuality() {
  if (typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "lite";
  return getFxTest() || (getCookie(SLOW_COOKIE) === "1" ? "lite" : guess());
}
const waiting = new Set();
const subscribe = (fn) => { waiting.add(fn); return () => waiting.delete(fn); };
/** Called by the engine when it could not keep up. */
export const markSlow = () => {
  if (getFxTest()) return;
  setCookie(SLOW_COOKIE, "1", { days: 7 });
  waiting.forEach((fn) => fn());
};
/** true on a weak device; turns true the moment this one proves slow. */
export const useFxLite = () => useSyncExternalStore(subscribe, () => fxQuality() === "lite", () => true);
