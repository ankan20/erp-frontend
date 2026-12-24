// Christmas season: one place for "is it on?" — snow and the Christmas dark theme.
// Kept in cookies, not localStorage, because logging out clears localStorage.
import { getCookie, setCookie } from "@/lib/cookies";
import { SANTA_KEY } from "@/lib/intro";
import { dayKey, getEvent, subscribeEvent, today } from "@/lib/eventDay"; // today, or the day being previewed (?day=12-25)

// Banner by date ("month-day", month 1-12); no entry = no banner.
const GREETINGS = { "12-24": "Christmas Eve", "12-25": "Merry Christmas" };

// Santa's night plays once after login on these days.
const SANTA_NIGHTS = {
  "12-24": { wish: "Christmas Eve", gifts: false },
  "12-25": { wish: "Merry Christmas", gifts: true }, // he drops presents on the way
};

// Months the snow and the theme switch show in (0 = January).
export const SEASON_MONTHS = [11, 0];

export const THEME_COOKIE = "edox_christmas";
const SNOW_OFF_COOKIE = "edox_snow_off";

const listeners = new Set();
let state = null;
let channel = null;
let clock = 0;
let stopEvents = null;
let flight = null; // { id, wish, gifts } while he is in the air
let flights = 0;
const SERVER = { inSeason: false, christmas: false, snow: false, greeting: null, flight: null };

function read() {
  const now = today();
  // an event day or birthday in these months wears its own theme; switched off, Christmas is back.
  // 24 and 25 December are always Christmas (eventDay has no event on them).
  const inSeason = SEASON_MONTHS.includes(now.getMonth()) && !getEvent().event;
  return {
    inSeason,
    christmas: inSeason && getCookie(THEME_COOKIE) !== "0", // on unless switched off
    snow: inSeason && getCookie(SNOW_OFF_COOKIE) !== "1",
    greeting: (inSeason && GREETINGS[dayKey(now)]) || null,
    flight,
  };
}
function refresh() {
  state = read();
  listeners.forEach((fn) => fn());
}

// A page left open overnight moves on to the next day by itself.
function checkDate() {
  const next = read();
  if (next.greeting !== state?.greeting || next.inSeason !== state?.inSeason) refresh();
}

export function subscribeSeason(fn) {
  if (!listeners.size) {
    clock = setInterval(checkDate, 30000);
    stopEvents = subscribeEvent(checkDate);
  }
  if (!channel && typeof BroadcastChannel !== "undefined") {
    // other tabs and split-view windows follow along
    channel = new BroadcastChannel("edox-season");
    channel.onmessage = refresh;
  }
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
    if (listeners.size) return;
    clearInterval(clock);
    stopEvents?.();
  };
}
export const getSeason = () => (state ??= read());
export const getServerSeason = () => SERVER;

/**
 * Santa takes off: on his days, once after login and after each project choice. `preview` shows it at once, whatever the day:
 * ?santa = today's version, ?santa=24 or ?santa=25 = that day's.
 */
export function flySanta(preview = null) {
  const { inSeason, snow } = getSeason();
  if (flight || !inSeason) return;
  let night = SANTA_NIGHTS[dayKey()];
  if (preview !== null) night = SANTA_NIGHTS[`12-${preview}`] || night || SANTA_NIGHTS["12-25"];
  else {
    if (!snow || !night || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    try {
      if (sessionStorage.getItem(SANTA_KEY) === dayKey()) return;
      sessionStorage.setItem(SANTA_KEY, dayKey());
    } catch { return; }
  }
  flight = { id: ++flights, ...night };
  refresh();
}
export function santaLanded() {
  flight = null;
  refresh();
}

function change(cookie, value) {
  setCookie(cookie, value, { days: 60 });
  refresh();
  channel?.postMessage("changed");
}
export const toggleChristmas = () => change(THEME_COOKIE, getSeason().christmas ? "0" : "1");
export const toggleSnow = () => change(SNOW_OFF_COOKIE, getSeason().snow ? "1" : "0");

// Runs before the first paint so a page never flashes white with the theme on.
export const SEASON_BOOT = `(function(){try{
if(location.pathname.indexOf("/print")===0)return;
if([${SEASON_MONTHS}].indexOf((window.__edoxDay||new Date()).getMonth())<0)return;
if(/(?:^|; )${THEME_COOKIE}=0/.test(document.cookie))return;
var h=document.documentElement;if(h.getAttribute("data-event"))return;h.setAttribute("data-christmas","loading");
setTimeout(function(){if(h.getAttribute("data-christmas")==="loading")h.removeAttribute("data-christmas")},3000);
}catch(e){}})()`;
