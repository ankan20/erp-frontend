// true while something typed on the open page is not saved yet. Set by DataSyncBoundary (typing, a new page),
// cleared by lib/dataSync after a save.
export const unsaved = { current: false };
