// Settings (saved in localStorage), the page state, and "what is selected right now".
import { FINGER_INFO, NO_FINGERS, NOTES } from "./data.js";
import { clipName } from "./fingering.js";

const SETTINGS_KEY = "clarinet-3d-view-settings";
const APP_SETTINGS_KEY = "clarinet-fingering-settings";
const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)");

function loadJson(key) {
  try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; }
}
function saveJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked: session only */ }
}
const saved = loadJson(SETTINGS_KEY) || {};
export const state = {
  id: "rest", alt: false, instrument: null,
  speed: ["normal", "slow", "instant"].includes(saved.speed) ? saved.speed : (reduceMotion?.matches ? "instant" : "normal"),
  sleeves: saved.sleeves !== false,
  highlight: saved.highlight !== false,
  view: "front",
};
const appTheme = loadJson(APP_SETTINGS_KEY)?.theme;
if (appTheme === "light" || appTheme === "dark") document.documentElement.dataset.theme = appTheme;

export const currentNote = () => NOTES.find((n) => n.id === state.id) || null;
export const currentInfo = () => FINGER_INFO[clipName(currentNote(), state.alt)] || NO_FINGERS;
export function currentPattern() {
  const note = currentNote();
  return note ? (state.alt && note.alternate ? note.alternate : note.primary) : [];
}
export function persist() { saveJson(SETTINGS_KEY, { speed: state.speed, sleeves: state.sleeves, highlight: state.highlight }); }
