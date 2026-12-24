"use client";

import { useEffect, useRef, useState } from "react";
import { EdoxIntro } from "@/components/common/EdoxLoader";
import { startSanta } from "./santaScene";

const FADE_MS = 600;

/**
 * Full-screen Christmas scene with the Edox logo: Santa crosses in front of the moon.
 * With `gifts` he drops presents that land in the snow. The page loads underneath meanwhile. Any click or key goes straight to it.
 */
export default function SantaFlight({ wish, gifts, onEnd }) {
  const back = useRef(null);
  const front = useRef(null);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => startSanta(back.current, front.current, { gifts, onDone: () => setLeaving(true) }), [gifts]);
  useEffect(() => {
    const skip = () => setLeaving(true);
    window.addEventListener("keydown", skip);
    return () => window.removeEventListener("keydown", skip);
  }, []);
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(onEnd, FADE_MS);
    return () => clearTimeout(t);
  }, [leaving, onEnd]);

  return (
    <div
      data-keep-colors="art"
      role="status"
      aria-label={`${wish} from Edox`}
      onClick={() => setLeaving(true)}
      className={`santa-night fixed inset-0 z-[10001] cursor-pointer overflow-hidden bg-[#0a1c3b] print:hidden ${leaving ? "pointer-events-none opacity-0" : ""}`}
      style={{ transition: `opacity ${FADE_MS}ms ease-in` }}
    >
      <canvas ref={back} className="absolute inset-0 h-full w-full" />
      <div className="santa-logo absolute inset-x-0 bottom-[5%] flex flex-col items-center">
        <EdoxIntro />
        <p className="santa-wish">{wish}</p>
      </div>
      <canvas ref={front} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
