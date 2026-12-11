// What the user can do: select a note or an alternate fingering, step through the notes, change view / speed / toggles.
import { NOTES } from "./data.js";
import { $, announce, el } from "./dom.js";
import { clipName } from "./fingering.js";
import { readHash, writeHash } from "./hash.js";
import { applySleeves, refreshHighlight, showFingering } from "./model.js";
import { renderPanel } from "./panel.js";
import { setView } from "./scene.js";
import { currentNote, persist, state } from "./state.js";

const sleeveBtn = $("sleeveBtn"), keyBtn = $("keyBtn");

/** Shows the current note everywhere: info panel, URL hash, model pose and key colours. */
export function applyNote(instant = false) {
  const note = currentNote();
  const name = clipName(note, state.alt);
  const { words, fingerText } = renderPanel();
  writeHash();
  if (showFingering(name, instant) === null) return;
  if (!instant) announce(`${words.spoken}. ${fingerText}`);
}
export function selectNote(id) {
  if (id !== state.id) state.alt = false;
  state.id = id;
  applyNote();
}
function step(delta) {
  const note = currentNote();
  const idx = note ? NOTES.indexOf(note) : -1;
  const next = Math.min(Math.max(idx + delta, 0), NOTES.length - 1);
  if (!note && delta < 0) return;
  selectNote(NOTES[next].id);
}
export function syncToggles() {
  sleeveBtn.setAttribute("aria-pressed", String(state.sleeves)); sleeveBtn.textContent = state.sleeves ? "소매 보임" : "소매 숨김";
  keyBtn.setAttribute("aria-pressed", String(state.highlight)); keyBtn.textContent = state.highlight ? "누른 키 강조 켬" : "누른 키 강조 끔";
}

/** Connects the buttons, the arrow keys and the URL hash to the functions above. */
export function bindControls() {
  el.prevBtn.addEventListener("click", () => step(-1));
  el.nextBtn.addEventListener("click", () => step(1));
  el.altBtn.addEventListener("click", () => {
    const note = currentNote();
    if (!note?.alternate) { announce("이 음은 대체 운지가 없어요"); return; }
    state.alt = !state.alt;
    applyNote();
  });
  for (const b of document.querySelectorAll("[data-view]")) b.addEventListener("click", () => setView(b.dataset.view));
  for (const b of document.querySelectorAll("[data-speed]")) {
    b.setAttribute("aria-pressed", String(b.dataset.speed === state.speed));
    b.addEventListener("click", () => {
      state.speed = b.dataset.speed;
      for (const x of document.querySelectorAll("[data-speed]")) x.setAttribute("aria-pressed", String(x === b));
      persist();
    });
  }
  sleeveBtn.addEventListener("click", () => { state.sleeves = !state.sleeves; syncToggles(); applySleeves(); persist(); });
  keyBtn.addEventListener("click", () => {
    state.highlight = !state.highlight; syncToggles(); persist();
    refreshHighlight();
  });
  window.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.("input,select,textarea,[contenteditable]")) return;
    if (e.key === "ArrowRight") { e.preventDefault(); step(1); } else if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
  });
  window.addEventListener("hashchange", () => { readHash(); applyNote(); });
}
