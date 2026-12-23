// Loading the two GLB files (clarinet with its clips, common hand): progress, errors, and the manual file picker used when the
// browser blocks the automatic load.
import { TextureLoader } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { applyNote } from "./actions.js";
import { el, showPicker } from "./dom.js";
import { attachHands, attachModel } from "./model.js";
import { resize } from "./scene.js";

const GLB_URL = "assets/clarinet_hands_fingering_web.glb";
// 공용 손 v1. 휴대폰은 삼각형이 적고 그래픽 메모리를 절반 아래로 쓰는 가벼운 파일을 받는다 (뼈대와 자세는 같다)
const HAND_URL = Math.min(screen.width, screen.height) < 600 ? "assets/master_hand_v1_light.glb" : "assets/master_hand_v1_web.glb";

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder); // 공용 손 파일은 meshopt로 압축되어 있다
// GLB 안의 손 텍스처(PNG 5장)는 blob: 주소로 풀린다. three.js 기본(ImageBitmapLoader)은 이를 fetch()로 읽는데,
// 보안 정책(CSP)이 엄격한 호스팅에서는 막힌다. <img>로 읽는 TextureLoader(구형 Safari용 경로)는 허용되므로 그쪽을 쓴다.
loader.register((parser) => {
  const textures = new TextureLoader(parser.options.manager);
  textures.setCrossOrigin(parser.options.crossOrigin);
  parser.textureLoader = textures;
  return { name: "view3d_image_element_textures" };
});
/** hand: the common hand's file, or null. Without it, or when it does not fit, the page keeps the hands of the clarinet file. */
function onLoaded(gltf, hand = null) {
  attachModel(gltf);
  if (hand) {
    try { attachHands(hand); }
    catch (err) { console.warn("공용 손을 앱 뼈대에 맞추지 못해 기존 손을 씁니다", err); }
  }
  el.loading.hidden = true;
  el.stage.dataset.ready = "true";
  applyNote(true);
  resize();
}
/** events: the latest progress event of each file. */
function showProgress(events) {
  const loaded = events.reduce((sum, e) => sum + e.loaded, 0), total = events.reduce((sum, e) => sum + e.total, 0);
  if (events.every((e) => e.lengthComputable && e.total)) {
    const pct = Math.round((loaded / total) * 100);
    el.loadBar.style.width = `${pct}%`;
    el.loadText.textContent = `3D 모델 불러오는 중… ${pct}% (${(total / 1048576).toFixed(1)}MB)`;
  } else {
    el.loadText.textContent = `3D 모델 불러오는 중… ${(loaded / 1048576).toFixed(1)}MB`;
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
    loader.parse(await file.arrayBuffer(), "", (gltf) => onLoaded(gltf), (err) => showPicker(`이 파일을 3D 모델로 열 수 없어요 (${err?.message || err}).`));
  } catch (err) { showPicker(`파일을 읽지 못했어요 (${err?.message || err}).`); }
});

export function loadModel() {
  if (location.protocol === "file:") { onError(new Error("file protocol")); return; }
  const events = new Map();
  const get = (url) => loader.loadAsync(url, (e) => { events.set(url, e); showProgress([...events.values()]); });
  const hand = get(HAND_URL).catch((err) => { console.warn("공용 손 파일을 불러오지 못해 기존 손을 씁니다", err); return null; });
  get(GLB_URL).then(async (gltf) => onLoaded(gltf, await hand)).catch(onError);
}
