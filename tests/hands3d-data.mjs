// Checks the data of the 3D hand pack (tools/hands3d/data) against the 2D app.
//
// The hand poses baked into assets/clarinet_hands_fingering_web.glb were solved from the "finger_state" of
// fingering_clips.json. The finger assignment itself is defined once, in the app (PRIORITY, MULTI_PRESS, ...
// in clarinet_solfege_trainer.html), so for every fingering the same fingers must press the same keys:
// - the clip list is rest + the app's 42 notes + 19 alternates, with the app's key patterns and MIDI numbers
// - finger_state (the baked pose) == the fingers the app's finger model gives, for all 61 fingerings
// - linked_keys == the keys the app shows as "linked" (closing together with another key)
// - key_layout_3d.json lists key_00 ... key_24 with the app's key ids
//
// If this fails after a change of the finger assignment in the app, the hand poses in the 3D model are out of
// date: either undo the change, or solve the poses again (tools/hands3d/README.md, "다시 만들기").
import assert from "node:assert/strict";
import fs from "node:fs";
import { clipName } from "../tools/view3d/src/fingering.js";
import { fingerInfo } from "../tools/view3d/finger-info.mjs";
import { readApp, readConst } from "./helpers/app-source.mjs";

const dataDir = new URL("../tools/hands3d/data/", import.meta.url);
const readJson = (name) => JSON.parse(fs.readFileSync(new URL(name, dataDir), "utf8"));
const appHtml = readApp();
const DATA = readConst(appHtml, "DATA");
const info = fingerInfo(appHtml);
const { clips } = readJson("fingering_clips.json");
const { keys } = readJson("key_layout_3d.json");

// the pack names its fingers "<hand>_<finger>"; the app uses LT, L1 ... R4 (the right thumb only rests on the thumb rest)
const PACK_FINGER = { L_thumb: "LT", L_index: "L1", L_middle: "L2", L_ring: "L3", L_pinky: "L4", R_index: "R1", R_middle: "R2", R_ring: "R3", R_pinky: "R4" };

// --- clip list
const expected = new Map([["rest", { kind: "rest", pattern: [] }]]);
for (const note of DATA) {
  expected.set(clipName(note, false), { kind: "primary", pattern: note.primary, midi: note.midi });
  if (note.alternate) expected.set(clipName(note, true), { kind: "alternate", pattern: note.alternate, midi: note.midi });
}
assert.equal(expected.size, 62);
assert.deepStrictEqual(Object.keys(clips).sort(), [...expected.keys()].sort(), "fingering_clips.json must have rest + 42 notes + 19 alternates");

// --- every fingering: pattern, MIDI, who presses what, linked keys
let compared = 0;
for (const [name, want] of expected) {
  const clip = clips[name];
  assert.equal(clip.kind, want.kind, `${name}: kind`);
  assert.deepStrictEqual(clip.pattern, want.pattern, `${name}: key pattern differs from the app's DATA`);
  if (want.midi !== undefined) assert.equal(clip.midi, want.midi, `${name}: midi`);
  const uses = name === "rest" ? [] : info[name].uses;
  const pose = { R_thumb: "rest" };
  for (const [packFinger, code] of Object.entries(PACK_FINGER)) {
    const use = uses.find((u) => u.code === code);
    pose[packFinger] = use ? use.keys.join("+") : "hover";
  }
  assert.deepStrictEqual(clip.finger_state, pose, `${name}: the finger poses baked into the 3D model differ from the app's finger model`);
  assert.deepStrictEqual(clip.linked_keys, name === "rest" ? [] : info[name].linked, `${name}: linked keys differ from the app`);
  if (name !== "rest") compared++;
}
assert.equal(compared, 61);

// --- key layout
assert.deepStrictEqual(Object.keys(keys), Array.from({ length: 25 }, (_, k) => `key_${String(k).padStart(2, "0")}`), "key_00 ... key_24");
for (const [name, key] of Object.entries(keys)) assert.equal(key.app_key_id, Number(name.slice(4)), `${name}: app_key_id`);

console.log(`hands3d-data: PASS — ${compared} fingerings: baked 3D finger poses and linked keys agree with the app's finger model; 25 key positions listed`);
