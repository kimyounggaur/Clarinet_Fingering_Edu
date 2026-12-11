// Data embedded in the page at build time (build.mjs): the app's notes and the finger assignment per fingering.
// notes come from the app's canonical DATA (checked by tests/view3d.mjs)
export const NOTES = JSON.parse(document.getElementById("notesData").textContent);
// finger assignment per fingering (clip name → { uses, linked }), derived from the app's finger model at build time
export const FINGER_INFO = JSON.parse(document.getElementById("fingerData").textContent);
export const NO_FINGERS = { uses: [], linked: [] };
