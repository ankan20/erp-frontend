import { useEffect } from "react";

const REST_MS = 700; // after the last scroll, tap or key
const EVENTS = ["pointerdown", "wheel", "touchmove", "scroll", "keydown"];

/**
 * Weak devices: moving decorations hold still while the user does something, and go on a moment later.
 * Even eight flakes make the browser put the whole window together again for every frame; on a weak phone that halved
 * the speed of everything else (33 ms a frame instead of 17).
 * ref: the layer of decorations. on: false = never holds (strong devices).
 */
export function useStepAside(ref, on) {
  useEffect(() => {
    if (!on) return;
    let timer = 0, until = 0;
    const set = (held) => ref.current?.toggleAttribute("data-held", held);
    const look = () => {
      const left = until - performance.now();
      timer = left > 0 ? setTimeout(look, left) : 0;
      if (!timer) set(false);
    };
    const hold = () => {
      until = performance.now() + REST_MS;
      if (timer) return;
      set(true);
      timer = setTimeout(look, REST_MS);
    };
    EVENTS.forEach((e) => window.addEventListener(e, hold, { capture: true, passive: true }));
    return () => {
      clearTimeout(timer);
      EVENTS.forEach((e) => window.removeEventListener(e, hold, { capture: true }));
    };
  }, [ref, on]);
}
