// Checks the optional 3D page (clarinet_3d_view.html) and its model (assets/clarinet_hands_fingering_web.glb):
// - the page's note data equals the app's canonical DATA
// - every fingering has a matching animation clip and every app key id a key node in the GLB
// - the finger assignment embedded in the page is the one the 2D app's finger model gives (3D has no rules of its own)
// - the common hand (assets/master_hand_v1_*.glb) and its fingertip fit (tools/view3d/src/hand_fit.json) belong together,
//   cover every fingering, and are the ones built into the page
// - the page's source modules (tools/view3d/src) have no import cycle and are all used
import assert from "node:assert/strict";
import fs from "node:fs";
import { clipName } from "../tools/view3d/src/fingering.js";
import { fingerInfo, loadFingerModel } from "../tools/view3d/finger-info.mjs";
import { fingerprints, fitId } from "../tools/view3d/fit/sources.mjs";
import { readApp, readConst } from "./helpers/app-source.mjs";

const root = new URL("../", import.meta.url);
const appHtml = readApp();
const pageUrl = new URL("clarinet_3d_view.html", root);
const glbUrl = new URL("assets/clarinet_hands_fingering_web.glb", root);
assert(fs.existsSync(pageUrl), "clarinet_3d_view.html is missing (run: cd tools/view3d && npm run build)");
assert(fs.existsSync(glbUrl), "assets/clarinet_hands_fingering_web.glb is missing");
const page = fs.readFileSync(pageUrl, "utf8");

// --- page budget and no remote resources
assert(Buffer.byteLength(page) <= 1024 * 1024, "3D page exceeds 1 MiB");
assert.doesNotMatch(page, /<(?:script|link|img|iframe)\b[^>]*\b(?:src|href)\s*=\s*["']?(?:https?:)?\/\//i, "3D page must not load remote resources");

// --- notes equal the app's DATA
const DATA = readConst(appHtml, "DATA");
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
function readGltf(url, limitMiB) {
  const glb = fs.readFileSync(url), name = url.pathname.split("/").pop();
  assert(glb.length <= limitMiB * 1024 * 1024, `${name} exceeds ${limitMiB} MiB`);
  assert.equal(glb.toString("ascii", 0, 4), "glTF", name);
  return JSON.parse(glb.toString("utf8", 20, 20 + glb.readUInt32LE(12)));
}
const gltf = readGltf(glbUrl, 4);
for (const hand of ["master_hand_v1_web.glb", "master_hand_v1_light.glb"]) {            // what one device downloads (README: 성능 예산)
  const bytes = fs.statSync(glbUrl).size + fs.statSync(new URL(`assets/${hand}`, root)).size;
  assert(bytes <= 8 * 1024 * 1024, `the clarinet model and ${hand} together exceed 8 MiB`);
}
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

// --- finger assignment: the table embedded in the page == what the 2D app's finger model says
// (3D has no rules of its own; if this fails after a change of the finger assignment, run: cd tools/view3d && npm run build)
const fingerJson = /<script type="application\/json" id="fingerData">(.*?)<\/script>/s.exec(page);
assert(fingerJson, "fingerData block missing");
const EMBEDDED = JSON.parse(fingerJson[1]);
assert.deepStrictEqual(EMBEDDED, fingerInfo(appHtml), "fingerData in the page is out of date — run: cd tools/view3d && npm run build");
assert.deepStrictEqual(Object.keys(EMBEDDED).sort(), [...expected].filter((name) => name !== "rest").sort(), "fingerData needs one entry per fingering (61)");
const model = loadFingerModel(appHtml);
let checked = 0;
for (const n of DATA) {
  for (const [useAlternate, pattern] of [[false, n.primary], [true, n.alternate]]) {
    if (!pattern) continue;
    const info = EMBEDDED[clipName(n, useAlternate)];
    assert.deepStrictEqual(info.uses.map((u) => u.code), [...model.activeFingers(pattern)], `${n.id}: active fingers differ`);
    const states = model.fingerStateMap(pattern);
    const roles = model.keyRoles(pattern);
    for (const u of info.uses) {
      assert(u.keys.includes(states[u.code].key), `${n.id}: ${u.code} key differs`);
      assert(u.keys.every((k) => pattern.includes(k) && roles.get(k) === "direct"), `${n.id}: ${u.code} presses a key that is not a direct key of the fingering`);
    }
    assert.deepStrictEqual(info.linked, pattern.filter((k) => roles.get(k) === "linked"), `${n.id}: linked keys differ`);
    checked++;
  }
}
assert.equal(checked, 61);

// --- the common hand: both files have the correction shapes the page drives; the fit was solved for these files and is in the page
// (whether the fingertips really are on the keys is measured by: cd tools/view3d && npm run check-fit)
const readJson = (path) => JSON.parse(fs.readFileSync(new URL(path, root), "utf8"));
const drivers = readJson("tools/view3d/src/master_hand_drivers.json");
for (const [name, limit] of [["master_hand_v1_web.glb", 4], ["master_hand_v1_light.glb", 3]]) {
  const shapes = new Set(readGltf(new URL(`assets/${name}`, root), limit).meshes[0].extras.targetNames);
  assert.deepStrictEqual(drivers.map((d) => d.shape).filter((shape) => !shapes.has(shape)), [], `${name}: correction shapes missing`);
  assert(page.includes(`assets/${name}`), `the page does not load ${name}`);
}
assert(fs.existsSync(new URL("assets/master_hand_LICENSES.txt", root)), "the licences of the common hand must stay next to its files");
const fit = readJson("tools/view3d/src/hand_fit.json"), REFIT = "run: cd tools/view3d && npm run fit && npm run check-fit && npm run build";
assert.deepStrictEqual(fit.solved_for, fingerprints(), `the fingertip fit was made for other files — ${REFIT}`);
assert.equal(fit.id, fitId(fit), `hand_fit.json was changed by hand — ${REFIT}`);
assert(page.includes(fit.id), "the page holds another fingertip fit — run: cd tools/view3d && npm run build");
assert.deepStrictEqual(Object.keys(fit.clips).sort(), [...expected].sort(), "the fit needs one entry per clip (62)");
const hands3d = readJson("tools/hands3d/data/fingering_clips.json").clips;
for (const side of ["R", "L"]) {
  const poseOf = new Map();
  for (const [name, use] of Object.entries(fit.clips)) {
    const pose = fit.poses[side][use[side]], states = Object.entries(hands3d[name].finger_state).filter(([f]) => f.startsWith(side)).join(" ");
    assert(pose, `${name}: no ${side} pose`);
    assert(pose.turn.length === 48 && pose.turn.every((v) => Math.abs(v) <= 90), `${name} ${side}: 16 bones with three turns each, none beyond 90 degrees`);
    assert(pose.shift.length === 3 && pose.shift.every((v) => Math.abs(v) <= 40), `${name} ${side}: wrist shift`);
    assert.equal(poseOf.get(states) ?? use[side], use[side], `${name} ${side}: a hand that does the same must hold the same pose`);
    poseOf.set(states, use[side]);
  }
}

// --- source modules (tools/view3d/src): every import resolves, no import cycle, nothing unreachable from main.js
// (the bundler would accept a cycle, but a module that runs code on load can then see another one half-initialised)
const srcDir = new URL("../tools/view3d/src/", import.meta.url);
const modules = new Map();
for (const file of fs.readdirSync(srcDir).filter((f) => f.endsWith(".js"))) {
  const text = fs.readFileSync(new URL(file, srcDir), "utf8");
  const imports = [...text.matchAll(/^import\s+(?:[^"';]*?\sfrom\s+)?["'](\.\/[^"']+)["']/gm)].map((m) => m[1].slice(2));
  for (const target of imports) assert(fs.existsSync(new URL(target, srcDir)), `${file}: imports ${target}, which does not exist`);
  modules.set(file, imports.filter((target) => target.endsWith(".js"))); // .json (data) imports are leaves
}
assert(modules.has("main.js"), "tools/view3d/src/main.js is missing");
const visiting = new Set(), done = new Set();
(function visit(file, trail) {
  assert(!visiting.has(file), `import cycle: ${[...trail, file].join(" -> ")}`);
  if (done.has(file)) return;
  visiting.add(file);
  for (const next of modules.get(file)) visit(next, [...trail, file]);
  visiting.delete(file);
  done.add(file);
})("main.js", []);
assert.deepStrictEqual([...modules.keys()].filter((f) => !done.has(f)), [], "modules that main.js never reaches");

console.log(`view3d: PASS — ${NOTES.length} notes match DATA, ${clips.size} clips, 25 key nodes, ${checked} fingerings agree with the 2D model, fingertip fit up to date (${fit.poses.R.length} right and ${fit.poses.L.length} left hand poses), ${modules.size} source modules without import cycles`);
