"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { getEvent, getServerEvent, subscribeEvent } from "@/lib/eventDay";

export const useEvent = () => useSyncExternalStore(subscribeEvent, getEvent, getServerEvent);

// Each day's drawings are their own small file, fetched only on that day.
const loaded = {};
const fetchArt = (id) => (loaded[id] ??= import(`./art/${id}.jsx`).then((m) => (loaded[id] = m.default)).catch(() => { delete loaded[id]; return null; }));

/** { Load, sprites } of an event, or null until it is there. */
export function useArt(event) {
  const id = event?.id;
  const [art, setArt] = useState(null); // { id, art }
  useEffect(() => {
    if (!id) return;
    let alive = true;
    Promise.resolve(fetchArt(id)).then((a) => { if (alive && a) setArt({ id, art: a }); });
    return () => { alive = false; };
  }, [id]);
  return art && art.id === id ? art.art : null;
}
