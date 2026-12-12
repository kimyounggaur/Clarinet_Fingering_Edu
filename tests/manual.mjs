// Checks the online manual (clarinet_manual.html, built by tools/manual/build.mjs):
// - the committed page is exactly what the build produces now (nobody edits the output by hand, nobody forgets to rebuild)
// - it is one self-contained page: no remote resources, within the size budget, every figure is an accessible svg
// - ids are unique, every in-page #link has a target, headings and the table of contents agree
// - every link into the app (2D trainer, 3D page) is a state the app accepts
// - the numbers and rules the manual's own text relies on are still the app's (data counts, 12th rule, shortcuts,
//   transposition, quiz banks, songs): if one of these fails, the app changed — update tools/manual/content/ and this test
// - both headers carry the manual button, the print handler opens folded answers, no song lyrics are quoted
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { buildManual } from "../tools/manual/build.mjs";
import { loadModel } from "../tools/manual/lib/model.mjs";
import { functionSource, markedCode, readApp, readConst } from "./helpers/app-source.mjs";

const root = new URL("../", import.meta.url);
const read = (rel) => fs.readFileSync(new URL(rel, root), "utf8");
const manualUrl = new URL("clarinet_manual.html", root);
assert(fs.existsSync(manualUrl), "clarinet_manual.html is missing (run: node tools/manual/build.mjs)");
const page = fs.readFileSync(manualUrl, "utf8");

// --- the committed page is the build result
const { html: fresh, figureCount, figures } = buildManual();
assert.equal(page, fresh, "clarinet_manual.html is out of date (run: node tools/manual/build.mjs)");

// --- budget and self-containment
assert(Buffer.byteLength(page) <= 1024 * 1024, "manual exceeds 1 MiB");
assert.doesNotMatch(page, /\b(?:src|href|action|poster|data)\s*=\s*["']?(?:https?:)?\/\//i, "manual must not load or link remote resources");
assert.doesNotMatch(page, /url\(\s*["']?(?:https?:)?\/\//i, "manual CSS must not load remote resources");
assert.doesNotMatch(page, /@import\b/, "manual CSS must not @import");
assert.doesNotMatch(page, /<script\b[^>]*\bsrc\s*=/i, "manual scripts must be inline");
assert.doesNotMatch(page, /<(?:iframe|object|embed|img)\b/i, "manual has no iframe/object/embed/img (figures are inline svg)");
const visibleText = page.replace(/<script\b[\s\S]*?<\/script>/g, "").replace(/<style\b[\s\S]*?<\/style>/g, "");
assert.doesNotMatch(visibleText, /\{\{|\[object Object\]|\bundefined\b|\bNaN\b|TODO/, "leftover placeholder or debug text in the manual");
assert.match(page, /<html lang="ko">/);

// --- figures: numbered 1..N in order, each an accessible svg with a caption
assert(figureCount >= 40, `expected a richly illustrated manual (got ${figureCount} figures)`);
const figureTags = [...page.matchAll(/<figure class="fig[^"]*" id="fig-([\w-]+)">([\s\S]*?)<\/figure>/g)];
assert.equal(figureTags.length, figureCount, "figure count in the page");
assert.deepStrictEqual(figureTags.map((f) => f[1]).sort(), [...figures].sort(), "every defined figure is placed exactly once");
figureTags.forEach(([, id, inner], i) => {
  assert.match(inner, /<svg\b[^>]*\brole="img"[^>]*\baria-labelledby="f-[\w-]+-t f-[\w-]+-d"/, `fig ${id}: svg needs role=img and aria-labelledby`);
  assert.match(inner, /<title id="f-[\w-]+-t">[^<]+<\/title><desc id="f-[\w-]+-d">[^<]+<\/desc>/, `fig ${id}: svg needs a title and a description`);
  assert.match(inner, new RegExp(`<figcaption><span class="fig-no">그림 ${i + 1}</span>`), `fig ${id}: caption number should be ${i + 1}`);
  assert.match(inner, /class="zoom-btn"[^>]*aria-label="그림 \d+ 크게 보기"/, `fig ${id}: zoom button`);
});

// --- ids and in-page links
const ids = [...page.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
assert.deepStrictEqual([...new Set(dup)], [], "duplicate ids");
const idSet = new Set(ids);
const inPage = [...page.matchAll(/\b(?:xlink:)?href="#([^"]+)"/g)].map((m) => m[1]);
const missing = [...new Set(inPage.filter((id) => !idSet.has(id)))];
assert.deepStrictEqual(missing, [], `links to ids that do not exist: ${missing.join(", ")}`);
const mainHtml = page.slice(page.indexOf("<main"), page.indexOf("</main>"));
const h2 = [...mainHtml.matchAll(/<h2 id="([^"]+)"/g)].map((m) => m[1]);
assert(h2.length >= 13, "chapters + intro");
const tocLinks = new Set([...page.matchAll(/<nav class="toc"[\s\S]*?<\/nav>/g)].flatMap((nav) => [...nav[0].matchAll(/href="#([^"]+)"/g)].map((m) => m[1])));
for (const id of [...h2, ...[...mainHtml.matchAll(/<h3 id="([^"]+)"/g)].map((m) => m[1])]) assert(tocLinks.has(id), `heading #${id} is missing from the table of contents`);

// --- the app, as the manual's text sees it
const app = readApp();
const model = loadModel();
const { DATA, byId, SONGS } = model;
const learning = vm.createContext({ console });
vm.runInContext(markedCode(app, "/* TESTABLE_SHORTCUT_CORE_START */", "/* TESTABLE_SHORTCUT_CORE_END */"), learning, { timeout: 1000 });
learning.DATA = DATA;
learning.NOTE_BY_MIDI = new Map(DATA.map((n) => [n.midi, n]));
vm.runInContext(`${markedCode(app, "/* TESTABLE_LEARNING_CORE_START */", "/* TESTABLE_LEARNING_CORE_END */")}\nglobalThis.__core = { bankMidis, SONGS };`, learning, { timeout: 1000 });
const bankIds = [...app.matchAll(/<select id="quizBank">([\s\S]*?)<\/select>/g)][0][1].match(/value="([\w-]+)"/g).map((s) => s.slice(7, -1));
assert.deepStrictEqual(bankIds, ["low", "high", "semitone", "all24", "all42"], "quiz banks in the app");
const songIds = SONGS.map((s) => s.id);

// every link into the app is a state the app accepts
const appLinks = [...page.matchAll(/href="(clarinet_(?:solfege_trainer|3d_view)\.html)(#[^"]*)?"/g)].map((m) => ({ file: m[1], hash: (m[2] || "").replace(/&amp;/g, "&").slice(1) }));
assert(appLinks.length >= 100, "the manual should link into the app often");
const linkedNotes = new Set();
for (const { file, hash } of appLinks) {
  const p = new URLSearchParams(hash);
  const where = `${file}#${hash}`;
  for (const key of p.keys()) assert(["note", "alt", "instrument", "mode", "bank", "song"].includes(key), `${where}: unknown parameter ${key}`);
  if (file === "clarinet_3d_view.html") assert(![...p.keys()].some((k) => ["mode", "bank", "song"].includes(k)), `${where}: 3D page only reads note/alt/instrument`);
  if (p.has("note")) {
    const note = byId.get(p.get("note"));
    assert(note, `${where}: unknown note id`);
    linkedNotes.add(note.id);
    if (p.has("alt")) assert.equal(p.get("alt"), "1", `${where}: alt must be 1`), assert(note.alternate, `${where}: ${note.id} has no alternate fingering`);
  } else assert(!p.has("alt"), `${where}: alt without a note`);
  if (p.has("instrument")) assert(["Bb", "A"].includes(p.get("instrument")), `${where}: instrument`);
  if (p.get("mode") === "quiz") assert(bankIds.includes(p.get("bank")), `${where}: unknown quiz bank`);
  else if (p.get("mode") === "melody") assert(songIds.includes(p.get("song")), `${where}: unknown song`);
  else if (p.has("mode")) assert.fail(`${where}: unknown mode`);
}
assert.deepStrictEqual([...DATA.map((n) => n.id)].filter((id) => !linkedNotes.has(id)), [], "every note id should be reachable from the manual (the note list in chapter 10)");

// facts the hand-written text depends on
assert.equal(DATA.length, 42, "notes");
assert.equal(DATA[0].primaryName + "/" + DATA.at(-1).primaryName, "E3/A6", "range E3–A6 (미3–라6)");
assert.equal(DATA.filter((n) => n.alternate).length, 19, "notes with an alternate fingering");
assert.equal(DATA.length + 19, 61, "fingerings");
assert.equal(model.COMPONENTS.length, 25, "keys");
const perRegister = Object.fromEntries(["chalumeau", "throat", "clarion", "altissimo"].map((r) => [r, DATA.filter((n) => n.register === r).length]));
assert.deepStrictEqual(perRegister, { chalumeau: 15, throat: 4, clarion: 14, altissimo: 9 }, "notes per register");
assert.deepStrictEqual(songIds, ["airplane", "little-star", "butterfly"], "songs");
assert.deepStrictEqual(SONGS.map((s) => [s.notes.length, s.bpm]), [[26, 100], [42, 92], [53, 96]], "song lengths and tempi");
const banks = Object.fromEntries(bankIds.map((b) => [b, learning.__core.bankMidis(b).length]));
assert.deepStrictEqual(banks, { low: 7, high: 7, semitone: 10, all24: 24, all42: 42 }, "quiz bank sizes");
// the 12th rule of chapter 2: a clarion note = the chalumeau note a twelfth (19 semitones) below + the register key (key 1)
const clarion = DATA.filter((n) => n.register === "clarion");
for (const n of clarion) {
  const below = model.byMidi.get(n.midi - 19);
  assert(below && ["chalumeau", "throat"].includes(below.register), `${n.id}: twelfth below`);
  assert.deepStrictEqual([...n.primary].sort((a, b) => a - b), [...below.primary, 1].sort((a, b) => a - b), `${n.id}: clarion = twelfth below + register key`);
  assert(!below.primary.includes(1), `${n.id}: the note below must not already use the register key`);
}
// digit shortcuts: the manual's shortcut table is generated from midiFromButton; pin the edges the text states
const mfb = model.midiFromButton;
assert.deepStrictEqual([1, 2, 3, 4, 5, 6, 7].map((d) => mfb(4, d, "natural")), [60, 62, 64, 65, 67, 69, 71], "Ctrl+digit = low C4 scale");
assert.deepStrictEqual([1, 2, 3, 4, 5, 6, 7].map((d) => mfb(5, d, "natural")), [72, 74, 76, 77, 79, 81, 83], "Shift+digit = high C5 scale");
assert.deepStrictEqual([...model.SEMITONE_DEGREES].sort(), [1, 2, 4, 5, 6], "Alt+digit works on 1 2 4 5 6 only (3 and 7 have no sharp)");
// sounding pitch: B♭ −2, A −3, written pitch when 'soundWritten'
const sounding = vm.runInNewContext(`${functionSource(app, "soundingMidiForAudio")}; [soundingMidiForAudio(60, "Bb"), soundingMidiForAudio(60, "A"), soundingMidiForAudio(60, "Bb", true), soundingMidiForAudio(60, "A", true)]`, Object.create(null));
assert.deepStrictEqual([...sounding], [58, 57, 60, 60], "sounding pitch: B♭ −2, A −3, written when 'soundWritten'");
// storage keys named in chapter 10
for (const key of ["clarinet-fingering-settings", "clarinet-fingering-progress"]) assert(app.includes(`"${key}"`), `app storage key ${key}`);
assert(read("clarinet_3d_view.html").includes("clarinet-3d-view-settings"), "3D storage key");
for (const key of ["clarinet-fingering-settings", "clarinet-fingering-progress", "clarinet-3d-view-settings"]) assert(page.includes(key), `manual names the storage key ${key}`);
// the app sends nothing anywhere (chapter 10 says so)
assert.doesNotMatch(app, /\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|getUserMedia|indexedDB|sessionStorage|document\.cookie/, "the manual says the 2D app sends nothing and stores only in localStorage");

// --- the header buttons
const trainer = read("clarinet_solfege_trainer.html");
const view3d = read("clarinet_3d_view.html");
const view3dSource = read("tools/view3d/page.html");
for (const [name, html] of [["2D trainer", trainer], ["3D page", view3d], ["3D page source", view3dSource]]) {
  assert.equal((html.match(/id="manualLink"/g) || []).length, 1, `${name}: exactly one manual button`);
  assert.match(html, /<a\b[^>]*\bid="manualLink"[^>]*\bhref="clarinet_manual\.html"[^>]*\btarget="_blank"[^>]*\brel="noopener"/, `${name}: manual button opens clarinet_manual.html in a new tab`);
}
assert.match(page, /<header class="top">[\s\S]*?href="clarinet_solfege_trainer\.html"[\s\S]*?href="clarinet_3d_view\.html"[\s\S]*?<\/header>/, "manual header links back to both screens");

// --- printing: folded answers and tables are opened for the printout, then folded again
assert.match(page, /addEventListener\("beforeprint"[\s\S]*?\.open\s*=\s*true[\s\S]*?addEventListener\("afterprint"[\s\S]*?\.open\s*=\s*false/, "print handler opens folded <details> and restores them");

// --- no song lyrics (the app's songs are number notation only); titles are fine
for (const phrase of ["떴다 떴다", "아름답게 비치네", "나비야 나비야", "이리 날아오너라"]) assert(!page.includes(phrase), `lyrics must not be quoted: ${phrase}`);

// --- every figure photo in tools/manual/assets is used by the page
const photoIndex = JSON.parse(read("tools/manual/assets/index.json")).images;
for (const name of Object.keys(photoIndex)) {
  assert(fs.existsSync(new URL(`tools/manual/assets/${name}.webp`, root)), `asset file ${name}.webp`);
  assert(page.includes(`id="ph-${name}"`), `asset ${name} is listed but not used by any figure`);
}
const files = fs.readdirSync(new URL("tools/manual/assets/", root)).filter((f) => f.endsWith(".webp")).map((f) => f.slice(0, -5)).sort();
assert.deepStrictEqual(files, Object.keys(photoIndex).sort(), "assets/ and assets/index.json list the same photos");

console.log(`PASS manual: ${figureCount} figures, ${appLinks.length} app links, ${(Buffer.byteLength(page) / 1024).toFixed(0)} KiB, build is up to date`);
