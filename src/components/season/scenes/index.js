import dynamic from "next/dynamic";

// Only the scene of the day is downloaded.
const load = (get) => dynamic(get, { ssr: false });
export const SCENES = {
  crane: load(() => import("./crane")),
  meadow: load(() => import("./meadow")),
  river: load(() => import("./river")),
  stage: load(() => import("./stage")),
  monument: load(() => import("./monument")),
  space: load(() => import("./space")),
  stadium: load(() => import("./stadium")),
  board: load(() => import("./board")),
  city: load(() => import("./city")),
  sky: load(() => import("./sky")),
  haunt: load(() => import("./haunt")),
};
