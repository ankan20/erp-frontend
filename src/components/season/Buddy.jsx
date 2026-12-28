"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ACTION_EVENT } from "@/lib/dataSync";
import { useFxLite } from "@/lib/fxQuality";
import { isControl, startPlay } from "./buddyPlay";
import { keepClear } from "./buddySpot";
import "./buddy.css";

const Burst = dynamic(() => import("./fx/Burst"), { ssr: false }); // strong devices
const FILES = {
  witch: () => import("./buddies/witch"), robot: () => import("./buddies/robot"), builder: () => import("./buddies/builder"), owl: () => import("./buddies/owl"),
  astronaut: () => import("./buddies/astronaut"), tiger: () => import("./buddies/tiger"), sprout: () => import("./buddies/sprout"), bear: () => import("./buddies/bear"),
  her: () => import("./buddies/hero").then((m) => ({ default: m.her })), him: () => import("./buddies/hero").then((m) => ({ default: m.him })),
};
// what was done, from the call the app made (lib/dataSync); first match wins
const KINDS = [[/approve/i, "approve", "happy"], [/reject|reback|cancel/i, "reject", "sad"], [/delete|remove/i, "delete", "wow"]];
const SHOW_MS = 3200;
const STAR = <path d="M16 4l3.6 8 8.6.9-6.4 5.8 1.8 8.5L16 22.8l-7.6 4.4 1.8-8.5-6.4-5.8 8.6-.9z" fill="#ffd23f" stroke="#b97f00" strokeWidth="1" />;

/**
 * The character of the day. It peeks over the bottom edge, watches the cursor, ducks when the cursor needs what is behind it,
 * looks away from passwords, and comes up to answer when something is saved, approved, rejected or deleted.
 * It can be poked, thrown and squashed (buddyPlay.js), but never takes a click from the page. On phones it only comes
 * up for those moments.
 */
export default function Buddy({ event, sprites, greet }) {
  const box = useRef(null);
  const body = useRef(null);
  const [who, setWho] = useState(null);
  const rich = !useFxLite();
  const [act, setAct] = useState(null); // { id, mood, text, burst }

  useEffect(() => {
    let alive = true;
    FILES[event.buddy]?.().then((m) => { if (alive) setWho(m.default); }).catch(() => {});
    return () => { alive = false; };
  }, [event.buddy]);

  useEffect(() => {
    if (!who) return;
    const el = box.current;
    let away = 0, blink = 0, last = 0, n = 0;
    const eyes = {};
    const pause = rich ? 70 : 150; // how often it follows the cursor
    const play = (mood, text, burst) => {
      clearTimeout(away);
      setAct({ id: ++n, mood, text, burst });
      away = setTimeout(() => setAct(null), SHOW_MS);
    };
    const look = (x, y) => {
      const r = el.getBoundingClientRect();
      const dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height * 0.4), d = Math.hypot(dx, dy) || 1;
      const ex = `${((dx / d) * 3).toFixed(1)}px`, ey = `${((dy / d) * 2.6).toFixed(1)}px`;
      if (ex !== eyes.ex) el.style.setProperty("--ex", (eyes.ex = ex));
      if (ey !== eyes.ey) el.style.setProperty("--ey", (eyes.ey = ey));
      return d;
    };
    const onMove = (e) => {
      if (e.timeStamp - last < pause) return;
      last = e.timeStamp;
      const near = look(e.clientX, e.clientY) < 95;
      el.toggleAttribute("data-duck", near && !game.playing() && isControl(e.target));
    };
    const onFocus = (e) => {
      const t = e.target;
      el.toggleAttribute("data-shy", t.type === "password");
      if (t.matches?.("input,textarea,select")) { const r = t.getBoundingClientRect(); look(r.left + r.width / 2, r.top); }
    };
    const onAction = ({ detail: { method, url, ok } }) => {
      if (!ok) return play("sad", who.say.fail);
      const [, kind, mood] = KINDS.find(([re]) => re.test(url)) || (method === "DELETE" ? KINDS[2] : [0, "save", "happy"]);
      play(mood, who.say[kind], kind === "approve" ? "sprites" : kind === "delete" ? "smoke" : null);
    };
    const game = startPlay({ box: el, body: body.current, who, react: play });
    const stopClear = keepClear(el, game.playing, !rich);
    const nextBlink = () => {
      blink = setTimeout(() => {
        if (!document.hidden) { el.setAttribute("data-blink", ""); setTimeout(() => el.removeAttribute("data-blink"), 130); }
        nextBlink();
      }, 3000 + Math.random() * 4500);
    };
    nextBlink();
    const hello = greet ? setTimeout(() => play("happy", who.hello), 900) : 0;
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("focusin", onFocus);
    window.addEventListener(ACTION_EVENT, onAction);
    return () => {
      game.stop();
      stopClear();
      [away, blink, hello].forEach(clearTimeout);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("focusin", onFocus);
      window.removeEventListener(ACTION_EVENT, onAction);
    };
  }, [who, greet, rich]);

  if (!who) return null;
  const pieces = rich ? 10 : 5;
  return (
    <div ref={box} aria-hidden data-decor data-keep-colors="art" className={`bd ${rich ? "bd-rich" : ""} ${act ? `bd-up bd-${act.mood}` : ""} print:hidden`}>
      {act && <p key={act.id} className="bd-say" style={{ borderColor: event.colors[0] }}>{act.text}</p>}
      {act?.burst && rich && <Burst key={`f${act.id}`} play={act.burst} colors={event.colors} className="bd-fx" />}
      {act?.burst && (
        <div key={`b${act.id}`} className="bd-burst">
          {Array.from({ length: pieces }, (_, i) => {
            const a = Math.PI * (1.05 + (i / (pieces - 1)) * 0.9);
            const far = act.burst === "smoke" ? 0.55 : 1;
            return (
              <svg key={i} viewBox="0 0 32 32" overflow="visible" className={act.burst === "smoke" ? "bd-puff" : undefined}
                style={{ "--x": `${Math.round(Math.cos(a) * (90 + (i % 3) * 26) * far)}px`, "--y": `${Math.round(Math.sin(a) * (110 + (i % 2) * 40) * far)}px` }}>
                {act.burst === "smoke" ? <circle cx="16" cy="16" r="15" fill="#d9d4e2" /> : act.burst === "stars" || !sprites ? STAR : sprites[i % sprites.length]}
              </svg>
            );
          })}
        </div>
      )}
      <div ref={body} className="bd-body"><svg viewBox="0 0 120 134" overflow="visible"><who.Draw /></svg></div>
    </div>
  );
}
