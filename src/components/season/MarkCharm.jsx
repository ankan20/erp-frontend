"use client";

import { useArt } from "./useEvent";
import "./events.css";

/** On event days: one of the day's pieces hops beside the page loader. */
export default function MarkCharm({ event }) {
  const art = useArt(event);
  return art && <span aria-hidden data-keep-colors="art" className="ev-charm"><svg viewBox="0 0 32 32">{art.sprites[0]}</svg></span>;
}
