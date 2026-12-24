// The opening animation: the Edox logo, or Santa's night on 24 and 25 December.
// It plays once, then these marks keep it quiet until the next login or project choice.
export const SPLASH_KEY = "edox:splashShown";
export const SANTA_KEY = "edox:santaShown"; // the day it was shown
export const SHOW_KEY = "edox:eventShown"; // event days (lib/eventDay)

/** Play it again on the next page that opens. */
export function replayIntro() {
  try {
    sessionStorage.removeItem(SPLASH_KEY);
    sessionStorage.removeItem(SANTA_KEY);
    sessionStorage.removeItem(SHOW_KEY);
  } catch { /* no session storage: nothing to replay */ }
}
