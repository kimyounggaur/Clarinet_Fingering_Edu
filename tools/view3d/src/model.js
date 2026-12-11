// The GLB model (hands + clarinet): one animation clip per fingering, coloured keys, optional sleeves.
import { AnimationMixer, LoopOnce } from "three";
import { requestRender, scene } from "./scene.js";
import { currentInfo, currentPattern, state } from "./state.js";

const FADE = { normal: 0.18, slow: 0.45, instant: 0 };
let animateUntil = 0;
let mixer = null, clips = null, current = null, keyNodes = [], sleeves = [], metal = null, red = null, pink = null;
/** Puts the loaded GLB into the scene and prepares clips, key materials and sleeves. */
export function attachModel(gltf) {
  const root = gltf.scene;
  root.traverse((o) => {
    if (o.isMesh) {
      if (o.material?.name === "M_Key_Metal") metal = o.material;
      if (o.isSkinnedMesh) o.frustumCulled = false;     // bind-pose bounds do not follow the animated hands
    }
  });
  scene.add(root);
  clips = new Map(gltf.animations.map((c) => [c.name, c]));
  mixer = new AnimationMixer(root);
  red = metal.clone(); red.name = "M_Key_Pressed"; red.color.set(0xc8102e); red.metalness = 0.35; red.roughness = 0.3; red.emissive.set(0x3a0008);
  pink = metal.clone(); pink.name = "M_Key_Linked"; pink.color.set(0xf07a82); pink.metalness = 0.3; pink.roughness = 0.32;
  keyNodes = Array.from({ length: 25 }, (_, k) => root.getObjectByName(`key_${String(k).padStart(2, "0")}`));
  sleeves = ["Sleeve_L", "Sleeve_R"].map((n) => root.getObjectByName(n)).filter(Boolean);
  applySleeves();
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
  animateUntil = performance.now() + dur * 1000 + 150;
  requestRender();
  return dur;
}
/** Advances the clip animation while a fade is running; returns true if something changed. */
export function updateModel(dt, now) {
  if (mixer && now < animateUntil) { mixer.update(dt); return true; }
  return false;
}
export const isReady = () => Boolean(mixer);
export const clipCount = () => (clips ? clips.size : 0);
