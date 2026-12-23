// 클라리넷 운지 3D 보기 — page logic (bundled into ../../clarinet_3d_view.html by build.mjs)
//
// Modules (each file starts with one line saying what it is for):
//   data     notes + finger table embedded in the page      state   settings, page state, "current note"
//   dom      element references, announcements, messages     hash    URL hash <-> state
//   panel    note picker + info panel                        scene   three.js scene, camera, render loop
//   model    GLB clips, key colours, sleeves                 actions  buttons, keyboard, applyNote
//   hands    the common hand on the app's skeleton           master-hand-three  the common hand's own helper (shared by several apps)
//   loader   GLB loading and the manual file picker          fingering  names and labels
// hand_fit.json (the fingertip fit) is made by ../fit, master_hand_drivers.json belongs to the common hand
import { applyNote, bindControls, selectNote, syncToggles } from "./actions.js";
import { NOTES } from "./data.js";
import { readHash } from "./hash.js";
import { loadModel } from "./loader.js";
import { clipCount, hasCommonHand, isReady, updateModel } from "./model.js";
import { buildPicker } from "./panel.js";
import { setView, startRenderLoop } from "./scene.js";
import { state } from "./state.js";

bindControls();
buildPicker(selectNote);
syncToggles();
readHash();
applyNote(true);
loadModel();
startRenderLoop(updateModel);
window.__view3d = {
  state, NOTES, selectNote, setView,
  get ready() { return isReady(); }, get clipCount() { return clipCount(); }, get commonHand() { return hasCommonHand(); },
};
