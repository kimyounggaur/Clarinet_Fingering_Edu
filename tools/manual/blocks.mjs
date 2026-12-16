// HTML blocks that are generated from the app's data (tables, the fingering chart), used in content/*.html as
//   <!--block:name-->   or   <!--block:name argument-->
// Because they are generated, they can never disagree with the app.
import { KEY_NAME, REGISTER_KO, solfegeName } from "./lib/model.mjs";
import { esc } from "./lib/svg.mjs";
import { miniClarinet } from "./lib/clarinet.mjs";

const FINGER_KO = { LT: "왼손 엄지", L1: "왼손 검지", L2: "왼손 중지", L3: "왼손 약지", L4: "왼손 새끼", R1: "오른손 검지", R2: "오른손 중지", R3: "오른손 약지", R4: "오른손 새끼" };
const chip = (code) => `<span class="fchip${code[0] === "R" ? " r" : ""}">${code}</span>`;
const table = (head, rows, cls = "") => `<div class="tablewrap"><table${cls ? ` class="${cls}"` : ""}><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;

export const APP = "clarinet_solfege_trainer.html";
export const VIEW3D = "clarinet_3d_view.html";

export function makeBlocks(m) {
  const regNotes = (r) => m.DATA.filter((n) => n.register === r);
  const noteLabel = (n) => `${solfegeName(n.primaryName)}${n.enharmonic ? ` / ${solfegeName(n.enharmonic)}` : ""}`;

  return {
    /** All 25 keys: name, who presses it. */
    keyTable() {
      const rows = m.COMPONENTS.map((_, k) => {
        const o = m.owner[k];
        return [`<b>${esc(KEY_NAME[k])}</b>`, o ? `${chip(o)} ${FINGER_KO[o]}` : `<span class="tm">직접 누르는 손가락 없음 (연동)</span>`];
      });
      return table(["키 이름", "누르는 손가락"], rows);
    },

    /** The four registers: range, number of notes. */
    registerTable() {
      const rows = ["chalumeau", "throat", "clarion", "altissimo"].map((r) => {
        const ns = regNotes(r);
        return [`<span class="reg ${r}">${REGISTER_KO[r]}</span>`, `${solfegeName(ns[0].primaryName)} – ${solfegeName(ns.at(-1).primaryName)}`, `${ns[0].primaryName} – ${ns.at(-1).primaryName}`, `${ns.length}음`];
      });
      return table(["음역", "계이름", "음 이름", "음 수"], rows);
    },

    /** The five quiz question banks and how many notes each draws from. */
    bankTable() {
      const midi = (octave, degs, acc) => degs.map((d) => m.midiFromButton(octave, d, acc));
      const all7 = [1, 2, 3, 4, 5, 6, 7];
      const semi = [...m.SEMITONE_DEGREES];
      const low = midi(4, all7, "natural"), high = midi(5, all7, "natural"), semitone = [4, 5].flatMap((o) => midi(o, semi, "sharp"));
      const all24 = [...new Set([...low, ...high, ...semitone])];
      const rows = [
        ["낮은 계이름", "도4 – 시4 (흰 건반 7음)", low.length], ["높은 계이름", "도5 – 시5 (흰 건반 7음)", high.length],
        ["반음", "C4·C5 구간의 ♯ 음 (도♯ 레♯ 파♯ 솔♯ 라♯)", semitone.length], ["전체 24음", "위 세 은행을 합친 도4 – 시5", all24.length],
        ["심화 42음", `${solfegeName(m.DATA[0].primaryName)} – ${solfegeName(m.DATA.at(-1).primaryName)} 전체`, m.DATA.length],
      ];
      return table(["문제 은행", "들어 있는 음", "음 수"], rows.map(([a, b, c]) => [`<b>${a}</b>`, b, `${c}음`]));
    },

    /** Every note with the value that goes after "note=" in a link (open-in-app chips). */
    noteIds() {
      const chips = m.DATA.map((n) => `<li><a href="${APP}#note=${n.id}" aria-label="${esc(noteLabel(n))} (${n.id}) 앱에서 열기"><b>${noteLabel(n)}</b><code>${n.id}</code></a></li>`).join("");
      return `<ul class="idgrid">${chips}</ul>`;
    },

    /** Songs in the melody mode. */
    songTable() {
      return table(["곡", "기본 BPM", "음표 수"], m.SONGS.map((s) => [`<b>${esc(s.title)}</b>`, s.bpm, s.notes.length]));
    },

    /** Digit shortcuts: what each modifier + digit selects (computed with the app's own midiFromButton). */
    shortcutTable() {
      const name = (midi) => {
        const n = m.byMidi.get(midi);
        return n ? `${solfegeName(n.primaryName)}<br><small class="tm">${n.primaryName}</small>` : "–";
      };
      const rows = [1, 2, 3, 4, 5, 6, 7].map((d) => {
        const semi = m.SEMITONE_DEGREES.has(d);
        const sharp = (o) => (semi ? name(m.midiFromButton(o, d, "sharp")) : `<span class="tm">없음</span>`);
        return [`<kbd>${d}</kbd>`, name(m.midiFromButton(4, d, "natural")), name(m.midiFromButton(5, d, "natural")), sharp(4), sharp(5)];
      });
      return table(["숫자", "<kbd>Ctrl</kbd> + 숫자<br>낮은 계이름", "<kbd>Shift</kbd> + 숫자<br>높은 계이름", "<kbd>Alt</kbd> + 숫자<br>반음 (C4 구간)", "<kbd>Alt</kbd> + 숫자<br>반음 (C5 구간)"], rows);
    },

    /** The fingering chart of one register: a card per note, with its alternate next to it. */
    chart(register) {
      const ns = regNotes(register);
      const first = ns[0], last = ns.at(-1);
      const cards = ns.map((n) => {
        const variants = [[false, "기본"], ...(n.alternate ? [[true, "대체"]] : [])];
        const vs = variants.map(([alt, lab]) => {
          const label = `${solfegeName(n.primaryName)} ${lab} 운지`;
          const href = `${APP}#note=${n.id}${alt ? "&amp;alt=1" : ""}`;
          return `<a class="v" href="${href}" aria-label="${label}: 앱에서 열기">${n.alternate ? `<span class="lab">${lab}</span>` : ""}${miniClarinet(m, m.patternOf(n, alt), label).replace("<svg ", '<svg aria-hidden="true" ')}</a>`;
        }).join("");
        return `<div class="cn"><div class="vs">${vs}</div><b>${noteLabel(n)}</b><small>${n.primaryName}${n.enharmonic ? ` · ${n.enharmonic}` : ""}</small></div>`;
      }).join("");
      return `<div class="chart-reg" id="chart-${register}"><h4><span class="reg ${register}">${REGISTER_KO[register]}</span> <small>${solfegeName(first.primaryName)} – ${solfegeName(last.primaryName)} · ${ns.length}음</small></h4><div class="chart-row">${cards}</div></div>`;
    },
  };
}
