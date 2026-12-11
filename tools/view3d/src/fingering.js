// Pure display helpers shared by the 3D page and its Node tests (no DOM, no three.js): names and labels.
// Which finger presses which key is NOT decided here: ../finger-info.mjs derives it from the 2D app's finger model
// (PRIORITY etc. in clarinet_solfege_trainer.html) at build time and build.mjs embeds it in the page.

export const SOLFEGE = { C: "도", D: "레", E: "미", F: "파", G: "솔", A: "라", B: "시" };

export const REGISTER_KO = { chalumeau: "샬뤼모", throat: "목음역", clarion: "클라리온", altissimo: "알티시모" };

export const KEY_NAME = Object.freeze({
  0: "A 키", 1: "레지스터 키", 2: "G♯ 키", 3: "엄지 구멍", 4: "1번 구멍", 5: "1·2번 사이 캡",
  6: "사이드 키 1·2", 7: "슬리버 키", 8: "2번 구멍", 9: "사이드 키 3", 10: "사이드 키 4",
  11: "C♯/G♯ 레버", 12: "C♯/G♯ 패드", 13: "3번 구멍", 14: "F/C 레버", 15: "E/B 레버", 16: "F♯/C♯ 레버",
  17: "4번 구멍", 18: "5번 구멍", 19: "B/F♯ 슬리버 키", 20: "6번 구멍",
  21: "F♯/C♯ 레버", 22: "A♭/E♭ 레버", 23: "E/B 레버", 24: "F/C 레버",
});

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
