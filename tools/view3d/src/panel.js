// The note picker and the info panel (title, finger chips, linked keys, aria-label).
import { NOTES } from "./data.js";
import { el } from "./dom.js";
import { KEY_NAME, REGISTER_KO, keyListName, solfegeName } from "./fingering.js";
import { currentInfo, currentNote, state } from "./state.js";

/** onSelect(id) is called when a note button is pressed */
export function buildPicker(onSelect) {
  const groups = ["chalumeau", "throat", "clarion", "altissimo"];
  const frag = document.createDocumentFragment();
  const restGroup = document.createElement("div");
  restGroup.className = "note-group";
  restGroup.innerHTML = '<p class="group-title">시작</p>';
  const restRow = document.createElement("div");
  restRow.className = "note-row";
  restRow.append(noteButton("rest", "대기", "손 올려놓기", false, onSelect));
  restGroup.append(restRow);
  frag.append(restGroup);
  for (const g of groups) {
    const box = document.createElement("div");
    box.className = "note-group";
    box.dataset.register = g;
    box.innerHTML = `<p class="group-title">${REGISTER_KO[g]}</p>`;
    const row = document.createElement("div");
    row.className = "note-row";
    for (const n of NOTES.filter((x) => x.register === g)) row.append(noteButton(n.id, solfegeName(n.primaryName), n.primaryName, Boolean(n.alternate), onSelect));
    box.append(row);
    frag.append(box);
  }
  el.picker.append(frag);
}
function noteButton(id, main, sub, hasAlt, onSelect) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "note-btn";
  b.dataset.id = id;
  b.setAttribute("aria-pressed", "false");
  b.innerHTML = `<strong>${main}</strong><span>${sub}</span>${hasAlt ? '<i class="alt-dot" title="대체 운지 있음" aria-hidden="true"></i>' : ""}`;
  if (hasAlt) b.setAttribute("aria-label", `${main} ${sub}, 대체 운지 있음`);
  b.addEventListener("click", () => onSelect(id));
  return b;
}

function noteWords(note) {
  if (!note) return { title: "대기 자세", meta: "손가락을 구멍 위에 가볍게 올려 둔 준비 자세예요.", spoken: "대기 자세" };
  const sol = solfegeName(note.primaryName);
  const enh = note.enharmonic ? ` = ${solfegeName(note.enharmonic)} (${note.enharmonic})` : "";
  return {
    title: `${sol} · ${note.primaryName}`,
    meta: `${REGISTER_KO[note.register]}${enh} · ${state.alt && note.alternate ? "대체" : "기본"} 운지 · 기보음`,
    spoken: `${sol}, ${note.primaryName}, ${state.alt && note.alternate ? "대체" : "기본"} 운지`,
  };
}
export function renderPanel() {
  const note = currentNote();
  const words = noteWords(note);
  el.title.textContent = words.title;
  el.meta.textContent = words.meta;
  el.badge.hidden = !note;
  if (note) { el.badge.dataset.register = note.register; el.badge.textContent = REGISTER_KO[note.register]; }
  const hasAlt = Boolean(note?.alternate);
  el.altBtn.textContent = hasAlt && state.alt ? "대체 운지" : "기본 운지";
  el.altBtn.setAttribute("aria-pressed", String(hasAlt && state.alt));
  el.altBtn.setAttribute("aria-disabled", String(!hasAlt));
  const idx = note ? NOTES.indexOf(note) : -1;
  el.prevBtn.disabled = idx <= 0;
  el.nextBtn.disabled = idx === NOTES.length - 1;
  const { uses, linked } = currentInfo();
  const chips = uses.map((u) => `<li class="chip" data-hand="${u.code[0]}"><b>${u.label}</b> · ${keyListName(u.keys)}</li>`);
  chips.push('<li class="chip support" data-hand="R"><b>오른손 엄지</b> · 엄지받침(지지)</li>');
  el.chips.innerHTML = uses.length ? chips.join("") : '<li class="chip">모든 구멍 열림</li>' + chips[chips.length - 1];
  el.linked.textContent = linked.length ? `함께 닫히는 연동 키: ${linked.map((k) => KEY_NAME[k]).join(", ")}` : "";
  for (const b of el.picker.querySelectorAll(".note-btn")) b.setAttribute("aria-pressed", String(b.dataset.id === state.id));
  const fingerText = uses.length ? uses.map((u) => `${u.label} ${keyListName(u.keys)}`).join(", ") : "모든 구멍 열림";
  el.canvas.setAttribute("aria-label", `클라리넷과 양손 3D 화면. ${words.spoken}. ${fingerText}.`);
  return { words, fingerText };
}
