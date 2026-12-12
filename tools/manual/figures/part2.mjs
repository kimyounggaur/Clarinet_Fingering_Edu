// Figures for the practice chapters: free play (3), quiz (4) and melody (5).
import { clarinet, place, toScreen } from "../lib/clarinet.mjs";
import { KEY_NAME, REGISTER_KO, solfegeName } from "../lib/model.mjs";
import { arrow, badge, circle, line, path, rect, text } from "../lib/svg.mjs";
import { chip, keypad, regBadge } from "../lib/ui.mjs";

const SOL = ["도", "레", "미", "파", "솔", "라", "시"];
const solfegeNameOfRegister = (r) => REGISTER_KO[r];
const ACC_MARK = { flat: "♭", natural: "♮", sharp: "♯" };

export default function part2(m) {
  const F = {};
  const note = (id) => m.byId.get(id);
  /** The app's default label ("계이름+영문"): 파♯4 · F♯4 */
  const both = (n) => `${solfegeName(n.primaryName)} · ${n.primaryName}`;
  const noteByButton = (oct, d, acc) => m.byMidi.get(m.midiFromButton(oct, d, acc));
  /** Finger chips like the app's info card, wrapped into rows of at most maxW. */
  const fingerChips = (info, x, y, maxW) => {
    let cx = x, cy = y, out = "";
    for (const u of info.uses) {
      const c = chip(cx, cy, `${u.code} · ${u.label}`, { right: u.code[0] === "R" });
      if (cx + c.w > x + maxW && cx > x) { cx = x; cy += 25; }
      const c2 = chip(cx, cy, `${u.code} · ${u.label}`, { right: u.code[0] === "R" });
      out += c2.svg;
      cx += c2.w + 5;
    }
    return { svg: out, bottom: cy + 20 };
  };

  /* ───────────── 음 만들기 공식 ───────────── */
  {
    const tile = (x, w, big, sub, cap) => rect(x, 12, w, 104, { rx: 14, c: "pn" })
      + text(x + w / 2, sub ? 62 : 72, big, { anchor: "middle", c: "t30 tb" }) + (sub ? text(x + w / 2, 90, sub, { anchor: "middle", c: "t14 tb tm" }) : "")
      + text(x + w / 2, 138, cap, { anchor: "middle", c: "t12 tb ta" });
    const op = (x, s) => text(x, 78, s, { anchor: "middle", c: "t24 tb tm" });
    const result = note("Fs4");
    const ex = [[3, 3, "natural", "가장 낮은 음"], [6, 6, "natural", "가장 높은 음"], [5, 2, "flat", "이름은 달라도 같은 소리"]];
    let rows = "";
    ex.forEach(([o, d, a, cap], i) => {
      const n = noteByButton(o, d, a);
      const y = 158 + i * 34;
      rows += rect(8, y, 424, 28, { rx: 9, c: "pn2" })
        + text(18, y + 19, `옥타브 ${o} + ${ACC_MARK[a]} + ${d}(${SOL[d - 1]})`, { c: "t12 tb" })
        + text(190, y + 19, "→", { c: "t13 tb tm" })
        + text(212, y + 19, both(n), { c: "t12 tb ta" })
        + text(424, y + 19, cap, { anchor: "end", c: "t11 tm" });
    });
    F["note-formula"] = {
      title: "음 만들기: 옥타브 + 변화표 + 숫자", vb: [440, 266], cls: "narrow",
      desc: "옥타브 4, 변화표 샵, 숫자 4(파)를 더하면 파샵4가 되는 공식과 다른 세 가지 조합 예시",
      body: tile(8, 78, "4", "", "옥타브") + op(98, "+") + tile(110, 78, "♯", "", "변화표") + op(200, "+") + tile(212, 78, "4", "파", "숫자(계이름)")
        + op(302, "=") + rect(314, 12, 118, 104, { rx: 14, c: "pn3" }) + text(373, 66, "파♯4", { anchor: "middle", c: "t24 tb" }) + text(373, 90, "F♯4", { anchor: "middle", c: "t15 tb tm" })
        + text(373, 138, "결과", { anchor: "middle", c: "t12 tb ta" })
        + rows,
      caption: "앱의 음은 ‘옥타브 + 변화표 + 숫자’ 세 가지로 정해져요. 숫자 1~7은 도·레·미·파·솔·라·시입니다.",
    };
  }

  /* ───────────── 만들 수 있는 음 표 ───────────── */
  {
    const x0 = 64, y0 = 36, cw = 104, rh = 31;
    let out = text(8, 20, "옥타브 4 에서 숫자 × 변화표", { c: "t13 tb" });
    ["flat", "natural", "sharp"].forEach((a, ci) => {
      out += rect(x0 + ci * cw, y0, cw - 6, 26, { rx: 8, c: "pn3" }) + text(x0 + ci * cw + (cw - 6) / 2, y0 + 18, ACC_MARK[a], { anchor: "middle", c: "t16 tb ta" });
    });
    for (let d = 1; d <= 7; d++) {
      const y = y0 + 32 + (d - 1) * rh;
      out += rect(8, y, 50, rh - 5, { rx: 8, c: "pn2" }) + text(33, y + 17, `${d} ${SOL[d - 1]}`, { anchor: "middle", c: "t12 tb" });
      ["flat", "natural", "sharp"].forEach((a, ci) => {
        const ok = m.validCombo(4, d, a);
        const n = noteByButton(4, d, a);
        const x = x0 + ci * cw;
        if (ok) out += rect(x, y, cw - 6, rh - 5, { rx: 8, c: `pl${a === "natural" ? "" : " okp"}` }) + text(x + (cw - 6) / 2, y + 17, both(n), { anchor: "middle", c: "t12 tb" });
        else out += rect(x, y, cw - 6, rh - 5, { rx: 8, c: "pl badp", "stroke-dasharray": "4 3" }) + text(x + (cw - 6) / 2, y + 17, "✕ 없음", { anchor: "middle", c: "t12 tb tbad" });
      });
    }
    const bx = x0 + 3 * cw + 6, ry = (i) => y0 + 32 + i * rh + 11;
    out += [2, 6].map((i) => badge(1, bx, ry(i))).join("") + [0, 3].map((i) => badge(2, bx, ry(i))).join("") + [1, 4, 5].map((i) => badge(3, bx, ry(i))).join("");
    F["valid-combos"] = {
      title: "숫자와 변화표로 만들 수 있는 음", vb: [440, 292],
      desc: "옥타브 4에서 숫자 1부터 7과 변화표 플랫, 제자리, 샵을 조합했을 때 만들어지는 음과, 만들어지지 않는 조합(미샵, 시샵, 도플랫, 파플랫)",
      body: out,
      notes: [
        [1, "♯가 안 되는 숫자", "미(3)와 시(7). 미♯은 파, 시♯은 도와 같은 높이라서 따로 만들지 않아요."],
        [2, "♭이 안 되는 숫자", "도(1)와 파(4). 도♭은 시, 파♭은 미와 같은 높이라서 따로 만들지 않아요."],
        [3, "같은 음이 두 칸에 나와요", "예) 도♯4는 ‘1+♯’로도, ‘2+♭’로도 만들 수 있어요. 어느 쪽이든 같은 음·같은 운지입니다."],
      ],
      caption: "초록 칸 = 변화표를 붙여 만든 음, 점선 ✕ = 앱에 없는 조합. 옥타브 3은 미3(E3)부터, 옥타브 6은 라6(A6)까지만 있어요.",
    };
  }

  /* ───────────── 읽는 법: 직접·연동·열림 ───────────── */
  {
    const n = note("Cs4"), info = m.infoOf(n, false), roles = m.keyRoles(m.patternOf(n, false));
    const direct = 11, openKey = 17;
    const linkedKey = [...roles].find(([, r]) => r === "linked")[0];
    if (roles.get(direct) !== "direct" || roles.has(openKey)) throw new Error("read-fingering: unexpected roles for C♯4");
    const s = 3.1, tx = 330, ty = 78;
    const at = (k) => { const [cx, cy] = m.center(k); return toScreen(cx, cy, tx, ty, s); };
    const [dx, dy] = at(direct), [lx, ly] = at(linkedKey), [ox, oy] = at(openKey);
    const chips = fingerChips(info, 18, 116, 188);
    const infoCard = rect(8, 12, 206, 190, { rx: 14, c: "pn" }) + regBadge(18, 22, n.register, n.registerKo)
      + text(18, 66, both(n), { c: "t18 tb" })
      + text(18, 86, `${n.registerKo} · = ${solfegeName(n.enharmonic)} (${n.enharmonic})`, { c: "t11 tm" })
      + text(18, 102, "기본 운지", { c: "t11 tm" });
    const scene = rect(224, 12, 208, 324, { rx: 14, c: "pn2" }) + place(clarinet(m, m.patternOf(n, false)), tx, ty, s);
    const legend = rect(8, 212, 206, 92, { rx: 12, c: "pn2" })
      + rect(20, 225, 22, 14, { rx: 5, c: "kp" }) + text(50, 237, "직접 누름", { c: "t12 tb" })
      + rect(20, 249, 22, 14, { rx: 5, c: "kp kl" }) + text(50, 261, "연동 키", { c: "t12 tb" })
      + rect(20, 273, 22, 14, { rx: 5, c: "ko" }) + text(50, 285, "열림", { c: "t12 tb" });
    F["read-fingering"] = {
      title: "운지 그림 읽는 법", vb: [440, 348],
      desc: `${both(n)}의 운지 화면. 빨간 키는 직접 누름, 연한 점선 키는 연동, 흰 키는 열림. 왼쪽에는 음 정보 카드와 손가락 칩이 있다.`,
      body: infoCard + chips.svg + legend + scene
        + path(`M${dx - 6} ${dy - 4}L276 112`, { c: "lnd" }) + badge(1, 268, 108)
        + path(`M${lx + 12} ${ly + 3}L396 ${ly + 12}`, { c: "lnd" }) + badge(2, 404, ly + 13)
        + path(`M${ox + 8} ${oy}L396 ${oy}`, { c: "lnd" }) + badge(3, 404, oy)
        + badge(4, 196, 102)
        + circle(dx, dy, 2.6, { c: "fillred" }) + circle(lx, ly + 3, 2.6, { c: "fillacc" }) + circle(ox, oy, 2.6, { c: "fillmuted" }),
      notes: [
        [1, "직접 누름 (빨강)", `손가락으로 직접 누르거나 막는 키예요. 여기서는 <b>${KEY_NAME[direct]}</b>.`],
        [2, "연동 키 (연한 빨강 · 점선)", `손가락이 따로 누르지 않아도 함께 닫히는 키예요. 여기서는 <b>${KEY_NAME[linkedKey]}</b>가 ${KEY_NAME[direct]}와 같이 닫혀요.`],
        [3, "열림 (흰색)", "아무도 누르지 않은 구멍·키. 구멍이 열려 있다는 뜻이에요."],
        [4, "손가락 칩", "이 음에 쓰는 손가락 목록. L = 왼손, R = 오른손, 숫자 1은 검지 … 4는 새끼, T는 엄지예요."],
      ],
      caption: `예) ${both(n)}의 기본 운지. 손가락 ${info.uses.length}개를 쓰고, 키 ${m.COMPONENTS.length}개 가운데 ${m.COMPONENTS.length - roles.size}개는 열려 있어요.`,
    };
  }

  /* ───────────── 대체 운지 비교 ───────────── */
  {
    const n = note("Ds4");
    const pri = m.patternOf(n, false), alt = m.patternOf(n, true);
    const priSet = new Set(pri), altSet = new Set(alt);
    const diff = [...new Set([...pri, ...alt])].filter((k) => priSet.has(k) !== altSet.has(k));
    const s = 1.95;
    // the finger chips wrap into rows (D♯4's default fingering needs three), so the panels are as tall as the longer list needs
    const chipsFor = (x, onAlt) => fingerChips(m.infoOf(n, onAlt), x + 12, 262, 184);
    const panelH = Math.max(318, chipsFor(8, false).bottom + 14 - 8, chipsFor(226, true).bottom + 14 - 8);
    const panel = (x, pat, tog, onAlt) => {
      const tx = x + 103, ty = 86, patSet = new Set(pat);
      let out = rect(x, 8, 206, panelH, { rx: 14, c: "pn" })
        + rect(x + 42, 18, 122, 26, { rx: 9, c: onAlt ? "pl on" : "pl" }) + text(x + 103, 36, tog, { anchor: "middle", c: `t12 tb${onAlt ? " tw" : ""}` })
        + place(clarinet(m, pat), tx, ty, s);
      for (const k of diff) {
        const [cx, cy] = m.center(k);
        const [sx, sy] = toScreen(cx, cy, tx, ty, s);
        out += circle(sx, sy, 11, { c: patSet.has(k) ? "hl" : "hla" });
      }
      return out + chipsFor(x, onAlt).svg;
    };
    F["alt-compare"] = {
      title: "기본 운지와 대체 운지 비교", vb: [440, panelH + 16],
      desc: `${both(n)}의 기본 운지와 대체 운지를 나란히 놓고, 서로 다른 키를 점선 동그라미로 표시한 그림`,
      body: panel(8, pri, "기본 운지", false) + panel(226, alt, "대체 운지", true) + text(220, 168, "⇄", { anchor: "middle", c: "t16 tb ta" }),
      caption: `${both(n)} — 왼쪽은 기본 운지, 오른쪽은 대체 운지예요. 빨간 점선 = 그 운지에서 누르는 키, 청록 점선 = 상대 운지에서만 누르는 키(여기서는 열려 있음).`,
    };
  }

  /* ───────────── 같은 소리, 다른 이름 ───────────── */
  {
    const n = note("Fs4");
    const wkw = 50, kx0 = 12, ky = 64, kh = 112;
    let out = "";
    ["파", "솔", "라", "시"].forEach((sol, i) => { out += rect(kx0 + i * wkw, ky, wkw, kh, { rx: 4, c: "wk" }) + text(kx0 + i * wkw + wkw / 2, ky + kh - 10, `${sol}4`, { anchor: "middle", c: "t12 tb tkey" }); });
    [[0, "파♯", "솔♭"], [1, "솔♯", "라♭"], [2, "라♯", "시♭"]].forEach(([i, a, b]) => {
      const x = kx0 + (i + 1) * wkw - 15;
      out += rect(x, ky, 30, 70, { rx: 3, c: i === 0 ? "bkey rg-chalumeau" : "bkey" })
        + text(x + 15, ky - 26, a, { anchor: "middle", c: `t13 tb${i === 0 ? " ta" : " tm"}` }) + text(x + 15, ky - 8, b, { anchor: "middle", c: `t13 tb${i === 0 ? " tr" : " tm"}` });
    });
    out += circle(kx0 + wkw, ky + 35, 22, { c: "hla" });
    out += rect(12, 196, 98, 28, { rx: 10, c: "pl" }) + text(61, 214, "숫자 4 + ♯", { anchor: "middle", c: "t12 tb ta" })
      + text(122, 214, "=", { anchor: "middle", c: "t16 tb tm" })
      + rect(134, 196, 98, 28, { rx: 10, c: "pl" }) + text(183, 214, "숫자 5 + ♭", { anchor: "middle", c: "t12 tb tr" })
      + text(112, 242, "둘 다 같은 검은 건반", { anchor: "middle", c: "t11 tm" });
    out += arrow(`M${kx0 + 4 * wkw + 10} 124H252`, "a")
      + rect(262, 12, 170, 232, { rx: 14, c: "pn3" }) + place(clarinet(m, n.primary), 310, 54, 1.75)
      + text(384, 62, "같은 운지", { anchor: "middle", c: "t13 tb ta" }) + text(384, 86, "L1", { anchor: "middle", c: "t18 tb" }) + text(384, 104, "왼손 검지", { anchor: "middle", c: "t11 tm" })
      + text(384, 144, both(n), { anchor: "middle", c: "t12 tb" }) + text(384, 162, `= ${solfegeName(n.enharmonic)} · ${n.enharmonic}`, { anchor: "middle", c: "t12 tb tr" })
      + text(384, 200, "이름이 둘이어도", { anchor: "middle", c: "t11 tm" }) + text(384, 216, "소리와 운지는 하나", { anchor: "middle", c: "t11 tm" });
    F.enharmonic = {
      title: "같은 소리, 다른 이름 (이명동음)", vb: [440, 256], cls: "narrow",
      desc: "건반의 검은 건반 하나에 파샵과 솔플랫 두 이름이 있고, 둘 다 같은 운지를 쓴다는 것을 보여주는 그림",
      body: out,
      caption: "검은 건반 하나에 이름이 둘 — 파♯4와 솔♭4는 같은 음이라 운지도 같아요. 퀴즈에서는 어느 이름으로 입력해도 정답이에요.",
    };
  }

  /* ───────────── 빠른 분류 ───────────── */
  {
    const rows = [["낮은", "C4", 4, "natural"], ["높은", "C5", 5, "natural"], ["반음", "C4", 4, "sharp"], ["반음", "C5", 5, "sharp"]];
    const x0 = 84, tw = 46, th = 54, y0 = 12, rh = 64;
    let out = "";
    rows.forEach(([a, b, oct, acc], r) => {
      const y = y0 + r * rh;
      out += rect(8, y, 66, th, { rx: 10, c: "pl" }) + text(41, y + 22, a, { anchor: "middle", c: "t12 tb" }) + text(41, y + 40, b, { anchor: "middle", c: "t13 tb" });
      for (let d = 1; d <= 7; d++) {
        const x = x0 + (d - 1) * (tw + 3);
        const ok = m.validCombo(oct, d, acc), n = ok ? noteByButton(oct, d, acc) : null;
        out += rect(x, y, tw, th, { rx: 9, c: ok ? "pl" : "pl badp", "stroke-dasharray": ok ? null : "4 3" })
          + text(x + tw / 2, y + 16, String(d), { anchor: "middle", c: "t11 tb tm" })
          + text(x + tw / 2, y + 38, ok ? solfegeName(n.primaryName) : "—", { anchor: "middle", c: `t12 tb${ok ? "" : " tbad"}` });
      }
    });
    F["quick-classes"] = {
      title: "빠른 분류 단추가 숫자 키에 정해 주는 음", vb: [440, 272],
      desc: "빠른 분류 단추(낮은 C4, 높은 C5, 반음 C4, 반음 C5)를 고르면 숫자 1부터 7까지가 각각 어떤 음을 가리키는지 보여주는 표",
      body: out,
      caption: "단추 하나로 옥타브와 변화표를 한 번에 바꿔요. ‘반음’ 단추는 마지막으로 고른 구간에 따라 ‘반음 C4’ 또는 ‘반음 C5’로 이름이 바뀌어요(아래 두 줄). 점선 칸(—)은 반음이 없는 숫자(3, 7)입니다.",
    };
  }

  /* ───────────── 퀴즈: 흐름 ───────────── */
  {
    const box = (x, y, w, h, lines, c = "pn") => rect(x, y, w, h, { rx: 12, c }) + text(x + w / 2, y + h / 2 + 4 - (lines.length - 1) * 8, lines, { anchor: "middle", c: "t12 tb", lh: 16 });
    const out = box(150, 8, 140, 44, ["① 문제 보기", "예: 도4 · C4"])
      + arrow("M220 52V70", "a")
      + box(150, 72, 140, 44, ["② 키패드로", "답 입력"])
      + arrow("M220 116V134", "a")
      + path("M220 136L290 169L220 202L150 169Z", { c: "pn3" }) + text(220, 173, "맞았나?", { anchor: "middle", c: "t12 tb" })
      + arrow("M290 169H314", "a") + text(302, 160, "맞음", { anchor: "middle", c: "t11 tb tg" })
      + box(316, 134, 118, 72, ["○ 정답!", "소리가 나고", "1.2초 뒤 자동", "다음 문제로"], "pl okp")
      + arrow("M150 169H122", "r") + text(136, 160, "틀림", { anchor: "middle", c: "t11 tb tbad" })
      + box(8, 134, 114, 72, ["✕ 다시 한 번!", "기회 2 → 1", "키패드가 흔들려요"], "pl badp")
      + path("M65 134V94H148", { c: "ar ar-r", "marker-end": "url(#arrr)" }) + text(70, 118, "다시 입력", { c: "t11 tb tbad" })
      + arrow("M220 202V226", "r") + text(228, 220, "두 번째도 틀림", { c: "t11 tb tbad" })
      + box(120, 228, 200, 72, ["✕ 정답은 도4 · C4", "정답 운지를 보여 주고", "소리도 들려줘요", "[다음]을 눌러 이동"], "pl badp")
      + path("M320 264H375", { c: "ar ar-a" }) + arrow("M375 206V312", "a")
      + box(316, 314, 118, 30, ["다음 문제 · 결과"], "pn3");
    F["quiz-flow"] = {
      title: "퀴즈 한 문제의 흐름", vb: [440, 352],
      desc: "문제가 나오면 키패드로 답하고, 맞으면 소리와 함께 자동으로 다음 문제로, 틀리면 한 번 더 기회가 있고 두 번 틀리면 정답 운지를 보여 주는 순서도",
      body: out,
      caption: "한 문제에 기회는 두 번이에요. 정답이면 1.2초 뒤 저절로 넘어가고, 두 번 틀리면 정답을 보여 준 뒤 [다음]을 눌러야 넘어가요. 열 번째 문제까지 끝나면 결과 화면이 나와요.",
    };
  }

  /* ───────────── 퀴즈 화면 ───────────── */
  {
    const q = note("C4");
    const kp = keypad(8, 214, 424, { quick: 0, octave: 1, acc: 1, compact: true });
    const top = rect(8, 8, 424, 196, { rx: 14, c: "pn" })
      + text(22, 32, "10문제 운지 퀴즈", { c: "t11 tb tm" }) + text(22, 54, "계이름을 보고 눌러 보세요", { c: "t16 tb" })
      + text(226, 56, "문제 은행", { c: "t11 tb tm" }) + rect(290, 40, 130, 26, { rx: 8, c: "pl" }) + text(300, 58, "낮은 계이름", { c: "t12 tb" }) + text(410, 58, "▾", { anchor: "end", c: "t12 tm" })
      + rect(22, 72, 396, 6, { rx: 3, c: "fillline" }) + rect(22, 72, 0.1 * 396, 6, { rx: 3, c: "fillacc" })
      + text(22, 98, "문제 1 / 10 · 남은 기회 2", { c: "t11 tb tm" })
      + text(22, 142, both(q), { c: "t30 tb" })
      + rect(22, 156, 86, 32, { rx: 10, c: "pl" }) + text(65, 177, "♪ 듣기", { anchor: "middle", c: "t13 tb" })
      + rect(118, 156, 70, 32, { rx: 10, c: "pl", "stroke-dasharray": "4 3", opacity: ".55" }) + text(153, 177, "다음", { anchor: "middle", c: "t13 tb tm" })
      + text(198, 177, "← 답한 뒤에만 나타나요", { c: "t11 tm" });
    F["quiz-screen"] = {
      title: "퀴즈 화면", vb: [440, 214 + kp.h + 8],
      desc: "퀴즈 화면: 문제 은행 선택, 진행 막대, 문제 번호와 남은 기회, 문제 음, 듣기 단추, 그리고 답을 입력하는 키패드",
      body: top + kp.svg + badge(1, 288, 36) + badge(2, 426, 75) + badge(3, 206, 94) + badge(4, 190, 126) + badge(5, 22, 163) + badge(6, 424, 222),
      notes: [
        [1, "문제 은행", "문제를 뽑을 음의 범위. 낮은 계이름 · 높은 계이름 · 반음 · 전체 24음 · 심화 42음."],
        [2, "진행 막대", "10문제 중 어디까지 풀었는지 보여줘요."],
        [3, "문제 번호 · 남은 기회", "한 문제에 기회는 2번. 한 번 틀리면 ‘남은 기회 1’이 돼요."],
        [4, "문제 음", "음 이름만 보여 줘요. 운지는 답을 맞히거나 정답을 공개할 때 나타나요."],
        [5, "♪ 듣기", "문제 음을 소리로 들려줘요."],
        [6, "키패드", "자유 연주와 같은 키패드(와 단축키)로 답을 입력해요."],
      ],
      caption: "퀴즈 모드 화면. 운지 장면과 키패드는 자유 연주와 같은 자리에 있어요.",
    };
  }

  /* ───────────── 퀴즈: 판정 세 가지 ───────────── */
  {
    const q = note("C4");
    const cardW = 138, y = 8;
    const card = (x, title, kind, msg, counter, pat, foot) => rect(x, y, cardW, 304, { rx: 14, c: "pn" })
      + text(x + cardW / 2, y + 22, title, { anchor: "middle", c: "t13 tb" })
      + text(x + 10, y + 46, counter, { c: "t10 tb tm" })
      + text(x + 10, y + 72, both(q), { c: "t16 tb" })
      + rect(x + 8, y + 84, cardW - 16, 40, { rx: 10, c: `pl ${kind}` })
      + text(x + cardW / 2, y + 101, msg[0], { anchor: "middle", c: `t11 tb ${kind === "okp" ? "tg" : "tbad"}` }) + text(x + cardW / 2, y + 116, msg[1], { anchor: "middle", c: "t10 tm" })
      + place(clarinet(m, pat), x + cardW / 2, y + 160, 1.4)
      + text(x + cardW / 2, y + 294, foot, { anchor: "middle", c: `t10 tb ${kind === "okp" ? "tg" : "tbad"}` });
    F["quiz-feedback"] = {
      title: "퀴즈 채점 결과 세 가지 모습", vb: [440, 320],
      desc: "정답일 때, 처음 틀렸을 때, 두 번 틀렸을 때 퀴즈 화면의 메시지와 운지 표시가 어떻게 달라지는지 보여주는 그림",
      body: card(8, "① 맞았을 때", "okp", ["○ 정답!", both(q)], "문제 1/10 · 기회 2", q.primary, "소리 재생 · 저절로 다음")
        + card(151, "② 처음 틀렸을 때", "badp", ["✕ 다시 한 번!", "입력한 음: 레4 · D4"], "문제 1/10 · 기회 1", [], "키패드가 흔들리고 한 번 더")
        + card(294, "③ 두 번 틀렸을 때", "badp", ["✕ 정답은", both(q)], "문제 1/10 · 기회 0", q.primary, "정답 운지 공개 · [다음]"),
      caption: "맞히면 정답 운지가 나오고 소리가 나요. 한 번 틀리면 운지는 아직 안 보여 주고, 두 번 틀리면 정답 운지를 알려 줘요. 입력한 음이 문제 음과 같은 높이면(이름이 달라도) 정답이에요.",
    };
  }

  /* ───────────── 퀴즈: 문제 은행 ───────────── */
  {
    const N = m.DATA, mids = (oct, ds, acc) => ds.map((d) => m.midiFromButton(oct, d, acc));
    const low = mids(4, [1, 2, 3, 4, 5, 6, 7], "natural"), high = mids(5, [1, 2, 3, 4, 5, 6, 7], "natural");
    const semi = [4, 5].flatMap((o) => mids(o, [...m.SEMITONE_DEGREES], "sharp"));
    const all24 = new Set([...low, ...high, ...semi]);
    const banks = [["낮은 계이름", new Set(low)], ["높은 계이름", new Set(high)], ["반음", new Set(semi)], ["전체 24음", all24], ["심화 42음", new Set(N.map((n) => n.midi))]];
    const cw = 8.2, x0 = 88, y0 = 76, rh = 34;
    let out = text(8, 20, "칸 하나 = 음 하나 (왼쪽이 낮은 음)", { c: "t12 tb" });
    for (const r of ["chalumeau", "throat", "clarion", "altissimo"]) {
      const idx = N.map((n, i) => [n, i]).filter(([n]) => n.register === r).map(([, i]) => i);
      const bw = idx.length * cw - 1;
      out += rect(x0 + idx[0] * cw, 34, bw, 16, { rx: 4, c: `rg-${r}` }) + text(x0 + idx[0] * cw + bw / 2, 46, solfegeNameOfRegister(r), { anchor: "middle", c: `t10 tb rt-${r}` });
    }
    N.forEach((n, i) => { if (/^C\d$/.test(n.primaryName)) out += line(x0 + i * cw + cw / 2, 52, x0 + i * cw + cw / 2, 60, { c: "lnm" }) + text(x0 + i * cw + cw / 2, 72, solfegeName(n.primaryName), { anchor: "middle", c: "t10 tb tm" }); });
    banks.forEach(([name, set], r) => {
      const y = y0 + r * rh;
      out += text(8, y + 15, name, { c: "t12 tb" }) + text(8, y + 29, `${set.size}음`, { c: "t11 tm" });
      N.forEach((n, i) => { out += rect(x0 + i * cw, y + 2, cw - 1, 26, { rx: 2, c: set.has(n.midi) ? "fillacc" : "fillline", opacity: set.has(n.midi) ? 1 : 0.5 }); });
    });
    F["quiz-banks"] = {
      title: "퀴즈 문제 은행 5종", vb: [440, y0 + 5 * rh + 4],
      desc: "낮은 계이름, 높은 계이름, 반음, 전체 24음, 심화 42음 다섯 가지 문제 은행이 42개 음 중 어디를 포함하는지 칸으로 나타낸 그림",
      body: out,
      caption: "칸 하나가 음 하나(왼쪽이 낮은 음). 진한 칸이 그 은행에서 출제되는 음이에요. 위 색 띠는 음역(샬뤼모·목음역·클라리온·알티시모)이고, 도(C) 위치에 눈금이 있어요.",
    };
  }

  /* ───────────── 퀴즈: 결과 화면 ───────────── */
  {
    const miss = [note("B3"), note("E4")];
    const btn = (x, y, w, label, on, off) => rect(x, y, w, 28, { rx: 9, c: on ? "pl on" : "pl", opacity: off ? 0.45 : 1, "stroke-dasharray": off ? "4 3" : null }) + text(x + w / 2, y + 19, label, { anchor: "middle", c: `t12 tb${on ? " tw" : ""}${off ? " tm" : ""}` });
    const card = (x, score, msg, again, cap) => rect(x, 8, 206, 244, { rx: 14, c: "pn" })
      + text(x + 14, 32, "퀴즈 완료", { c: "t11 tb tm" }) + text(x + 14, 72, score, { c: "t30 tb" })
      + text(x + 14, 98, msg[0], { c: "t12 tb" }) + (msg[1] ? text(x + 14, 116, msg[1], { c: "t11 tb tbad" }) : "")
      + btn(x + 12, 132, 182, "다시 하기", true) + btn(x + 12, 164, 182, "틀린 문제만 다시", false, !again) + btn(x + 12, 196, 182, "자유 모드로", false)
      + text(x + 103, 274, cap, { anchor: "middle", c: "t12 tb ta" });
    F["quiz-result"] = {
      title: "퀴즈 결과 화면", vb: [440, 286],
      desc: "퀴즈를 마치면 점수와 다시 볼 음이 나오고, 틀린 문제만 다시 풀 수 있다는 것을 보여주는 두 가지 결과 화면",
      body: card(8, "8 / 10", ["다시 볼 음:", miss.map(both).join(", ")], true, "틀린 음이 있을 때")
        + card(226, "10 / 10", ["모든 문제를 맞혔어요!", ""], false, "전부 맞혔을 때")
        + badge(1, 16, 146) + badge(2, 16, 178) + badge(3, 16, 210),
      notes: [
        [1, "다시 하기", "같은 문제 은행에서 새로 10문제를 뽑아요."],
        [2, "틀린 문제만 다시", "틀린 음만 모아서 다시 풀어요. 전부 맞혔다면 이 단추는 흐리게 바뀌어 누를 수 없어요."],
        [3, "자유 모드로", "퀴즈를 나와 자유 연주로 돌아가요."],
      ],
      caption: "결과 화면의 ‘다시 볼 음’은 틀린 음을 중복 없이 모아 보여 줘요. 열 문제를 끝까지 푼 기록만 이 기기에 저장돼요.",
    };
  }

  /* ───────────── 멜로디 화면 ───────────── */
  {
    const song = m.SONGS[0];
    const chipLabel = (deg) => { const n = noteByButton(4, deg, "natural"); return `${deg} ${both(n)}`; };
    const strip = song.notes.slice(0, 4).map(([deg], i) => {
      const x = 22 + i * 80, cur = i === 2;
      return rect(x, cur ? 161 : 164, 74, 28, { rx: 14, c: cur ? "pn3" : "pl", "stroke-width": cur ? 2.4 : null }) + text(x + 37, cur ? 179 : 182, chipLabel(deg), { anchor: "middle", c: "t10 tb" })
        + (cur ? line(x + 10, 183, x + 64, 183, { c: "lnm", "stroke-width": 1.4 }) : "");
    }).join("");
    const bpmX = 222 + 130 * ((song.bpm - 60) / 80);
    const top = rect(8, 8, 424, 258, { rx: 14, c: "pn" })
      + text(22, 32, "숫자보 운지 관찰", { c: "t11 tb tm" }) + text(22, 54, "멜로디 연습", { c: "t16 tb" })
      + text(22, 84, "곡", { c: "t12 tb tm" }) + rect(40, 66, 130, 26, { rx: 8, c: "pl" }) + text(48, 84, song.title, { c: "t12 tb" }) + text(160, 84, "▾", { anchor: "end", c: "t12 tm" })
      + text(190, 84, "BPM", { c: "t12 tb tm" }) + rect(222, 78, 130, 6, { rx: 3, c: "fillline" }) + rect(222, 78, bpmX - 222, 6, { rx: 3, c: "fillacc" }) + circle(bpmX, 81, 8, { c: "fillacc" })
      + text(366, 85, String(song.bpm), { c: "t13 tb" })
      + rect(22, 106, 72, 30, { rx: 10, c: "pl" }) + text(58, 126, "◀ 이전", { anchor: "middle", c: "t12 tb" })
      + rect(100, 106, 92, 30, { rx: 10, c: "pl on" }) + text(146, 126, "▶ 재생", { anchor: "middle", c: "t12 tb tw" })
      + rect(198, 106, 82, 30, { rx: 10, c: "pl" }) + text(239, 126, "다음 ▶", { anchor: "middle", c: "t12 tb" })
      + rect(286, 106, 92, 30, { rx: 10, c: "pl" }) + text(332, 126, "처음으로", { anchor: "middle", c: "t12 tb" })
      + text(22, 156, "숫자보", { c: "t11 tb tm" }) + strip + text(352, 184, "…", { c: "t16 tb tm" })
      + text(22, 222, `${song.title} · 3/${song.notes.length} · ${song.bpm} BPM`, { c: "t13 tb" });
    const cur = song.notes[2][0];
    const scene = rect(8, 276, 424, 150, { rx: 14, c: "pn2" })
      + place(clarinet(m, noteByButton(4, cur, "natural").primary), 80, 304, 1.3) + text(150, 332, "현재 음의 운지가", { c: "t13 tb" }) + text(150, 352, "2D 장면에 그대로 나타나요.", { c: "t13 tb" })
      + text(150, 380, "재생 중에는 박자에 맞춰", { c: "t11 tm" }) + text(150, 396, "손가락이 움직여요.", { c: "t11 tm" });
    F["melody-screen"] = {
      title: "멜로디 화면", vb: [440, 434],
      desc: "멜로디 화면: 곡 선택과 BPM 슬라이더, 이전·재생·다음·처음으로 단추, 숫자보 칩 줄, 진행 상태, 그리고 현재 음의 운지 장면",
      body: top + scene + badge(1, 176, 66) + badge(2, 232, 66) + badge(3, 24, 108) + badge(4, 219, 153) + badge(5, 214, 218) + badge(6, 20, 288),
      notes: [
        [1, "곡", `${m.SONGS.map((s) => s.title).join(" · ")} 가운데 고르면 첫 음으로 돌아가요.`],
        [2, "BPM", "1분에 몇 박인지(60–140). 곡을 고르면 그 곡의 기본 빠르기로 맞춰져요."],
        [3, "이전 · 재생 · 다음 · 처음으로", "◀ 이전 / 다음 ▶ 는 한 음씩 이동하며 소리를 들려 줘요. ▶ 재생은 곡을 박자대로 재생하고(재생 중에는 ❚❚ 일시정지로 바뀜), 처음으로는 첫 음으로 돌아가요."],
        [4, "숫자보 칩 줄", "음마다 칩이 하나예요. 테두리가 굵고 밑줄이 있는 칩이 현재 음이고, 칩을 누르면 그 음으로 건너뛰어요."],
        [5, "진행 상태", "‘곡 이름 · 현재 음 번호/전체 음 수 · BPM’."],
        [6, "운지 장면", "현재 음의 운지를 자유 연주와 똑같은 그림으로 보여 줘요."],
      ],
      caption: "멜로디 모드. 곡의 음을 하나씩 따라가며 운지를 관찰하는 화면이에요.",
    };
  }

  /* ───────────── 멜로디: 숫자보 읽기 ───────────── */
  {
    const song = m.SONGS[0];
    const first = song.notes.slice(0, 7);
    const cw = 54, x0 = 12, totalBeats = first.reduce((a, [, b]) => a + b, 0), unit = 416 / totalBeats;
    let out = text(12, 20, `${song.title}의 첫 ${first.length}음`, { c: "t13 tb" }), cum = 0;
    first.forEach(([deg, beats], i) => {
      const x = x0 + i * (cw + 4), n = noteByButton(4, deg, "natural");
      const sx = 12 + cum * unit, sw = beats * unit - 3;
      out += rect(x, 30, cw, 62, { rx: 12, c: "pl" }) + text(x + cw / 2, 52, String(deg), { anchor: "middle", c: "t18 tb ta" }) + text(x + cw / 2, 71, solfegeName(n.primaryName), { anchor: "middle", c: "t12 tb" }) + text(x + cw / 2, 85, n.primaryName, { anchor: "middle", c: "t10 tm" })
        + path(`M${x + cw / 2} 93L${sx + sw / 2} 120`, { c: "lnd" })
        + rect(sx, 120, sw, 18, { rx: 5, c: "fillacc", opacity: i % 2 ? 0.72 : 1 }) + text(sx + sw / 2, 133, `${beats}박`, { anchor: "middle", c: "t10 tb tw" })
        + text(sx + sw / 2, 154, `${((beats * 60) / song.bpm).toFixed(1)}초`, { anchor: "middle", c: "t10 tm" });
      cum += beats;
    });
    out += text(12, 184, "칩의 ‘숫자 + 계이름 · 음 이름’ = 키패드에서 누를 숫자와 그 음", { c: "t12 tb" })
      + text(12, 204, `아래 막대는 ${song.bpm} BPM에서 재생되는 길이예요.`, { c: "t11 tm" })
      + text(12, 221, "앱 화면에는 보이지 않고, 소리와 움직임에만 반영돼요.", { c: "t11 tm" });
    F["number-chip"] = {
      title: "숫자보 칩 읽는 법", vb: [440, 236], cls: "narrow",
      desc: `${song.title}의 첫 일곱 음을 숫자보 칩(숫자, 계이름, 음 이름)으로 나열하고 각 음의 박 길이를 막대로 보여주는 그림`,
      body: out,
      caption: "숫자는 키패드의 숫자예요. 같은 숫자를 누르면 그 칩의 음이 나옵니다. 1박의 길이는 60초 ÷ BPM이에요.",
    };
  }

  /* ───────────── 멜로디: 재생·일시정지 상태 ───────────── */
  {
    const box = (x, title, sub, c) => rect(x, 20, 112, 66, { rx: 14, c }) + text(x + 56, 46, title, { anchor: "middle", c: "t13 tb" }) + text(x + 56, 66, sub, { anchor: "middle", c: "t11 tm" });
    const out = box(8, "멈춤", "단추: ▶ 재생", "pn") + box(164, "재생 중", "단추가 ❚❚로 바뀜", "pn3") + box(320, "곡 끝", "첫 음으로 돌아가 정지", "pn")
      + arrow("M122 40H162", "a") + text(142, 34, "▶ 재생", { anchor: "middle", c: "t11 tb ta" })
      + arrow("M162 68H122", "a") + text(142, 84, "❚❚", { anchor: "middle", c: "t11 tb ta" })
      + arrow("M278 53H318", "a") + text(298, 47, "끝까지", { anchor: "middle", c: "t11 tb tm" })
      + rect(8, 112, 424, 100, { rx: 14, c: "pn2" })
      + text(20, 136, "재생 중에 이렇게 하면 어떻게 될까요?", { c: "t12 tb" })
      + text(20, 158, "◀ 이전 · 다음 ▶ · 키패드로 직접 입력  →  일시정지하고 그 음으로 이동", { c: "t12" })
      + text(20, 180, "칩 누르기  →  재생을 이어 가면서 그 음으로 건너뛰기", { c: "t12" })
      + text(20, 202, "처음으로  →  일시정지하고 첫 음으로 돌아가기", { c: "t12" });
    F["melody-states"] = {
      title: "재생과 일시정지가 바뀌는 때", vb: [440, 222],
      desc: "멈춤, 재생 중, 곡 끝 세 가지 상태와, 재생 중에 이전·다음·키패드·칩·처음으로를 눌렀을 때의 동작을 정리한 그림",
      body: out,
      caption: "재생이 끝까지 가면 저절로 첫 음으로 돌아가 멈춰요(반복 재생은 없어요). 다시 들으려면 [▶ 재생]을 다시 누르면 됩니다.",
    };
  }
  return F;
}
