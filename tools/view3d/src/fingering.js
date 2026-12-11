// Pure fingering helpers shared by the 3D page and its Node test (no DOM, no three.js).
// Finger → key rules match the 2D app's corrected contact model (PRIORITY in clarinet_solfege_trainer.html):
// each finger only presses keys it can physically reach.

export const SOLFEGE = { C: "도", D: "레", E: "미", F: "파", G: "솔", A: "라", B: "시" };

export const REGISTER_KO = { chalumeau: "샬뤼모", throat: "목음역", clarion: "클라리온", altissimo: "알티시모" };

export const KEY_NAME = Object.freeze({
  0: "A 키", 1: "레지스터 키", 2: "G♯ 키", 3: "엄지 구멍", 4: "1번 구멍", 5: "1·2번 사이 캡",
  6: "사이드 키 1·2", 7: "슬리버 키", 8: "2번 구멍", 9: "사이드 키 3", 10: "사이드 키 4",
  11: "C♯/G♯ 레버", 12: "C♯/G♯ 패드", 13: "3번 구멍", 14: "F/C 레버", 15: "E/B 레버", 16: "F♯/C♯ 레버",
  17: "4번 구멍", 18: "5번 구멍", 19: "B/F♯ 슬리버 키", 20: "6번 구멍",
  21: "F♯/C♯ 레버", 22: "A♭/E♭ 레버", 23: "E/B 레버", 24: "F/C 레버",
});

// [code, Korean label, keys in priority order]
export const FINGERS = Object.freeze([
  ["LT", "왼손 엄지", [1, 3]],
  ["L1", "왼손 검지", [4, 0, 2]],
  ["L2", "왼손 중지", [8]],
  ["L3", "왼손 약지", [13, 7]],
  ["L4", "왼손 새끼", [11, 12, 14, 15, 16]],
  ["R1", "오른손 검지", [17, 10, 9, 6]],
  ["R2", "오른손 중지", [18, 19]],
  ["R3", "오른손 약지", [20]],
  ["R4", "오른손 새끼", [21, 22, 23, 24]],
]);

/** keys that close mechanically without a finger of their own */
export function linkedKeys(pattern) {
  const p = new Set(pattern);
  const out = [5, 12].filter((k) => p.has(k));
  if (p.has(24) && (p.has(15) || p.has(16))) out.push(24);
  return out;
}

/** [{code, label, keys}] for every finger that presses something */
export function fingerUse(pattern) {
  const p = new Set(pattern);
  const linked = new Set(linkedKeys(pattern));
  const out = [];
  for (const [code, label, keys] of FINGERS) {
    const own = keys.filter((k) => p.has(k) && !linked.has(k));
    if (!own.length) continue;
    let pressed;
    if (code === "LT") pressed = own;                                        // thumb hole + register key together
    else if (code === "R1" && !p.has(17) && own.includes(9) && own.includes(10)) pressed = [9, 10]; // side of the index
    else pressed = [own[0]];
    out.push({ code, label, keys: pressed });
  }
  return out;
}

export function keyListName(keys) {
  if (keys.length === 2 && keys[0] === 9 && keys[1] === 10) return "사이드 키 3·4";
  return keys.map((k) => KEY_NAME[k]).join(" + ");
}

export function solfegeName(pitchName) {
  // "F♯3" → "파♯3", "B♭4" → "시♭4"
  const m = /^([A-G])([♯♭]?)(\d)$/.exec(pitchName || "");
  return m ? `${SOLFEGE[m[1]]}${m[2]}${m[3]}` : pitchName;
}

export function clipName(note, useAlternate) {
  if (!note) return "rest";
  return useAlternate && note.alternate ? `${note.id}_alt` : note.id;
}
