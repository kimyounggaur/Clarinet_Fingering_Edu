// The three.js scene: renderer, lights, camera, orbit controls, camera presets, resizing and the render loop.
import {
  WebGLRenderer, Scene, PerspectiveCamera, PMREMGenerator, DirectionalLight,
  Vector3, AgXToneMapping, SRGBColorSpace, Clock, MathUtils,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { el, fatal } from "./dom.js";
import { state } from "./state.js";

let renderer;
try {
  renderer = new WebGLRenderer({ canvas: el.canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
} catch (err) {
  fatal("이 브라우저나 기기에서는 3D(WebGL)를 사용할 수 없어요. 2D 트레이너를 이용해 주세요.");
  throw err;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.toneMapping = AgXToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.outputColorSpace = SRGBColorSpace;
export const scene = new Scene();
const pmrem = new PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.85;
const keyLight = new DirectionalLight(0xffffff, 1.7);
keyLight.position.set(-0.9, 0.55, 1.25);
scene.add(keyLight);
const rim = new DirectionalLight(0xdfe8ff, 0.7);
rim.position.set(0.6, 0.4, -1.0);
scene.add(rim);
const camera = new PerspectiveCamera(20, 1, 0.01, 30);
const controls = new OrbitControls(camera, el.canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.12;
controls.minDistance = 0.18;
controls.maxDistance = 3.5;
controls.target.set(0, -0.196, 0);

// camera presets (glTF coordinates: +Y up toward the mouthpiece, +Z = front of the instrument, +X = player's left)
const VIEWS = {
  front: { dir: new Vector3(-0.193, 0.043, 0.98), target: new Vector3(0, -0.196, 0), h: 0.56, w: 0.34 },
  left: { dir: new Vector3(-0.235, 0.165, 0.958), target: new Vector3(0, -0.125, 0), h: 0.22, w: 0.2 },
  right: { dir: new Vector3(-0.3, 0.135, 0.944), target: new Vector3(0, -0.29, 0), h: 0.22, w: 0.2 },
  back: { dir: new Vector3(0.25, 0.1, -0.963), target: new Vector3(0, -0.2, 0), h: 0.5, w: 0.34 }, // 더 옆에서 보면 엄지가 열린 엄지 구멍을 가린다
};
let tween = null;
let userMoved = false;
function viewPose(name) {
  const v = VIEWS[name];
  const vfov = MathUtils.degToRad(camera.fov);
  const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
  const dist = Math.max(v.h / 2 / Math.tan(vfov / 2), v.w / 2 / Math.tan(hfov / 2));
  return { pos: v.target.clone().addScaledVector(v.dir.clone().normalize(), dist), target: v.target.clone() };
}
export function setView(name, instant = false) {
  state.view = name;
  userMoved = false;
  for (const b of document.querySelectorAll("[data-view]")) b.setAttribute("aria-pressed", String(b.dataset.view === name));
  const to = viewPose(name);
  if (instant || state.speed === "instant") {
    camera.position.copy(to.pos);
    controls.target.copy(to.target);
    tween = null;
  } else {
    tween = { t0: performance.now(), dur: 650, fromPos: camera.position.clone(), fromTarget: controls.target.clone(), to };
  }
  requestRender();
}
function stepTween(now) {
  const k = Math.min((now - tween.t0) / tween.dur, 1);
  const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  camera.position.lerpVectors(tween.fromPos, tween.to.pos, e);
  controls.target.lerpVectors(tween.fromTarget, tween.to.target, e);
  if (k >= 1) tween = null;
}
controls.addEventListener("start", () => { userMoved = true; tween = null; for (const b of document.querySelectorAll("[data-view]")) b.setAttribute("aria-pressed", "false"); });
controls.addEventListener("change", () => requestRender());

let needsRender = true;
export function requestRender() { needsRender = true; }
export function resize() {
  const r = el.stage.getBoundingClientRect();
  const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (!userMoved) setView(state.view, true);
  requestRender();
}
new ResizeObserver(resize).observe(el.stage);

/** Draws only when something changed. updateModel(dt) lets the model advance its animation by dt seconds; it returns true while it does. */
export function startRenderLoop(updateModel) {
  const clock = new Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.1);
    const now = performance.now();
    if (tween) { stepTween(now); needsRender = true; }
    if (controls.update()) needsRender = true;
    if (updateModel(dt)) needsRender = true;
    if (needsRender) { renderer.render(scene, camera); needsRender = false; }
  });
}
