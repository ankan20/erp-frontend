// Which event is today? One small store for the yearly event days (config/events.config.js) and
// the logged-in person's birthday. Christmas keeps its own store in lib/season.js.
//
// Try any day:  ?day=10-31   ?day=halloween   ?day=3-8&gender=Female   ?day=birthday&gender=Male&theme=rocket   ?day=12-25   ?day=off
// It lasts for this browser tab only and changes nothing for anybody else. It works on your own computer
// (localhost) and for a super admin on the live site; for everybody else the address does nothing.
import { BIRTHDAYS, EVENTS, birthdayFor, eventOn } from "@/config/events.config";
import { getCookie, setCookie } from "@/lib/cookies";
import { SHOW_KEY, replayIntro } from "@/lib/intro";

const PREVIEW_KEY = "edox:dayPreview"; // { d: "10-31", b: true, g: "Female", t: "garden" }
export const PERSON_KEY = "edox:me";   // { b: "10-31", g: "Female", t: "garden" }: day and month only, never the year
export const SIGNED_OUT = "edox:signed-out";
const OFF_COOKIE = "edox_event_off";
const BUDDY_COOKIE = "edox_buddy_off";
const CARD_COOKIE = "edox_card_seen";
const CHRISTMAS = ["12-24", "12-25"];
const BIRTHDAY_PREVIEW_DAY = "7-21"; // a day without any other event

const readJson = (storage, key) => {
  try { return JSON.parse(window[storage].getItem(key) || "null"); } catch { return null; }
};

// ─── the day
let preview; // undefined = not read yet
const getPreview = () => {
  if (typeof window === "undefined") return null;
  return (preview ??= readJson("sessionStorage", PREVIEW_KEY) || false) || null;
};

/** Now, or the previewed day. */
export function today() {
  const now = new Date();
  const p = getPreview();
  if (p) {
    const [m, d] = p.d.split("-");
    now.setMonth(m - 1, d);
  }
  return now;
}
export const dayKey = (d = today()) => `${d.getMonth() + 1}-${d.getDate()}`;
const isLeap = (y) => new Date(y, 1, 29).getDate() === 29;

export function setPreview(next) {
  try {
    if (next) sessionStorage.setItem(PREVIEW_KEY, JSON.stringify(next));
    else sessionStorage.removeItem(PREVIEW_KEY);
  } catch { /* nothing to remember it in */ }
  replayIntro();
  const url = new URL(window.location.href);
  ["day", "gender", "theme"].forEach((k) => url.searchParams.delete(k));
  window.location.replace(url);
}
export const birthdayPreview = (b) => ({ d: BIRTHDAY_PREVIEW_DAY, b: true, g: b.for || "Other", t: b.key });

// ─── the store
const SERVER = { day: null, event: null, available: null, birthday: false, card: null, buddy: false, preview: null, show: 0, intro: false };
const listeners = new Set();
let state = null;
let midnight = 0;
let shows = 0;       // counts up: the falling / flying pieces play again
let intro = false;   // the loading screen is up
let previewOff = false; // the switches, while trying a day out: never saved
let previewNoBuddy = false;
let cardOpen = null; // null = decide by itself, true / false = opened / closed by the person

const cardStamp = (day) => `${today().getFullYear()}-${day}:${getCookie("userId") || ""}`;

function read() {
  const now = today();
  const day = dayKey(now);
  const p = getPreview();
  const me = p ? { b: p.b ? day : null, g: p.g, t: p.t } : readJson("localStorage", PERSON_KEY) || {};
  // born on 29 February: 28 February in other years
  const birthday = !!me.b && (me.b === day || (me.b === "2-29" && day === "2-28" && !isLeap(now.getFullYear())));
  const mine = birthday ? BIRTHDAYS.find((b) => b.key === me.t) || birthdayFor(me.g, "", now.getFullYear()) : eventOn(day);
  const available = CHRISTMAS.includes(day) ? null : mine; // Christmas keeps its own theme; a birthday then only gets its card
  const off = p ? previewOff : getCookie(OFF_COOKIE) === day;
  const event = off ? null : available;
  const look = birthday || (mine?.card && mine.card.gender === me.g) ? mine : null; // who gets a card, and in which style
  const open = cardOpen ?? (!!look && (p ? true : getCookie(CARD_COOKIE) !== cardStamp(day)));
  return { day, event, available, birthday, card: look && { look, open }, buddy: !!available?.buddy && !(p ? previewNoBuddy : getCookie(BUDDY_COOKIE) === "1"), preview: p, show: shows, intro };
}
function refresh() {
  state = read();
  listeners.forEach((fn) => fn());
}

function checkDay() {
  if (document.hidden || dayKey() === state?.day) return;
  cardOpen = null;
  refresh();
}
function waitForMidnight() {
  clearTimeout(midnight);
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5);
  midnight = setTimeout(() => { checkDay(); waitForMidnight(); }, next - now);
}
const onStorage = (e) => { if (e.key === PERSON_KEY || e.key === null) refresh(); };

export function subscribeEvent(fn) {
  if (!listeners.size) {
    waitForMidnight();
    document.addEventListener("visibilitychange", checkDay);
    window.addEventListener("storage", onStorage);
    window.addEventListener(SIGNED_OUT, refresh);
  }
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
    if (listeners.size) return;
    clearTimeout(midnight);
    document.removeEventListener("visibilitychange", checkDay);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(SIGNED_OUT, refresh);
  };
}
export const getEvent = () => (state ??= read());
export const getServerEvent = () => SERVER;

/** From calls the app makes anyway (login and /auth/me; the profile page adds userId): { id, dateOfBirth, gender }. */
export function setPerson(me) {
  if (!me || typeof window === "undefined") return;
  const dob = /^\d{4}-(\d\d)-(\d\d)$/.exec(me.dateOfBirth || "");
  const next = JSON.stringify({ b: dob ? `${+dob[1]}-${+dob[2]}` : null, g: me.gender || null,
    t: birthdayFor(me.gender, me.id, today().getFullYear()).key });
  try {
    if (localStorage.getItem(PERSON_KEY) === next) return;
    localStorage.setItem(PERSON_KEY, next);
  } catch { return; }
  if (state) refresh();
}

/** The pieces fly once per place ("login" / "app") until the next login or project choice. */
export function playShow(place) {
  const mark = `${getEvent().day}:${place}`;
  try {
    if (place) {
      const seen = sessionStorage.getItem(SHOW_KEY) || "";
      if (seen.includes(mark)) return;
      sessionStorage.setItem(SHOW_KEY, `${seen} ${mark}`);
    }
  } catch { return; }
  shows += 1;
  refresh();
}
export function setIntro(on) {
  if (intro === on) return;
  intro = on;
  if (state) refresh();
}
export function openCard() { cardOpen = true; refresh(); }
export function closeCard() {
  cardOpen = false;
  if (!getPreview()) setCookie(CARD_COOKIE, cardStamp(getEvent().day), { days: 2 });
  refresh();
}
export function toggleEvent() {
  if (getPreview()) previewOff = !previewOff;
  else setCookie(OFF_COOKIE, getEvent().event ? getEvent().day : "", { days: 1 });
  refresh();
}
/** The character of the day; it can also stay with the normal theme. */
export function toggleBuddy() {
  if (getPreview()) previewNoBuddy = !previewNoBuddy;
  else setCookie(BUDDY_COOKIE, getEvent().buddy ? "1" : "0", { days: 300 });
  refresh();
}
export const fillYear = (text) => text.replace("{year}", today().getFullYear());

// ─── colours on <html>, for the loading screen and components/season/events.css
export function eventVars(e) {
  return { "--ev-sky": `linear-gradient(${e.sky.join(",")})`, "--ev-ground": e.ground, "--ev-ink": e.ink, "--ev-accent": e.accent };
}

// Runs before the first paint: the loading screen starts in the day's colours, never a flash of the usual one.
const BOOT_LOOKS = Object.fromEntries([...EVENTS, ...BIRTHDAYS].map((e) => [e.id, Object.values(eventVars(e))]));
const BOOT_DAYS = Object.fromEntries(EVENTS.flatMap((e) => [e.on].flat().map((d) => [d, e.id])));
export const EVENT_BOOT = `(function(){try{
var q=new URLSearchParams(location.search),v=q.get("day"),S=sessionStorage,K="${PREVIEW_KEY}",D=${JSON.stringify(BOOT_DAYS)};
var ok=/^(localhost|127\\.0\\.0\\.1|\\[::1\\])$/.test(location.hostname)||/(?:^|; )role=super_admin(?:;|$)/.test(document.cookie);
if(!ok){S.removeItem(K);v=null}
if(v&&/^[a-z]/.test(v)&&v!=="off"&&v!=="birthday")for(var x in D)if(D[x]===v)v=x;
if(v==="off")S.removeItem(K);
else if(v==="birthday"||/^\\d{1,2}-\\d{1,2}$/.test(v||"")){var b=v==="birthday";
S.setItem(K,JSON.stringify({d:b?"${BIRTHDAY_PREVIEW_DAY}":v.split("-").map(Number).join("-"),b:b,g:q.get("gender")||undefined,t:q.get("theme")||undefined}));
["edox:splashShown","edox:santaShown","${SHOW_KEY}"].forEach(function(k){S.removeItem(k)})}
var p=JSON.parse(S.getItem(K)||"null"),n=new Date();if(p){var a=p.d.split("-");n.setMonth(a[0]-1,a[1])}
window.__edoxDay=n;
if(location.pathname.indexOf("/print")===0)return;
var d=(n.getMonth()+1)+"-"+n.getDate();if(d==="12-24"||d==="12-25")return;
if(!p&&document.cookie.indexOf("${OFF_COOKIE}="+d+";")>=0||!p&&document.cookie.slice(-${OFF_COOKIE.length + 1}-d.length)==="${OFF_COOKIE}="+d)return;
var m=p?{b:p.b?d:0,t:p.t}:JSON.parse(localStorage.getItem("${PERSON_KEY}")||"{}");
var id=m.b===d?"birthday-"+(m.t||"marigold"):D[d];if(!id)return;
var h=document.documentElement,c=${JSON.stringify(BOOT_LOOKS)}[id];if(!c)return;h.setAttribute("data-event",id);
${JSON.stringify(Object.keys(eventVars(EVENTS[0])))}.forEach(function(k,i){h.style.setProperty(k,c[i])});
}catch(e){}})()`;
