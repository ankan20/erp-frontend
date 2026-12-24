"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { closeCard, eventVars } from "@/lib/eventDay";
import { getLocalStorage } from "@/lib/localStorage";
import dynamic from "next/dynamic";
import { fxQuality } from "@/lib/fxQuality";
import { useArt } from "./useEvent";
import "./events.css";
import "./scenes/scenes.css";
import "./wishcard.css";

const Burst = dynamic(() => import("./fx/Burst"), { ssr: false }); // strong devices
const firstName = () => String(getLocalStorage("userName") || "").trim().split(/\s+/)[0] || "";
const CONFETTI = Array.from({ length: 24 }, (_, i) => {
  const a = (i / 24) * Math.PI * 2;
  const far = 150 + ((i * 37) % 110);
  return { x: Math.cos(a) * far, y: Math.sin(a) * far * 0.75 - 60, r: (i * 97) % 540 };
});

/**
 * The greeting card: a birthday, or the day of the person's own gender. It arrives in an envelope. Every birthday
 * theme has its own scene with one thing to do (cards/<key>.jsx). Opens by itself once a year; the navbar opens it
 * again. Escape, the cross or a click beside it closes it.
 */
export default function WishCard({ look }) {
  const isBirthday = !!look.birthday;
  const art = useArt(look);
  const [scene, setScene] = useState(null);
  const [on, setOn] = useState(false);
  const [name] = useState(firstName);
  const [rich] = useState(() => fxQuality() === "rich");
  const closeRef = useRef(null);

  useEffect(() => {
    if (!isBirthday) return;
    let alive = true;
    import(`./cards/${look.key}.jsx`).then((m) => { if (alive) setScene(m.default); }).catch(() => {});
    return () => { alive = false; };
  }, [isBirthday, look.key]);

  useEffect(() => {
    const before = document.activeElement;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); closeCard(); } };
    window.addEventListener("keydown", onKey, true);
    return () => { window.removeEventListener("keydown", onKey, true); before?.focus?.({ preventScroll: true }); };
  }, []);

  const title = isBirthday ? look.wish : look.card.title;
  const text = isBirthday ? look.text : look.card.text;
  return (
    <div data-keep-colors="art" className="wc-back print:hidden" style={eventVars(look)} onMouseDown={(e) => { if (e.target === e.currentTarget) closeCard(); }}>
      {/* the envelope it comes in */}
      <div aria-hidden className="wc-env">
        <div className="wc-env-back" /><div className="wc-env-letter" /><div className="wc-env-front" /><div className="wc-env-flap" />
        <svg className="wc-seal" viewBox="0 0 120 104"><path d="M39 6H81Q88 6 91.6 12L112 46Q116 52 112 58L91.6 92Q88 98 81 98H39Q32 98 28.4 92L8 58Q4 52 8 46L28.4 12Q32 6 39 6z" fill="var(--ev-accent)" stroke="#fff" strokeWidth="5" /><path d="M44 28h38M41 52h30M36 76h40M46 28L36 76" stroke="#fff" strokeWidth="12" strokeLinecap="round" /></svg>
      </div>
      <div role="dialog" aria-modal="true" aria-label={`${title}${name ? `, ${name}` : ""}`} className={`wc-card ${on ? "cs-on" : ""} ${rich ? "wc-rich" : ""}`}>
        <div className="wc-picture">
          {scene && <div className="wc-scene" aria-hidden><scene.Scene on={on} look={look} /></div>}
          {!isBirthday && art && (
            <>
              {[8, 26, 50, 74, 92].map((x, i) => <span key={x} className="wc-bit" style={{ left: `${x}%`, top: `${[16, 70, 6, 78, 14][i]}%`, animationDelay: `${1.9 + i * 0.12}s` }}><svg viewBox="0 0 32 32" overflow="visible">{art.sprites[i % art.sprites.length]}</svg></span>)}
              <svg className="wc-load sc-free" viewBox="0 0 120 120" overflow="visible" aria-hidden><art.Load /></svg>
            </>
          )}
          {on && rich && <Burst play={look.key} colors={look.colors} />}
          {on && !rich && <div aria-hidden className="wc-burst">{CONFETTI.map((c, i) => <i key={i} style={{ "--cx": `${c.x.toFixed(0)}px`, "--cy": `${c.y.toFixed(0)}px`, "--cr": `${c.r}deg`, background: look.colors[i % look.colors.length] }} />)}</div>}
        </div>
        <div className="wc-words">
          <h2>{title}{name && <span className="wc-name" style={{ "--len": name.length }}>{name}</span>}</h2>
          <p aria-live="polite">{on && scene ? scene.done : text}</p>
          <div className="wc-actions">
            {scene && !on && <button type="button" className="wc-main" onClick={() => setOn(true)}>{scene.action}</button>}
            <button type="button" className={scene && !on ? "wc-quiet" : "wc-main"} onClick={closeCard}>{isBirthday ? "Close card" : "Thank you"}</button>
          </div>
        </div>
        <button ref={closeRef} type="button" aria-label="Close card" className="wc-x" onClick={closeCard}><X size={18} /></button>
      </div>
    </div>
  );
}
