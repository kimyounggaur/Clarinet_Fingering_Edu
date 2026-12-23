// Loading the GLB model: progress, errors, and the manual file picker used when the browser blocks the automatic load.
import { TextureLoader } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { applyNote } from "./actions.js";
import { el, showPicker } from "./dom.js";
import { attachHands, attachModel } from "./model.js";
import { resize } from "./scene.js";

const GLB_URL = "assets/clarinet_hands_fingering_web.glb";
const HAND_URL = "assets/master_hand_v1_web.glb"; // 공용 손 v1 (meshopt로 압축)

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
// GLB 안의 손 텍스처(PNG 5장)는 blob: 주소로 풀린다. three.js 기본(ImageBitmapLoader)은 이를 fetch()로 읽는데,
// 보안 정책(CSP)이 엄격한 호스팅에서는 막힌다. <img>로 읽는 TextureLoader(구형 Safari용 경로)는 허용되므로 그쪽을 쓴다.
loader.register((parser) => {
  const textures = new TextureLoader(parser.options.manager);
  textures.setCrossOrigin(parser.options.crossOrigin);
  parser.textureLoader = textures;
  return { name: "view3d_image_element_textures" };
});
function onLoaded(gltf) {
  attachModel(gltf);
  el.loading.hidden = true;
  el.stage.dataset.ready = "true";
  applyNote(true);
  resize();
  loadHands();
}
// 공용 손은 나중에 불러온다. 실패하면 클라리넷 파일에 들어 있던 손을 그대로 쓴다.
function loadHands() {
  if (location.protocol === "file:") return;
  loader.load(HAND_URL, (gltf) => {
    try { attachHands(gltf); }
    catch (err) { console.warn("공용 손을 앱 뼈대에 맞추지 못해 기존 손을 씁니다", err); }
    resize();
  }, undefined, (err) => console.warn("공용 손 파일을 불러오지 못해 기존 손을 씁니다", err));
}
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

export function loadModel() {
  if (location.protocol === "file:") onError(new Error("file protocol"));
  else loader.load(GLB_URL, onLoaded, onProgress, onError);
}
