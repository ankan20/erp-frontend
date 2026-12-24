"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { fxQuality } from "@/lib/fxQuality";
import { useArt } from "./useEvent";
import { SCENES } from "./scenes";
import "./events.css";
import "./scenes/scenes.css";

const Fx = dynamic(() => import("./fx/Fx"), { ssr: false });

/** The load of the day on the crane's hook. */
export function Hoist({ art, className = "" }) {
  const { Load } = art;
  return (
    <div aria-hidden data-keep-colors="art" className={`ev-hoist ${className}`}>
      <div className="ev-lift">
        <div className="ev-swing">
          <i className="ev-cable" />
          <svg viewBox="0 0 120 120" overflow="visible" className="ev-load">
            <path d="M60-15v6M60-9q7 1 6 7-2 5-7 4-4-1-4-5" fill="none" stroke="var(--ev-ink)" strokeWidth="3" strokeLinecap="round" />
            <Load />
          </svg>
        </div>
      </div>
    </div>
  );
}

/**
 * Behind the logo on the loading screen: the scene of the day (scenes/), with the day's own drawing in it.
 * Strong devices also get real light, smoke and sparks (fx/).
 */
export default function EventScene({ event }) {
  const art = useArt(event);
  const [rich] = useState(() => fxQuality() === "rich");
  const Scene = SCENES[event.scene] || SCENES.crane;
  const scene = <Scene event={event} art={art} />;
  return <div aria-hidden data-keep-colors="art" className={`ev-scene ${rich ? "fx-rich" : "fx-lite"}`}>{rich ? <Fx event={event}>{scene}</Fx> : scene}</div>;
}
