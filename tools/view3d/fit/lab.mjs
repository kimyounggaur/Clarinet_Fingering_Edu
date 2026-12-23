// Opens the page's GLB files in Node the way the page does (same loader, same ../src/hands.js) and poses the skin as plain numbers.
// Lengths are millimetres in the clarinet's coordinates: +Y towards the mouthpiece, +Z the front with the tone holes, +X the player's left.
import fs from "node:fs";
import { Matrix4, Scene } from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { applyFit, createHands } from "../src/hands.js";

globalThis.self ??= globalThis;                           // GLTFLoader asks for the browser's global object

const ROOT = new URL("../../../", import.meta.url);
const read = (path) => fs.readFileSync(new URL(path, ROOT));
const readJson = (path) => JSON.parse(read(path).toString("utf8"));

export const FILES = {
  clarinet: "assets/clarinet_hands_fingering_web.glb",
  hand: "assets/master_hand_v1_web.glb",
  light: "assets/master_hand_v1_light.glb",               // the phones' hand: same skeleton, fewer triangles
};
export const FINGERS = ["thumb", "index", "middle", "ring", "pinky"];
export const CLIPS = readJson("tools/hands3d/data/fingering_clips.json").clips;
export const KEYS = readJson("tools/hands3d/data/key_layout_3d.json").keys;
const DRIVERS = readJson("tools/view3d/src/master_hand_drivers.json");

/** What the five fingers of a hand do in a fingering: the key they press ("4", "1+3"), "rest" (on the thumb rest) or "hover". */
export const fingerStates = (clip, side) => FINGERS.map((f) => CLIPS[clip].finger_state[`${side}_${f}`]);
/** The surfaces a state touches: key ids, or "rest". */
export const touched = (state) => (state === "hover" ? [] : state.split("+"));
/** The same as names of instrument parts. */
export const touchedParts = (state) => touched(state).map((k) => (k === "rest" ? "Thumb_Rest" : `key_${k.padStart(2, "0")}`));

function openGlb(path) {
  const bytes = read(path), loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  loader.register((parser) => {                           // Node has no images, and shapes are all we need
    parser.loadTexture = async () => null;
    parser.assignTexture = async () => null;
    return { name: "fit_no_textures" };
  });
  return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "");
}

const fingerOf = (bone) => (bone === "wrist" || bone === "forearm" || bone.endsWith("finger-metacarpal") ? -1 : FINGERS.findIndex((f) => bone.startsWith(f)));
function phalanxOf(bone) {                                // 1 = next to the palm ... 3 = fingertip, 0 = palm and arm
  if (fingerOf(bone) < 0) return 0;
  if (bone.includes("distal") || bone.endsWith("tip")) return 3;
  if (bone.includes("intermediate")) return 2;
  return bone.startsWith("thumb") && bone.includes("proximal") ? 2 : 1;
}

/** The skin of one hand. pose() gives every vertex where the graphics card would put it: correction shapes first, then the bones. */
export class Skin {
  constructor(mesh, mirrored) {
    const g = mesh.geometry, { position, skinIndex, skinWeight } = g.attributes;
    this.mesh = mesh;
    this.count = position.count;
    this.points = new Float32Array(this.count * 3);
    this.base = Float32Array.from({ length: this.count * 3 }, (_, i) => position.getComponent(Math.floor(i / 3), i % 3));
    this.bone = Uint8Array.from({ length: this.count * 4 }, (_, i) => skinIndex.getComponent(i >> 2, i & 3));
    this.weight = Float32Array.from({ length: this.count * 4 }, (_, i) => skinWeight.getComponent(i >> 2, i & 3));
    for (let i = 0; i < this.weight.length; i += 4) {
      const sum = this.weight[i] + this.weight[i + 1] + this.weight[i + 2] + this.weight[i + 3];
      for (let k = 0; k < 4; k++) this.weight[i + k] /= sum;
    }
    this.triangles = Uint32Array.from(g.index.array);
    if (mirrored) for (let t = 0; t < this.triangles.length; t += 3) [this.triangles[t + 1], this.triangles[t + 2]] = [this.triangles[t + 2], this.triangles[t + 1]];
    this.shapes = g.morphAttributes.position.map((shape) => { // only the vertices a shape moves
      const at = [], by = [];
      for (let i = 0; i < shape.count; i++) {
        const d = [shape.getX(i), shape.getY(i), shape.getZ(i)];
        if (d.some(Boolean)) { at.push(i * 3); by.push(...d); }
      }
      return { at: Uint32Array.from(at), by: Float32Array.from(by) };
    });
    this.sortByFinger();
  }

  /** finger (-1 = palm and arm), phalanx and the finger's share of the weights for every vertex, and the triangles of each finger. */
  sortByFinger() {
    const names = this.mesh.skeleton.bones.map((b) => b.name), finger = names.map(fingerOf), phalanx = names.map(phalanxOf);
    this.finger = new Int8Array(this.count);
    this.share = new Float32Array(this.count);
    this.phalanx = new Uint8Array(this.count);
    for (let i = 0; i < this.count; i++) {
      const byFinger = [0, 0, 0, 0, 0, 0], byPhalanx = [0, 0, 0, 0];
      for (let k = 0; k < 4; k++) {
        const w = this.weight[i * 4 + k], b = this.bone[i * 4 + k];
        byFinger[finger[b] + 1] += w;
        byPhalanx[phalanx[b]] += w;
      }
      const best = byFinger.indexOf(Math.max(...byFinger));
      this.finger[i] = best - 1;
      this.share[i] = byFinger[best];
      this.phalanx[i] = byPhalanx.indexOf(Math.max(...byPhalanx));
    }
    this.fingerTriangles = FINGERS.map((_, f) => {
      const own = [], t = this.triangles;
      for (let i = 0; i < t.length; i += 3) if ([0, 1, 2].every((k) => this.finger[t[i + k]] === f)) own.push(t[i], t[i + 1], t[i + 2]);
      return Uint32Array.from(own);
    });
  }

  pose() {
    const { mesh, base, bone, weight, points } = this, { skeleton, bindMatrix, morphTargetInfluences } = mesh;
    const shaped = this.shaped ||= new Float32Array(base.length);
    shaped.set(base);
    this.shapes.forEach(({ at, by }, s) => {
      const w = morphTargetInfluences[s];
      if (Math.abs(w) < 1e-7) return;
      for (let i = 0; i < at.length; i++) for (let k = 0; k < 3; k++) shaped[at[i] + k] += w * by[i * 3 + k];
    });
    const M = this.matrices ||= new Float32Array(skeleton.bones.length * 12), m = new Matrix4();
    skeleton.bones.forEach((b, i) => {
      const e = m.multiplyMatrices(b.matrixWorld, skeleton.boneInverses[i]).multiply(bindMatrix).elements;
      for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) M[i * 12 + c * 3 + r] = e[c * 4 + r] * 1000;
    });
    for (let i = 0; i < this.count; i++) {
      const x = shaped[i * 3], y = shaped[i * 3 + 1], z = shaped[i * 3 + 2];
      let px = 0, py = 0, pz = 0;
      for (let k = 0; k < 4; k++) {
        const w = weight[i * 4 + k], b = bone[i * 4 + k] * 12;
        if (!w) continue;
        px += w * (M[b] * x + M[b + 3] * y + M[b + 6] * z + M[b + 9]);
        py += w * (M[b + 1] * x + M[b + 4] * y + M[b + 7] * z + M[b + 10]);
        pz += w * (M[b + 2] * x + M[b + 5] * y + M[b + 8] * z + M[b + 11]);
      }
      points[i * 3] = px; points[i * 3 + 1] = py; points[i * 3 + 2] = pz;
    }
    return points;
  }
}

/** The page's scene without a screen. show(clip) poses both hands as the page does when the clip has finished fading in. */
export async function openLab({ hand = FILES.hand, fit = null } = {}) {
  const [app, common] = await Promise.all([openGlb(FILES.clarinet), openGlb(hand)]);
  const scene = new Scene().add(app.scene), clips = new Map(app.animations.map((c) => [c.name, c]));
  const setApp = (name) => {
    for (const t of clips.get(name).tracks) {
      const dot = t.name.lastIndexOf(".");
      app.scene.getObjectByName(t.name.slice(0, dot))[t.name.slice(dot + 1)].fromArray(t.values);
    }
    app.scene.updateMatrixWorld(true);
  };
  setApp("rest");
  const hands = createHands(app.scene, common.scene, DRIVERS);
  scene.add(...hands.roots);
  if (fit) applyFit(clips.values(), fit);
  const sides = Object.fromEntries(Object.entries(hands.sides).map(([side, { rig, bones }]) => [side, { rig, bones, skin: new Skin(rig.mesh, side === "L") }]));
  const follow = () => { hands.follow(); scene.updateMatrixWorld(true); };
  return { app: app.scene, clips, sides, setApp, show: (name) => { setApp(name); follow(); } };
}
