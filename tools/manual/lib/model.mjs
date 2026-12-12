// Everything the manual knows about the app comes from here: the data and rules are read out of
// clarinet_solfege_trainer.html (the same way the tests do), so the manual cannot drift away from the app.
//   - key geometry, notes, registers, songs        -> const COMPONENTS / DATA / REGISTER / SONGS
//   - which finger presses which key               -> the app's finger model (tools/view3d/finger-info.mjs)
//   - what the digit shortcuts select              -> the app's TESTABLE_SHORTCUT_CORE block
import vm from "node:vm";
import { markedCode, readApp, readConst } from "../../../tests/helpers/app-source.mjs";
import { fingerInfo, loadFingerModel } from "../../view3d/finger-info.mjs";
import { KEY_NAME, REGISTER_KO, clipName, keyListName, solfegeName } from "../../view3d/src/fingering.js";

export { KEY_NAME, REGISTER_KO, clipName, keyListName, solfegeName };

/** Which finger "owns" each key (first match in the app's PRIORITY table); keys without an owner only close together with others. */
function keyOwners(appHtml) {
  const text = /const PRIORITY\s*=\s*(?:Object\.freeze\()?(\{[^;]*?\})\)?;/.exec(appHtml);
  if (!text) throw new Error("PRIORITY table not found in the app");
  const priority = vm.runInNewContext(`(${text[1]})`, Object.create(null));
  const owner = {};
  for (const [finger, keys] of Object.entries(priority)) for (const key of keys) owner[key] = owner[key] ?? finger;
  return { owner, priority: JSON.parse(JSON.stringify(priority)) };
}

export function loadModel() {
  const html = readApp();
  const DATA = readConst(html, "DATA");
  const COMPONENTS = readConst(html, "COMPONENTS");
  const ROUND_IDS = new Set(readConst(html, "ROUND_IDS"));
  const HORIZONTAL_IDS = new Set(readConst(html, "HORIZONTAL_IDS"));
  const REGISTER = readConst(html, "REGISTER");
  const SONGS = readConst(html, "SONGS");
  const REST = readConst(html, "REST");
  const STARTS = readConst(html, "STARTS");
  const fingers = loadFingerModel(html);
  const info = fingerInfo(html);
  const { owner, priority } = keyOwners(html);

  const context = vm.createContext({ console });
  context.DATA = DATA;
  context.NOTE_BY_MIDI = new Map(DATA.map((n) => [n.midi, n]));
  vm.runInContext(
    `${markedCode(html, "/* TESTABLE_SHORTCUT_CORE_START */", "/* TESTABLE_SHORTCUT_CORE_END */")}
     globalThis.__sc = { midiFromButton, validCombo, SEMITONE_DEGREES: [...SEMITONE_DEGREES] };`,
    context,
    { filename: "clarinet_solfege_trainer.html#TESTABLE_SHORTCUT_CORE", timeout: 1_000 },
  );
  const sc = context.__sc;

  const byMidi = new Map(DATA.map((n) => [n.midi, n]));
  const byId = new Map(DATA.map((n) => [n.id, n]));
  const center = (k) => {
    const [x, y, w, h] = COMPONENTS[k];
    return [x + w / 2, y + h / 2];
  };
  return {
    html, DATA, COMPONENTS, ROUND_IDS, HORIZONTAL_IDS, REGISTER, SONGS, REST, STARTS,
    fingers, info, owner, priority, byMidi, byId, center,
    midiFromButton: sc.midiFromButton, validCombo: sc.validCombo, SEMITONE_DEGREES: new Set(sc.SEMITONE_DEGREES),
    patternOf: (note, alt = false) => (alt && note.alternate ? note.alternate : note.primary),
    infoOf: (note, alt = false) => info[clipName(note, alt)],
    keyRoles: (pattern) => fingers.keyRoles(pattern),
  };
}
