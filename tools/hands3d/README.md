# 클라리넷 운지 트레이너 — 고정밀 손·손가락 3D 에셋 (GLB · PNG)

`kimyounggaur/Clarinet_Fingering_Edu` 앱의 2D 손 그림을 3D로 끌어올리기 위한 에셋 묶음입니다.
양손 3D 모델(GLB), 3D 클라리넷 기준 모델, 앱의 운지 61개(기본 42 + 대체 19) + 대기 자세 1개의 포즈, 같은 포즈를 렌더한 PNG가 들어 있습니다.

> **이 저장소에 들어 있는 것 (2026-12-11, 발췌본)**
>
> - **들어 있음**: `source/`(에셋을 다시 만드는 스크립트), `data/`(운지 클립·키 배치 JSON), 이 문서. 합쳐서 약 0.2 MB입니다.
> - **넣지 않음**: 고해상도 GLB 3개(약 31 MB), 손 단독 웹용 GLB 2개, 그리고 아래 설명에 나오는 `png/` 폴더(원래 묶음에도 없었습니다). 앱이 쓰는 `assets/clarinet_hands_fingering_web.glb`(약 2.6 MiB)는 이 묶음의 웹용 모델(`glb/web/clarinet_hands_fingering_web.glb`, 약 6.8 MiB)을 2026-12-23에 `source/shrink_web_glb.mjs`로 압축한 것입니다. 뼈대, 동작 62개, 악기, 소매의 값은 그대로이고, 예비로만 쓰는 예전 손의 피부 그림을 JPEG로 바꿨습니다. 블렌더에서 고칠 때는 압축하지 않은 묶음의 파일을 쓰세요(압축 전 파일은 git 기록에도 있습니다).
> - **손가락 배정은 이제 앱과 같습니다.** §6의 "앱과 다른 6개"와 JSON의 `finger_app`·`app_finger_differences`는 이 묶음을 만들던 때(2026-12-11 이전)의 앱을 기준으로 한 기록입니다. 앱이 같은 날 3D와 같은 배정으로 고쳐져 지금은 차이가 없고, `tests/hands3d-data.mjs`가 61개 운지 전부에서 이를 확인합니다. JSON은 생성 결과이므로 고치지 않았습니다.
> - **앱의 손가락 규칙을 바꾸면** GLB 안에 구워진 손 포즈는 그대로라서 3D 손이 어긋납니다. 그때 위 테스트가 실패하며, 변경을 되돌리거나 §8로 포즈를 다시 풀어 GLB를 새로 만들어야 합니다.
> - **화면의 손은 2026-12-23부터 공용 손 v1입니다.** 앱은 이 묶음의 뼈대와 클립 이름, `data/`의 손가락 배정과 키 위치를 그대로 쓰고, 손끝을 다시 맞춘 자세를 더합니다(`tools/view3d/fit/`). 이 묶음의 손 메시는 공용 손을 불러오지 못했을 때만 보입니다. GLB나 `data/`를 바꿨다면 저장소 루트 README의 "손끝 다시 맞추기"도 실행합니다.
> - **스크립트는 옮긴 뒤 다시 돌려 보지 않았습니다.** Blender 5.3(`bpy`)·numpy·scipy가 필요해 이 저장소의 빌드·테스트에는 쓰이지 않습니다. 바꾼 것은 `source/appdata.py`의 앱 파일 기본 경로(저장소 루트)와 주석뿐입니다.

## 1. 한눈에 보기

| 항목 | 내용 |
|---|---|
| 손 모델 | 오른손·왼손 각 30,800 삼각형, 관절 25개(WebXR 표준 이름), 손톱 별도 재질 |
| 텍스처(PNG) | 피부 색·노멀(요철)·ORM(가림·거칠기·금속성) 2048px, 손톱 512px |
| 운지 포즈 | 62개 클립(앱 음 id 그대로: `E3`, `Fs4_alt`, `rest` …), 양손을 한 번에 움직임 |
| 클라리넷 | 키 25개를 앱 키 번호와 같은 이름(`key_00`~`key_24`)으로 분리 |
| 검증 | glTF 공식 검사기 **오류 0**, three.js 0.170에서 62개 클립 재생 시 관절 3,100곳이 계산값과 **0.001mm 이내** 일치 |

## 2. 파일 구성

| 경로 | 설명 | 크기 |
|---|---|---|
| `glb/clarinet_hands_fingering.glb` | 양손 + 클라리넷 + 소매 + 운지 클립 62개 (텍스처 2048) | 약 12.4MB |
| `glb/hand_right.glb`, `glb/hand_left.glb` | 손 단독, 기본(바인드) 자세, 애니메이션 없음 | 각 약 9.3MB |
| `glb/web/*_web.glb` | 위와 같은 내용, 텍스처만 1024로 줄인 웹용 | 7.1MB / 각 4.1MB |
| `png/textures/` | `T_Hand_BaseColor.png`(색, sRGB), `T_Hand_Normal.png`(노멀, OpenGL +Y), `T_Hand_ORM.png`(R=가림 AO, G=거칠기, B=금속성 0), `T_Nail_*.png` | |
| `png/fingering/*.png` | 음별 운지 렌더 62장, 780×1131px, 투명 배경. **빨강 = 손가락이 누르는 키, 분홍 = 기계적으로 따라 닫히는 연동 키** | |
| `png/reference/` | 손 참고 시트(여러 각도), 관절 지도, 62장 한눈에 보기, 손 클로즈업 2장 | |
| `data/fingering_clips.json` | 클립별 키 배열, 손가락 상태, 연동 키, 손목 미세 이동량, 앱과 다른 손가락 배정 | |
| `data/key_layout_3d.json` | 3D 키 0–24의 이름·위치·담당 손가락(3D/앱) | |
| `source/` | 위 파일을 다시 만드는 스크립트(Blender 5.3 Python 모듈, C) | |

좌표와 단위: 실제 크기(미터). glTF 기준 **+Y = 위(마우스피스 쪽), +Z = 악기 앞면(톤홀이 보이는 관객 쪽), +X = 연주자의 왼쪽**. 클라리넷 길이 약 70cm, 손 길이(손목 주름~중지 끝) 약 18cm.

## 3. 모델 사양

- **형상**: 손등 관절·힘줄, 손가락 패드, 손바닥 주름(생명선·두뇌선·감정선), 손가락 마디 주름, 엄지두덩, 분리된 손톱(반달·손톱 끝). 거리장(SDF)으로 만든 고해상도 형상(약 61만 정점)의 세부를 노멀 텍스처로 옮겨, 가벼운 메시에서도 세부가 보이게 했습니다.
- **메시**: 고른 사각형 면(쿼드) 13,490개 + 손톱 5개(손당 30,800 삼각형). 오른손을 만든 뒤 왼손은 거울 대칭.
- **뼈대**: 손당 25관절. 이름은 WebXR Hand Input 표준(`wrist`, `thumb-metacarpal` … `pinky-finger-tip`). 정점당 영향 뼈 최대 4개. 관절 위치는 `png/reference/joint_map.png` 참고.
- **재질**: glTF 표준 PBR(metallic-roughness). 렌더 PNG에는 피부 속 산란(SSS)을 켰고, GLB에는 표준 범위 안의 값만 들어갑니다.
- **통합 장면 이름 규칙**: 손 뼈는 `L_` / `R_` 접두어(예: `L_index-finger-tip`). 키 `key_00`~`key_24`, 엄지받침 `Thumb_Rest`, 소매 `Sleeve_L` / `Sleeve_R`(필요 없으면 숨기면 됨). 키 노드에는 `app_key_id`, `key_name` 정보(extras)가 붙어 있습니다.

## 4. 클립 이름 규칙

- 앱 `DATA`의 `id` 그대로: `E3`, `F3`, `Fs3` … `A6`.
- 대체 운지는 뒤에 `_alt`(예: `Fs4_alt`). 대기 자세는 `rest`(모든 손가락을 구멍 위 약 1cm에 듦).
- 클립 하나 = 정지 자세 하나. 음이 바뀔 때 0.15~0.2초 crossFade로 넘기면 자연스럽습니다.
- 각 음에서 손가락이 누르지 않을 때는 자기 구멍 위에 떠 있고, 필요한 경우(A키, 사이드 키, 새끼 레버) 손목이 최대 약 1cm·9° 움직입니다.

## 5. three.js 적용 예

```js
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const gltf = await new GLTFLoader().loadAsync('clarinet_hands_fingering_web.glb');
scene.add(gltf.scene);

// 운지 전환
const mixer = new THREE.AnimationMixer(gltf.scene);
const clips = Object.fromEntries(gltf.animations.map(c => [c.name, c]));
let current = mixer.clipAction(clips.rest);
current.play();

function showFingering(noteId, useAlternate = false, seconds = 0.18) {
  const name = useAlternate && clips[noteId + '_alt'] ? noteId + '_alt' : noteId;
  const next = mixer.clipAction(clips[name]);
  next.reset();
  next.setLoop(THREE.LoopOnce, 1);
  next.clampWhenFinished = true;
  next.play();
  current.crossFadeTo(next, seconds, false);
  current = next;
}

// 누른 키 강조 (앱 DATA의 primary/alternate 배열을 그대로 넘김)
let metal;
gltf.scene.traverse(o => { if (o.isMesh && o.material.name === 'M_Key_Metal') metal = o.material; });
const red = metal.clone();  red.color.set('#c8102e');  red.metalness = 0.35; red.roughness = 0.3;
const pink = metal.clone(); pink.color.set('#f07a82'); pink.metalness = 0.3;
function highlightKeys(pattern) {
  const p = new Set(pattern);
  const linked = new Set([5, 12, ...((p.has(15) || p.has(16)) ? [24] : [])]);
  for (let k = 0; k < 25; k++) {
    const node = gltf.scene.getObjectByName('key_' + String(k).padStart(2, '0'));
    node.traverse(o => {
      if (o.isMesh && [metal, red, pink].includes(o.material)) {
        o.material = p.has(k) ? (linked.has(k) ? pink : red) : metal;
      }
    });
  }
}

// 렌더 루프에서: mixer.update(clock.getDelta());
```

## 6. 중요: 앱과 손가락 배정이 다른 운지 6개

> **2026-12-11 갱신**: 아래는 이 묶음을 만들던 때의 차이입니다. 앱이 같은 날 "3D 포즈" 열의 배정으로 고쳐져 지금은 61개 운지 모두 같습니다. 표의 "앱" 열은 고치기 전의 앱입니다.

앱의 손가락 규칙(`PRIORITY`)대로 3D로 옮기면 **손가락이 물리적으로 닿을 수 없는 키**를 누르게 되는 경우가 6개 있었습니다. 3D 포즈는 실제 연주 손가락으로 만들었고, 앱의 키 배열(`DATA`)은 바꾸지 않았습니다.

| 음 | 키 | 앱(당시 2D) | 3D 포즈 | 이유 |
|---|---|---|---|---|
| D♯4 (`Ds4`) | 10 (사이드 키 4, 가장 아래) | 왼손 새끼 | 오른손 검지 | 사이드 키는 악기 오른쪽(연주자 기준)에 있어 오른손 검지 옆면으로 누릅니다. 왼손 새끼는 반대편이라 닿지 않습니다. |
| A♯5 (`As5`) | 10 | 왼손 새끼 | 오른손 검지 | 위와 같음 (D♯4의 12도 위 음) |
| F♯4 대체 (`Fs4_alt`) | 9, 10 (사이드 키 3·4) | 왼손 새끼 | 오른손 검지(두 키 함께) | "엄지 + 아래 사이드 키 2개" 운지 |
| C♯6 대체 (`Cs6_alt`) | 9, 10 | 왼손 새끼 | 오른손 검지(두 키 함께) | 위와 같음 (F♯4 대체의 12도 위) |
| D♯4 대체 (`Ds4_alt`) | 5, 7 | 오른손 검지 | 5 = 연동(손가락 없음), 7 = 왼손 약지 | 5·7은 왼손 1·2번 구멍 사이의 슬리버 키 장치라 오른손이 닿지 않습니다. |
| A♯5 대체 (`As5_alt`) | 5, 7 | 오른손 검지 | 5 = 연동, 7 = 왼손 약지 | 위와 같음 |

- 근거: MuseScore 운지표(D♯4 = 엄지 + 왼손 1·2 + 가장 아래 사이드 키, F♯4 대체 = 엄지 + 사이드 키 3·4), Woodwind Fingering Guide(4번째 사이드 키는 주로 저음 E♭·고음 B♭용).
- **7번(슬리버 키)을 누르는 손가락은 자료마다 표현이 달라** 왼손 약지로 두었습니다. 강사 확인을 권합니다. 앱도 같은 배정을 쓰므로, 확인 결과가 달라지면 앱과 3D 포즈를 함께 고쳐야 합니다.

## 7. 한계와 확인하지 못한 것

- 3D 클라리넷은 표준 보엠식 배치를 근사한 **기준 모델**입니다(실측 아님). 키 모양은 단순화했습니다.
- 위쪽 사이드 키(6번)를 쓰는 A♯4 대체·D6 대체는 검지 옆면과 키 사이에 약 5mm 틈이 남습니다. 나머지 운지는 접점 오차 3.5mm 이하입니다.
- 포즈는 역운동학(IK, 손끝 목표에서 관절 각도를 거꾸로 계산하는 방법)으로 자동 계산했습니다. 클라리넷 강사 감수는 받지 않았습니다.
- 실제 휴대폰에서의 3D 성능, 모바일 브라우저 로딩 시간은 측정하지 않았습니다.
- 현재 앱은 "단일 HTML 400KB 이하, 외부 라이브러리·이미지 없음"이 원칙입니다. 이 에셋을 쓰려면 three.js와 GLB(웹용 7MB) 또는 PNG를 따로 불러와야 하므로, **적용 방식은 따로 정해야 합니다.** → 2026-12-11 별도 페이지 `clarinet_3d_view.html`(three.js를 묶은 단일 HTML)과 `assets/clarinet_hands_fingering_web.glb`로 적용했습니다. 2D 앱은 그대로 단일 파일입니다.

## 8. 다시 만들기 (`source/`)

아래 명령은 `tools/hands3d/source/`에서 실행합니다. `tmp/`는 스크립트가 만드는 작업 폴더이며 저장소에 올리지 않습니다(`.gitignore`).
포즈를 풀 때 쓰는 "어느 손가락이 어느 키를 누르는가" 규칙은 `solve_notes.py`의 `labels_for()`에 따로 들어 있습니다. 앱의 규칙을 바꿨다면 이 함수도 같이 바꿔야 하며, 새로 만든 `data/fingering_clips.json`을 `tests/hands3d-data.mjs`로 확인합니다.

1. `sdf_eval.c` 컴파일: `gcc -O3 -march=native -ffast-math -o sdf_eval sdf_eval.c -lm`
2. `pip install bpy==5.3.1 numpy scikit-image scipy pillow matplotlib`
3. 손 형상: `python build_hand.py 0.035 tmp/hand_r_hi.npz`, `python build_hand.py 0.05 tmp/hand_r_mid.npz`
4. 리깅: `python blender_hand.py -- tmp/hand_r_hi.npz tmp/hand_r_mid.npz tmp/hand_R_stage1.blend 0.0024`
5. 텍스처: `python blender_bake.py -- tmp/hand_R_stage1.blend <텍스처폴더> tmp/hand_R_stage2.blend 2048 48`
6. 손 GLB: `python blender_export_hands.py -- tmp/hand_R_stage2.blend <glb폴더> tmp/hands_stage3.blend`
7. 손 위치·운지: `python run_hold.py R 500`, `python run_hold.py L 500`, `python solve_notes.py`
8. 장면 GLB: `python blender_scene.py -- tmp/hands_stage3.blend tmp/note_poses.json tmp/scene.blend <출력.glb>`
9. PNG 렌더: `python render_notes.py -- tmp/scene.blend <폴더> 780 16 fingering ALL`, 참고 시트 `python render_sheet.py -- tmp/hands_stage3.blend <폴더>`, 한눈에 보기 `python contact_sheet.py <렌더폴더> <출력.png>`
10. 검사: `node validate.mjs <glb들>`(gltf-validator), `node playback_test.mjs <장면.glb>`(three.js 재생·관절 위치 비교)

치수와 키 위치는 `handgeo.py`(손), `clarinet.py`(키)에 모여 있어 숫자만 바꿔 다시 만들 수 있습니다. 앱 데이터는 저장소의 `clarinet_solfege_trainer.html`에서 읽기만 합니다(`appdata.py`, 기본 경로는 저장소 루트이며 `CLARINET_APP_HTML` 환경변수로 바꿀 수 있습니다).

모든 형상·텍스처는 외부 모델이나 이미지 없이 이 스크립트로 새로 만든 것입니다.
