// Checks the optional 3D page (clarinet_3d_view.html) and its model (assets/clarinet_hands_fingering_web.glb):
// - the page's note data equals the app's canonical DATA
// - every fingering has a matching animation clip and every app key id a key node in the GLB
// - the 3D finger rules agree with the 2D app's contact model (same fingers, same keys)
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { fingerUse, linkedKeys, clipName } from "../tools/view3d/src/fingering.js";

const root = new URL("../", import.meta.url);
const appHtml = fs.readFileSync(new URL("clarinet_solfege_trainer.html", root), "utf8");
const pageUrl = new URL("clarinet_3d_view.html", root);
const glbUrl = new URL("assets/clarinet_hands_fingering_web.glb", root);
assert(fs.existsSync(pageUrl), "clarinet_3d_view.html is missing (run: cd tools/view3d && npm run build)");
assert(fs.existsSync(glbUrl), "assets/clarinet_hands_fingering_web.glb is missing");
const page = fs.readFileSync(pageUrl, "utf8");

// --- page budget and no remote resources
assert(Buffer.byteLength(page) <= 1024 * 1024, "3D page exceeds 1 MiB");
assert.doesNotMatch(page, /<(?:script|link|img|iframe)\b[^>]*\b(?:src|href)\s*=\s*["']?(?:https?:)?\/\//i, "3D page must not load remote resources");

// --- notes equal the app's DATA
const DATA = JSON.parse(/const DATA = (\[.*?\]);\n/s.exec(appHtml)[1]);
const notesJson = /<script type="application\/json" id="notesData">(.*?)<\/script>/s.exec(page);
assert(notesJson, "notesData block missing");
const NOTES = JSON.parse(notesJson[1]);
assert.equal(NOTES.length, DATA.length);
for (const [i, n] of DATA.entries()) {
  const m = NOTES[i];
  for (const k of ["id", "midi", "primaryName", "enharmonic", "register"]) assert.equal(m[k], n[k], `${n.id}.${k}`);
  assert.deepStrictEqual(m.primary, n.primary, `${n.id}.primary`);
  assert.deepStrictEqual(m.alternate, n.alternate, `${n.id}.alternate`);
}

// --- GLB contents (JSON chunk only)
const glb = fs.readFileSync(glbUrl);
assert(glb.length <= 8 * 1024 * 1024, "web GLB exceeds 8 MiB");
assert.equal(glb.toString("ascii", 0, 4), "glTF");
const jsonLen = glb.readUInt32LE(12);
const gltf = JSON.parse(glb.toString("utf8", 20, 20 + jsonLen));
const clips = new Set(gltf.animations.map((a) => a.name));
const expected = new Set(["rest"]);
for (const n of DATA) {
  expected.add(clipName(n, false));
  if (n.alternate) expected.add(clipName(n, true));
}
assert.equal(expected.size, 62);
assert.deepStrictEqual([...clips].sort(), [...expected].sort(), "clip names must be rest + 42 notes + 19 alternates");
const nodeNames = new Set(gltf.nodes.map((n) => n.name));
for (let k = 0; k < 25; k++) assert(nodeNames.has(`key_${String(k).padStart(2, "0")}`), `key node ${k}`);
for (const name of ["Hand_L", "Hand_R", "Sleeve_L", "Sleeve_R", "L_wrist", "R_wrist"]) assert(nodeNames.has(name), name);
assert.equal(gltf.skins.length, 1);
assert.equal(gltf.skins[0].joints.length, 50);

// --- 3D finger rules == 2D app contact model
const start = appHtml.indexOf("/* TESTABLE_FINGER_CORE_START */");
const end = appHtml.indexOf("/* TESTABLE_FINGER_CORE_END */");
const COMPONENTS = vm.runInNewContext(`(${/const COMPONENTS = (\[.*?\]);/s.exec(appHtml)[1]})`);
const ctx = vm.createContext({ COMPONENTS });
vm.runInContext(appHtml.slice(start, end) + "\nglobalThis.__f = { activeFingers, fingerStateMap, keyRoles };", ctx);
const core = ctx.__f;
let checked = 0;
for (const n of DATA) {
  for (const pattern of [n.primary, n.alternate].filter(Boolean)) {
    const uses = fingerUse(pattern);
    assert.deepStrictEqual(uses.map((u) => u.code), [...core.activeFingers(pattern)], `${n.id}: active fingers differ`);
    const states = core.fingerStateMap(pattern);
    for (const u of uses) assert(u.keys.includes(states[u.code].key), `${n.id}: ${u.code} key differs`);
    const roles = core.keyRoles(pattern);
    for (const k of linkedKeys(pattern)) assert.equal(roles.get(k), "linked", `${n.id}: key ${k} should be linked`);
    checked++;
  }
}
assert.equal(checked, 61);
console.log(`view3d: PASS — ${NOTES.length} notes match DATA, ${clips.size} clips, 25 key nodes, ${checked} fingerings agree with the 2D model`);
