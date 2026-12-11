// What the 3D page shows about each fingering (which finger presses which keys, which keys only close together
// with another one) is NOT defined here: it is derived from the 2D trainer's finger model
// (PRIORITY, MULTI_PRESS, ... in clarinet_solfege_trainer.html), so the two pages cannot drift apart.
//
// build.mjs embeds the result in clarinet_3d_view.html (<script id="fingerData">);
// tests/view3d.mjs checks that the embedded table is up to date (i.e. `npm run build` was run after a change).
import vm from "node:vm";
import { markedCode, readConst } from "../../tests/helpers/app-source.mjs";
import { clipName } from "./src/fingering.js";

const plain = (value) => JSON.parse(JSON.stringify(value));

/** Runs the trainer's finger model (the TESTABLE_FINGER_CORE block) in a sandbox. */
export function loadFingerModel(appHtml) {
  const context = vm.createContext({ COMPONENTS: readConst(appHtml, "COMPONENTS") });
  vm.runInContext(
    `${markedCode(appHtml, "/* TESTABLE_FINGER_CORE_START */", "/* TESTABLE_FINGER_CORE_END */")}
     globalThis.__model = { FINGER_LABELS, MULTI_PRESS, activeFingers, fingerStateMap, keyRoles };`,
    context,
    { filename: "clarinet_solfege_trainer.html#TESTABLE_FINGER_CORE", timeout: 1_000 },
  );
  return context.__model;
}

/**
 * { [clip name]: { uses: [{ code, label, keys }], linked: [key ids] } } for every fingering of every note.
 * uses   = every finger that presses something, with the keys it presses (a finger that presses two keys
 *          at once, e.g. the left thumb on hole + register key, lists both)
 * linked = keys of the fingering that close together with another key without a finger of their own
 */
export function fingerInfo(appHtml) {
  const model = loadFingerModel(appHtml);
  const info = {};
  for (const note of readConst(appHtml, "DATA")) {
    for (const [useAlternate, pattern] of [[false, note.primary], [true, note.alternate]]) {
      if (!pattern) continue;
      const states = model.fingerStateMap(pattern);
      const uses = model.activeFingers(pattern).map((code) => {
        const together = model.MULTI_PRESS[code];
        const key = states[code].key;
        return { code, label: model.FINGER_LABELS[code], keys: together?.includes(key) ? together.filter((k) => pattern.includes(k)) : [key] };
      });
      const linked = [...model.keyRoles(pattern)].filter(([, role]) => role === "linked").map(([k]) => k);
      info[clipName(note, useAlternate)] = plain({ uses, linked });
    }
  }
  return info;
}
