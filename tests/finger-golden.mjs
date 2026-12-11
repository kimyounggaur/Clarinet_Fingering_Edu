// Golden snapshot of the finger model: which finger presses which key, where it lands, how keys are
// classified (direct / linked), how every transition between two fingerings is described, and what the
// 3D page's info panel derives from the same fingerings.
//
// tests/golden/finger-core.golden.json is the fixed contract. It was generated from the code as it was
// BEFORE the structure refactoring, so a refactoring that keeps this test green has not changed behavior.
// If the finger assignment is changed on purpose (e.g. after the instructor confirms a key), review the
// change and refresh the contract with:   node tests/finger-golden.mjs --update
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import vm from "node:vm";
import { KEY_NAME, REGISTER_KO, clipName, fingerUse, keyListName, linkedKeys, solfegeName } from "../tools/view3d/src/fingering.js";
import { markedCode, readApp, readConst } from "./helpers/app-source.mjs";

const GOLDEN_URL = new URL("./golden/finger-core.golden.json", import.meta.url);
const KEY_COUNT = 25;

// ---------------------------------------------------------------- adapters (the only code that knows the app's shape)
function loadCore(appHtml) {
  const COMPONENTS = readConst(appHtml, "COMPONENTS");
  const ctx = vm.createContext({ COMPONENTS });
  vm.runInContext(
    markedCode(appHtml, "/* TESTABLE_FINGER_CORE_START */", "/* TESTABLE_FINGER_CORE_END */") +
      "\nglobalThis.__core = { activeFingers, fingerStateMap, keyRoles, diffTransition };",
    ctx,
  );
  return ctx.__core;
}

// The animator decides which finger "owns" a newly pressed key with a closure inside transitionTo().
function loadOwner(appHtml) {
  const found = /^\s*const directOwner=(key=>\{.*\});$/m.exec(appHtml);
  assert(found, "directOwner closure not found in the animator");
  const make = vm.runInNewContext(`(nextStates => (${found[1]}))`, Object.create(null), { timeout: 1_000 });
  return (key, states) => make(states)(key);
}

// ---------------------------------------------------------------- snapshot
const plain = (value) => JSON.parse(JSON.stringify(value));

function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function listPatterns(DATA) {
  const out = [{ name: "rest", keys: [] }];
  for (const n of DATA) {
    out.push({ name: `${n.id}/primary`, keys: n.primary });
    if (n.alternate) out.push({ name: `${n.id}/alternate`, keys: n.alternate });
  }
  return out;
}

function patternEntry(core, owner, keys) {
  const states = core.fingerStateMap(keys);
  const uses = fingerUse(keys);
  return plain({
    keys,
    active: core.activeFingers(keys),
    states,
    roles: [...core.keyRoles(keys)],
    owners: Array.from({ length: KEY_COUNT }, (_, key) => owner(key, states)),
    use3d: uses,
    names3d: uses.map((u) => keyListName(u.keys)),
    linked3d: linkedKeys(keys),
  });
}

function transitionKey(t) {
  return canonical({ moves: plain(t.moves), keysOff: plain(t.keysOff), keysOffSlide: plain(t.keysOffSlide), keysOn: plain(t.keysOn), roles: [...t.roles] });
}

function transitionEntries(core, patterns) {
  const rows = [];
  for (const from of patterns) {
    const row = crypto.createHash("sha256");
    for (const to of patterns) row.update(`${transitionKey(core.diffTransition(from.keys, to.keys))}\n`);
    rows.push(row.digest("hex").slice(0, 16));
  }
  const consecutive = patterns.slice(1).map((to, i) => {
    const from = patterns[i];
    const t = core.diffTransition(from.keys, to.keys);
    return plain({
      from: from.name,
      to: to.name,
      moves: t.moves.map((m) => `${m.finger}:${m.type}`).join(" "),
      keysOff: t.keysOff,
      keysOffSlide: t.keysOffSlide,
      keysOn: t.keysOn,
    });
  });
  return { matrix: crypto.createHash("sha256").update(rows.join("")).digest("hex"), rows, consecutive };
}

// Texts the 3D page shows next to the fingering (key names, register names, solfege names, clip names).
function uiTexts(DATA) {
  return plain({
    keyName: KEY_NAME,
    registerKo: REGISTER_KO,
    sideKeys: keyListName([9, 10]),
    notes: Object.fromEntries(
      DATA.map((n) => [
        n.id,
        {
          solfege: solfegeName(n.primaryName),
          enharmonic: n.enharmonic ? solfegeName(n.enharmonic) : null,
          clip: clipName(n, false),
          clipAlt: n.alternate ? clipName(n, true) : null,
        },
      ]),
    ),
  });
}

function buildSnapshot() {
  const appHtml = readApp();
  const core = loadCore(appHtml);
  const owner = loadOwner(appHtml);
  const DATA = readConst(appHtml, "DATA");
  const patterns = listPatterns(DATA);
  return {
    _note: "Frozen behavior of the finger model before the structure refactoring. Refresh only for an intended change: node tests/finger-golden.mjs --update",
    patternNames: patterns.map((p) => p.name),
    patterns: Object.fromEntries(patterns.map((p) => [p.name, patternEntry(core, owner, p.keys)])),
    transitions: transitionEntries(core, patterns),
    ui3d: uiTexts(DATA),
  };
}

// One line per pattern / transition keeps review diffs readable.
function format(snapshot) {
  const lines = (obj) => Object.entries(obj).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n");
  const { matrix, rows, consecutive } = snapshot.transitions;
  return [
    "{",
    `  "_note": ${JSON.stringify(snapshot._note)},`,
    `  "patternNames": ${JSON.stringify(snapshot.patternNames)},`,
    '  "patterns": {',
    lines(snapshot.patterns),
    "  },",
    '  "transitions": {',
    `    "matrix": ${JSON.stringify(matrix)},`,
    `    "rows": ${JSON.stringify(rows)},`,
    '    "consecutive": [',
    consecutive.map((c) => `      ${JSON.stringify(c)}`).join(",\n"),
    "    ]",
    "  },",
    '  "ui3d": {',
    `    "keyName": ${JSON.stringify(snapshot.ui3d.keyName)},`,
    `    "registerKo": ${JSON.stringify(snapshot.ui3d.registerKo)},`,
    `    "sideKeys": ${JSON.stringify(snapshot.ui3d.sideKeys)},`,
    '    "notes": {',
    lines(snapshot.ui3d.notes).replace(/^/gm, "  "),
    "    }",
    "  }",
    "}",
    "",
  ].join("\n");
}

// ---------------------------------------------------------------- run
const actual = buildSnapshot();

if (process.argv.includes("--update")) {
  fs.mkdirSync(new URL("./golden/", import.meta.url), { recursive: true });
  fs.writeFileSync(GOLDEN_URL, format(actual));
  console.log(`finger-golden: wrote ${actual.patternNames.length} patterns to tests/golden/finger-core.golden.json`);
  process.exit(0);
}

assert(fs.existsSync(GOLDEN_URL), "tests/golden/finger-core.golden.json is missing (create it with: node tests/finger-golden.mjs --update)");
const expected = JSON.parse(fs.readFileSync(GOLDEN_URL, "utf8"));
const hint = "If this change of the finger model is intended, review it and refresh the contract: node tests/finger-golden.mjs --update";

try {
  assert.deepStrictEqual(actual.patternNames, expected.patternNames, "the set of fingerings (rest + notes + alternates) changed");
  for (const name of actual.patternNames) {
    assert.deepStrictEqual(actual.patterns[name], expected.patterns[name], `${name}: finger model changed`);
  }
  const { rows, matrix, consecutive } = actual.transitions;
  rows.forEach((row, i) => assert.equal(row, expected.transitions.rows[i], `transitions from ${actual.patternNames[i]} changed`));
  assert.equal(matrix, expected.transitions.matrix, "transition matrix changed");
  assert.deepStrictEqual(consecutive, expected.transitions.consecutive, "consecutive transitions changed");
  assert.deepStrictEqual(actual.ui3d, expected.ui3d, "3D page texts (key / register / solfege / clip names) changed");
} catch (error) {
  console.error(hint);
  throw error;
}

console.log(`finger-golden: PASS — ${actual.patternNames.length} fingerings × (fingers, keys, roles, key owners, 3D panel), ${actual.patternNames.length}×${actual.patternNames.length} transitions and the 3D page texts match the frozen contract`);
