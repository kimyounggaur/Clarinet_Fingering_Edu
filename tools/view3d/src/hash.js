// URL hash <-> state (same format as the 2D app, so "3D 보기" and "2D로 돌아가기" keep the selected note).
import { NOTES } from "./data.js";
import { el } from "./dom.js";
import { state } from "./state.js";

const APP_URL = "clarinet_solfege_trainer.html";

export function readHash() {
  const p = new URLSearchParams(location.hash.replace(/^#/, ""));
  const note = NOTES.find((n) => n.id === p.get("note"));
  state.id = note ? note.id : "rest";
  state.alt = Boolean(note?.alternate) && p.get("alt") === "1";
  state.instrument = ["Bb", "A"].includes(p.get("instrument")) ? p.get("instrument") : state.instrument;
}
function hashParams() {
  const p = new URLSearchParams();
  if (state.id !== "rest") p.set("note", state.id);
  if (state.instrument) p.set("instrument", state.instrument);
  if (state.id !== "rest" && state.alt) p.set("alt", "1");
  return p.toString();
}
export function writeHash() {
  const h = hashParams();
  try { history.replaceState(null, "", `${location.pathname}${location.search}${h ? `#${h}` : ""}`); } catch { /* ignore */ }
  el.back.href = `${APP_URL}${h ? `#${h}` : ""}`;
}
