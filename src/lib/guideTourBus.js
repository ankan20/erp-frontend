// Lets the F1 guide panel start the tour of whatever page is open.
// A page tour (SmartGuide, MIS GuideTour) registers a start function while it
// is mounted; the guide panel shows "Start tour" only when one is registered.

import { useSyncExternalStore } from "react";

let starter = null;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

/** Register the page's tour. Returns the unregister function (use in an effect cleanup). */
export function registerTour(start) {
  starter = start;
  emit();
  return () => {
    if (starter === start) {
      starter = null;
      emit();
    }
  };
}

export function startTour() {
  starter?.();
}

const subscribe = (cb) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export function useTourAvailable() {
  return useSyncExternalStore(subscribe, () => !!starter, () => false);
}
