// The GLB model (clarinet, hand skeleton and hands): one animation clip per fingering, coloured keys, optional sleeves.
// The common hand (공용 손 v1) takes the place of the hands in the GLB; without it those stay.
import { AnimationMixer, LoopOnce } from "three";
import { applyFit, createHands } from "./hands.js";
import { requestRender, scene } from "./scene.js";
import { currentInfo, currentPattern, state } from "./state.js";
import drivers from "./master_hand_drivers.json";
import fit from "./hand_fit.json";

const FADE = { normal: 0.18, slow: 0.45, instant: 0 };
let toPlay = 0;                                           // seconds of clip animation still to be played, however long the frames take
let root = null, hands = null, mixer = null, clips = null, current = null, keyNodes = [], sleeves = [], metal = null, red = null, pink = null;
/** Puts the loaded GLB into the scene and prepares clips, key materials and sleeves. */
export function attachModel(gltf) {
  root = gltf.scene;
  root.traverse((o) => {
    if (o.isMesh) {
      if (o.material?.name === "M_Key_Metal") metal = o.material;
      if (o.isSkinnedMesh) o.frustumCulled = false;     // bind-pose bounds do not follow the animated hands
    }
  });
  if (!metal || !gltf.animations.length) throw new Error("클라리넷 모델이 아니에요. clarinet_hands_fingering_web.glb를 골라 주세요");
  scene.add(root);
  clips = new Map(gltf.animations.map((c) => [c.name, c]));
  mixer = new AnimationMixer(root);
  red = metal.clone(); red.name = "M_Key_Pressed"; red.color.set(0xc8102e); red.metalness = 0.35; red.roughness = 0.3; red.emissive.set(0x3a0008);
  pink = metal.clone(); pink.name = "M_Key_Linked"; pink.color.set(0xf07a82); pink.metalness = 0.3; pink.roughness = 0.32;
  keyNodes = Array.from({ length: 25 }, (_, k) => root.getObjectByName(`key_${String(k).padStart(2, "0")}`));
  sleeves = ["Sleeve_L", "Sleeve_R"].map((n) => root.getObjectByName(n)).filter(Boolean);
  applySleeves();
}
/** Replaces the GLB's own hands by the common hand, fingertips fitted to the keys. Throws, changing nothing, when that hand does not fit the skeleton. */
export function attachHands(gltf) {
  const made = createHands(root, gltf.scene, drivers);
  applyFit(clips.values(), fit);
  hands = made;
  scene.add(...hands.roots);
  for (const name of ["Hand_L", "Hand_R", "Sleeve_L", "Sleeve_R"]) { const old = root.getObjectByName(name); if (old) old.visible = false; }
  sleeves = hands.sleeves;
  applySleeves();
  const shown = current?.getClip().name;                  // actions made before the fit still play the old key values
  mixer.stopAllAction();
  mixer.uncacheRoot(root);
  current = null;
  if (shown) showFingering(shown, true);
}
export function applySleeves() { for (const s of sleeves) s.visible = state.sleeves; requestRender(); }
function highlight(pattern) {
  const p = new Set(state.highlight ? pattern : []);
  const linked = new Set(currentInfo().linked);
  keyNodes.forEach((node, k) => {
    node?.traverse((o) => {
      if (!o.isMesh || ![metal, red, pink].includes(o.material)) return;
      o.material = p.has(k) ? (linked.has(k) ? pink : red) : metal;
    });
  });
}
/** Draws the keys of the current fingering in colour (pressed = red, linked = pink). */
export function refreshHighlight() {
  highlight(currentPattern());
  requestRender();
}
/** Switches to the clip of the current fingering. Returns the fade time in seconds, or null if the model is not ready / the clip is missing. */
export function showFingering(name, instant) {
  if (!mixer) return null;
  const clip = clips.get(name);
  if (!clip) { console.warn("missing clip", name); return null; }
  const next = mixer.clipAction(clip);
  const dur = instant ? 0 : FADE[state.speed];
  if (next !== current) {
    next.reset();
    next.setLoop(LoopOnce, 1);
    next.clampWhenFinished = true;
    next.setEffectiveWeight(1);
    if (current && dur > 0) {
      next.play();
      current.crossFadeTo(next, dur, false);
    } else {
      mixer.stopAllAction();
      next.play();
    }
    current = next;
  }
  highlight(currentPattern());
  toPlay = dur + 0.05;
  requestRender();
  return dur;
}
/** Advances the clip animation while a fade is running; returns true if something changed. */
export function updateModel(dt) {
  if (!mixer || toPlay <= 0) return false;
  toPlay -= dt;
  mixer.update(dt);
  hands?.follow();
  return true;
}
export const isReady = () => Boolean(mixer);
export const hasCommonHand = () => Boolean(hands);
export const clipCount = () => (clips ? clips.size : 0);
