// 클라리넷 운지 3D 보기 — page logic (bundled into ../../clarinet_3d_view.html by build.mjs)
import {
  WebGLRenderer, Scene, PerspectiveCamera, AnimationMixer, LoopOnce, PMREMGenerator, DirectionalLight,
  Vector3, AgXToneMapping, SRGBColorSpace, Clock, MathUtils, TextureLoader,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { REGISTER_KO, keyListName, KEY_NAME, solfegeName, clipName } from "./fingering.js";

/* global __BUILD__ */
// notes come from the app's canonical DATA (copied at build time into <script id="notesData">; checked by tests/view3d.mjs)
const NOTES = JSON.parse(document.getElementById("notesData").textContent);
// finger assignment per fingering (clip name → { uses, linked }), derived from the app's finger model at build time
const FINGER_INFO = JSON.parse(document.getElementById("fingerData").textContent);
const NO_FINGERS = { uses: [], linked: [] };
const BUILD = __BUILD__;
const GLB_URL = "assets/clarinet_hands_fingering_web.glb";
const APP_URL = "clarinet_solfege_trainer.html";
const SETTINGS_KEY = "clarinet-3d-view-settings";
const APP_SETTINGS_KEY = "clarinet-fingering-settings";
const FADE = { normal: 0.18, slow: 0.45, instant: 0 };
const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");

// ------------------------------------------------------------------ settings & theme
function loadJson(key) {
  try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; }
}
function saveJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked: session only */ }
}
const saved = loadJson(SETTINGS_KEY) || {};
const state = {
  id: "rest", alt: false, instrument: null,
  speed: ["normal", "slow", "instant"].includes(saved.speed) ? saved.speed : (reduceMotion?.matches ? "instant" : "normal"),
  sleeves: saved.sleeves !== false,
  highlight: saved.highlight !== false,
  view: "front",
};
const appTheme = loadJson(APP_SETTINGS_KEY)?.theme;
if (appTheme === "light" || appTheme === "dark") document.documentElement.dataset.theme = appTheme;

// ------------------------------------------------------------------ DOM
const $ = (id) => document.getElementById(id);
const el = {
  canvas: $("view"), stage: $("stage"), loading: $("loading"), loadBar: $("loadBar"), loadText: $("loadText"),
  pickBox: $("pickBox"), pickText: $("pickText"), pickFile: $("pickFile"), badge: $("regBadge"), title: $("noteTitle"),
  meta: $("noteMeta"), altBtn: $("altBtn"), prevBtn: $("prevBtn"), nextBtn: $("nextBtn"), chips: $("fingerChips"),
  linked: $("linkedText"), picker: $("notePicker"), back: $("backLink"), live: $("live"), build: $("buildInfo"),
};
el.build.textContent = BUILD;

function announce(text) {
  el.live.textContent = "";
  requestAnimationFrame(() => { el.live.textContent = text; });
}

// ------------------------------------------------------------------ hash <-> state (same format as the 2D app)
function readHash() {
  const p = new URLSearchParams(location.hash.replace(/^#/, ""));
  const note = NOTES.find((n) => n.id === p.get("note"));
  state.id = note ? note.id : "rest";
  state.alt = Boolean(note?.alternate) && p.get("alt") === "1";
  state.instrument = ["Bb", "A"].includes(p.get("instrument")) ? p.get("instrument") : state.instrument;
}
function hashParams() {
  const p = new URLSearchParams();
  if (state.id !== "rest") p.set("note", state.id);
  if (state.instrument) p.set("instrument", state.instrument);
  if (state.id !== "rest" && state.alt) p.set("alt", "1");
  return p.toString();
}
function writeHash() {
  const h = hashParams();
  try { history.replaceState(null, "", `${location.pathname}${location.search}${h ? `#${h}` : ""}`); } catch { /* ignore */ }
  el.back.href = `${APP_URL}${h ? `#${h}` : ""}`;
}

// ------------------------------------------------------------------ note picker
const currentNote = () => NOTES.find((n) => n.id === state.id) || null;
const currentInfo = () => FINGER_INFO[clipName(currentNote(), state.alt)] || NO_FINGERS;
function buildPicker() {
  const groups = ["chalumeau", "throat", "clarion", "altissimo"];
  const frag = document.createDocumentFragment();
  const restGroup = document.createElement("div");
  restGroup.className = "note-group";
  restGroup.innerHTML = '<p class="group-title">시작</p>';
  const restRow = document.createElement("div");
  restRow.className = "note-row";
  restRow.append(noteButton("rest", "대기", "손 올려놓기"));
  restGroup.append(restRow);
  frag.append(restGroup);
  for (const g of groups) {
    const box = document.createElement("div");
    box.className = "note-group";
    box.dataset.register = g;
    box.innerHTML = `<p class="group-title">${REGISTER_KO[g]}</p>`;
    const row = document.createElement("div");
    row.className = "note-row";
    for (const n of NOTES.filter((x) => x.register === g)) row.append(noteButton(n.id, solfegeName(n.primaryName), n.primaryName, Boolean(n.alternate)));
    box.append(row);
    frag.append(box);
  }
  el.picker.append(frag);
}
function noteButton(id, main, sub, hasAlt = false) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "note-btn";
  b.dataset.id = id;
  b.setAttribute("aria-pressed", "false");
  b.innerHTML = `<strong>${main}</strong><span>${sub}</span>${hasAlt ? '<i class="alt-dot" title="대체 운지 있음" aria-hidden="true"></i>' : ""}`;
  if (hasAlt) b.setAttribute("aria-label", `${main} ${sub}, 대체 운지 있음`);
  b.addEventListener("click", () => selectNote(id));
  return b;
}

// ------------------------------------------------------------------ panel text
function noteWords(note) {
  if (!note) return { title: "대기 자세", meta: "손가락을 구멍 위에 가볍게 올려 둔 준비 자세예요.", spoken: "대기 자세" };
  const sol = solfegeName(note.primaryName);
  const enh = note.enharmonic ? ` = ${solfegeName(note.enharmonic)} (${note.enharmonic})` : "";
  return {
    title: `${sol} · ${note.primaryName}`,
    meta: `${REGISTER_KO[note.register]}${enh} · ${state.alt && note.alternate ? "대체" : "기본"} 운지 · 기보음`,
    spoken: `${sol}, ${note.primaryName}, ${state.alt && note.alternate ? "대체" : "기본"} 운지`,
  };
}
function renderPanel() {
  const note = currentNote();
  const words = noteWords(note);
  el.title.textContent = words.title;
  el.meta.textContent = words.meta;
  el.badge.hidden = !note;
  if (note) { el.badge.dataset.register = note.register; el.badge.textContent = REGISTER_KO[note.register]; }
  const hasAlt = Boolean(note?.alternate);
  el.altBtn.textContent = hasAlt && state.alt ? "대체 운지" : "기본 운지";
  el.altBtn.setAttribute("aria-pressed", String(hasAlt && state.alt));
  el.altBtn.setAttribute("aria-disabled", String(!hasAlt));
  const idx = note ? NOTES.indexOf(note) : -1;
  el.prevBtn.disabled = idx <= 0;
  el.nextBtn.disabled = idx === NOTES.length - 1;
  const { uses, linked } = currentInfo();
  const chips = uses.map((u) => `<li class="chip" data-hand="${u.code[0]}"><b>${u.label}</b> · ${keyListName(u.keys)}</li>`);
  chips.push('<li class="chip support" data-hand="R"><b>오른손 엄지</b> · 엄지받침(지지)</li>');
  el.chips.innerHTML = uses.length ? chips.join("") : '<li class="chip">모든 구멍 열림</li>' + chips[chips.length - 1];
  el.linked.textContent = linked.length ? `함께 닫히는 연동 키: ${linked.map((k) => KEY_NAME[k]).join(", ")}` : "";
  for (const b of el.picker.querySelectorAll(".note-btn")) b.setAttribute("aria-pressed", String(b.dataset.id === state.id));
  const fingerText = uses.length ? uses.map((u) => `${u.label} ${keyListName(u.keys)}`).join(", ") : "모든 구멍 열림";
  el.canvas.setAttribute("aria-label", `클라리넷과 양손 3D 화면. ${words.spoken}. ${fingerText}.`);
  return { words, fingerText };
}

// ------------------------------------------------------------------ three.js scene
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
const scene = new Scene();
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
  back: { dir: new Vector3(0.38, 0.12, -0.917), target: new Vector3(0, -0.2, 0), h: 0.5, w: 0.34 },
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
function setView(name, instant = false) {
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
let animateUntil = 0;
function requestRender() { needsRender = true; }
function resize() {
  const r = el.stage.getBoundingClientRect();
  const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (!userMoved) setView(state.view, true);
  requestRender();
}
new ResizeObserver(resize).observe(el.stage);

// ------------------------------------------------------------------ model, clips, key highlight
let mixer = null, clips = null, current = null, keyNodes = [], sleeves = [], metal = null, red = null, pink = null;
function onLoaded(gltf) {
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
  el.loading.hidden = true;
  el.stage.dataset.ready = "true";
  applyNote(true);
  resize();
}
function applySleeves() { for (const s of sleeves) s.visible = state.sleeves; requestRender(); }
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
function applyNote(instant = false) {
  const note = currentNote();
  const name = clipName(note, state.alt);
  const { words, fingerText } = renderPanel();
  writeHash();
  if (!mixer) return;
  const clip = clips.get(name);
  if (!clip) { console.warn("missing clip", name); return; }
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
  const pattern = note ? (state.alt && note.alternate ? note.alternate : note.primary) : [];
  highlight(pattern);
  animateUntil = performance.now() + dur * 1000 + 150;
  requestRender();
  if (!instant) announce(`${words.spoken}. ${fingerText}`);
}

// ------------------------------------------------------------------ actions
function selectNote(id) {
  if (id !== state.id) state.alt = false;
  state.id = id;
  applyNote();
}
function step(delta) {
  const note = currentNote();
  const idx = note ? NOTES.indexOf(note) : -1;
  const next = Math.min(Math.max(idx + delta, 0), NOTES.length - 1);
  if (!note && delta < 0) return;
  selectNote(NOTES[next].id);
}
el.prevBtn.addEventListener("click", () => step(-1));
el.nextBtn.addEventListener("click", () => step(1));
el.altBtn.addEventListener("click", () => {
  const note = currentNote();
  if (!note?.alternate) { announce("이 음은 대체 운지가 없어요"); return; }
  state.alt = !state.alt;
  applyNote();
});
for (const b of document.querySelectorAll("[data-view]")) b.addEventListener("click", () => setView(b.dataset.view));
for (const b of document.querySelectorAll("[data-speed]")) {
  b.setAttribute("aria-pressed", String(b.dataset.speed === state.speed));
  b.addEventListener("click", () => {
    state.speed = b.dataset.speed;
    for (const x of document.querySelectorAll("[data-speed]")) x.setAttribute("aria-pressed", String(x === b));
    persist();
  });
}
const sleeveBtn = $("sleeveBtn"), keyBtn = $("keyBtn");
function syncToggles() {
  sleeveBtn.setAttribute("aria-pressed", String(state.sleeves)); sleeveBtn.textContent = state.sleeves ? "소매 보임" : "소매 숨김";
  keyBtn.setAttribute("aria-pressed", String(state.highlight)); keyBtn.textContent = state.highlight ? "누른 키 강조 켬" : "누른 키 강조 끔";
}
sleeveBtn.addEventListener("click", () => { state.sleeves = !state.sleeves; syncToggles(); applySleeves(); persist(); });
keyBtn.addEventListener("click", () => {
  state.highlight = !state.highlight; syncToggles(); persist();
  const note = currentNote(); highlight(note ? (state.alt && note.alternate ? note.alternate : note.primary) : []); requestRender();
});
function persist() { saveJson(SETTINGS_KEY, { speed: state.speed, sleeves: state.sleeves, highlight: state.highlight }); }
window.addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.("input,select,textarea,[contenteditable]")) return;
  if (e.key === "ArrowRight") { e.preventDefault(); step(1); } else if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
});
window.addEventListener("hashchange", () => { readHash(); applyNote(); });

// ------------------------------------------------------------------ loading (with a manual file fallback)
function fatal(msg) {
  el.loading.hidden = false;
  el.loadText.textContent = msg;
  el.loadBar.parentElement.hidden = true;
}
function showPicker(reason) {
  el.loadBar.parentElement.hidden = true;
  el.loadText.textContent = reason;
  el.pickBox.hidden = false;
}
const loader = new GLTFLoader();
// GLB 안의 손 텍스처(PNG 5장)는 blob: 주소로 풀린다. three.js 기본(ImageBitmapLoader)은 이를 fetch()로 읽는데,
// 보안 정책(CSP)이 엄격한 호스팅에서는 막힌다. <img>로 읽는 TextureLoader(구형 Safari용 경로)는 허용되므로 그쪽을 쓴다.
loader.register((parser) => {
  const textures = new TextureLoader(parser.options.manager);
  textures.setCrossOrigin(parser.options.crossOrigin);
  parser.textureLoader = textures;
  return { name: "view3d_image_element_textures" };
});
function onProgress(e) {
  if (e.lengthComputable && e.total) {
    const pct = Math.round((e.loaded / e.total) * 100);
    el.loadBar.style.width = `${pct}%`;
    el.loadText.textContent = `3D 모델 불러오는 중… ${pct}% (${(e.total / 1048576).toFixed(1)}MB)`;
  } else {
    el.loadText.textContent = `3D 모델 불러오는 중… ${(e.loaded / 1048576).toFixed(1)}MB`;
  }
}
function onError(err) {
  console.warn("GLB load failed", err);
  showPicker(location.protocol === "file:"
    ? "파일로 바로 연 화면에서는 브라우저 보안 때문에 3D 모델을 자동으로 불러올 수 없어요. 아래 버튼으로 clarinet_hands_fingering_web.glb 파일을 고르거나, 웹 주소(서버)로 열어 주세요."
    : "3D 모델 파일(assets/clarinet_hands_fingering_web.glb)을 찾지 못했어요. 아래 버튼으로 GLB 파일을 직접 고를 수 있어요.");
}
el.pickFile.addEventListener("change", async () => {
  const file = el.pickFile.files?.[0];
  if (!file) return;
  el.pickBox.hidden = true;
  el.loadBar.parentElement.hidden = false;
  el.loadText.textContent = `${file.name} 여는 중…`;
  try {
    loader.parse(await file.arrayBuffer(), "", onLoaded, (err) => showPicker(`이 파일을 3D 모델로 열 수 없어요 (${err?.message || err}).`));
  } catch (err) { showPicker(`파일을 읽지 못했어요 (${err?.message || err}).`); }
});

// ------------------------------------------------------------------ boot
buildPicker();
syncToggles();
readHash();
applyNote(true);
if (location.protocol === "file:") onError(new Error("file protocol"));
else loader.load(GLB_URL, onLoaded, onProgress, onError);
const clock = new Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  const now = performance.now();
  if (tween) { stepTween(now); needsRender = true; }
  if (controls.update()) needsRender = true;
  if (mixer && now < animateUntil) { mixer.update(dt); needsRender = true; }
  if (needsRender) { renderer.render(scene, camera); needsRender = false; }
});
window.__view3d = { state, NOTES, selectNote, setView, get ready() { return Boolean(mixer); }, get clipCount() { return clips ? clips.size : 0; } };
