// Figures for the first chapters: overview, first start, the instrument itself (parts, hands, keys, registers).
import { clarinet, place, restHands, toScreen } from "../lib/clarinet.mjs";
import { KEY_NAME, REGISTER_KO, solfegeName } from "../lib/model.mjs";
import { arrow, badge, circle, ellipse, g, line, path, rect, text } from "../lib/svg.mjs";
import { appHeader, chip, keypad, regBadge, segments, tapMark } from "../lib/ui.mjs";

export default function part1(m) {
  const F = {};
  const note = (id) => m.byId.get(id);

  /* ───────────── 앱 구성도 ───────────── */
  {
    const win = (x, y, w, h, name, sub, buttons, icon) => {
      const head = appHeader(x + 6, y + 6, w - 12, { title: "", buttons, h: 28, mark: false });
      return rect(x, y, w, h, { rx: 14, c: "pn" }) + head.svg
        + text(x + w / 2, y + 56, name, { anchor: "middle", c: "t16 tb" })
        + text(x + w / 2, y + 73, sub, { anchor: "middle", c: "t11 tm" }) + icon;
    };
    const keysIcon = [0, 1, 2, 3, 4, 5, 6].map((i) => rect(38 + i * 17, 112, 14, 18, { rx: 4, c: i === 3 ? "pl on" : "pl" })).join("");
    const A = win(8, 12, 196, 138, "2D 트레이너", "음을 고르고 운지·소리 확인", [{ label: "3D 보기", w: 46 }, { label: "매뉴얼", w: 40 }, { label: "⚙", w: 22 }], keysIcon);
    const B = win(236, 12, 196, 138, "3D 보기", "손 모양으로 운지 보기", [{ label: "← 2D", w: 38 }, { label: "매뉴얼", w: 40 }],
      place(clarinet(m, [4]) + restHands(m, { labels: false }), 334, 102, 0.5));
    const C = win(122, 196, 196, 118, "사용 설명서", "그림으로 배우는 이 페이지", [{ label: "2D", w: 30 }, { label: "3D", w: 30 }],
      [0, 1, 2].map((i) => rect(146, 282 + i * 9, i === 2 ? 70 : 118, 4, { rx: 2, c: "fillline" })).join("") + rect(272, 280, 32, 26, { rx: 6, c: "fillacs" }));
    F["overview-map"] = {
      title: "앱의 세 화면과 이동 방법", vb: [440, 326], cls: "narrow",
      desc: "2D 트레이너, 3D 보기, 사용 설명서 세 화면이 상단 헤더의 단추로 서로 연결된 모습",
      body: A + B + C
        + arrow("M206 66H234", "a", { "marker-start": "url(#arra)" }) + arrow("M106 152L146 194", "a", { "marker-start": "url(#arra)" }) + arrow("M334 152L294 194", "a", { "marker-start": "url(#arra)" })
        + badge(1, 220, 50) + badge(2, 112, 176) + badge(3, 328, 176),
      caption: "세 화면은 맨 위 헤더의 단추로 오갑니다. 화살표 번호는 아래 설명과 같아요.",
      notes: [
        [1, "2D ↔ 3D", "2D 헤더의 <span class=\"btn-ref\">3D 보기</span>를 누르면 지금 고른 음 그대로 3D 화면이 열리고, 3D 헤더의 <span class=\"btn-ref\">← 2D 트레이너</span>로 돌아와요."],
        [2, "2D ↔ 설명서", "2D 헤더의 <span class=\"btn-ref\">매뉴얼</span> 단추는 설명서를 새 탭으로 열어서, 하던 퀴즈나 멜로디가 끊기지 않아요. 설명서 맨 위의 <span class=\"btn-ref\">2D 트레이너</span>로 돌아가요."],
        [3, "3D ↔ 설명서", "3D 화면 헤더에도 <span class=\"btn-ref\">매뉴얼</span> 단추가 있어요. 설명서 맨 위의 <span class=\"btn-ref\">3D 보기</span>로 3D 화면에 돌아갈 수 있어요."],
      ],
    };
  }

  /* ───────────── 2D 화면 해설도 ───────────── */
  {
    const hdr = appHeader(12, 12, 416, { buttons: [{ label: "3D 보기", w: 50 }, { label: "매뉴얼", w: 42 }, { label: "⚙", w: 24 }] });
    const modes = segments(12, 54, 210, 28, ["자유 연주", "퀴즈", "멜로디"], 0);
    const kp = keypad(12, 178, 210, { quick: 0, octave: 1, acc: 2, compact: true });
    const ch = chip(20, 144, "L1 · 왼손 검지");
    const info = rect(12, 92, 210, 78, { rx: 12, c: "pn" }) + regBadge(20, 98, "chalumeau", "샬뤼모") + text(20, 136, "파♯4 · F♯4", { c: "t18 tb" })
      + rect(150, 98, 64, 24, { rx: 8, c: "pl" }) + text(182, 114, "기본 운지", { anchor: "middle", c: "t11 tb" }) + ch.svg;
    const scene = rect(230, 54, 198, 276, { rx: 12, c: "pn2" }) + place(clarinet(m, note("Fs4").primary) + restHands(m, { labels: false }), 329, 112, 2.4);
    const r = kp.rows;
    F["ui-2d"] = {
      title: "2D 트레이너 화면 구성", vb: [440, 376],
      desc: "위쪽 헤더, 학습 모드 줄, 음 정보 카드, 운지 화면, 키패드로 이루어진 2D 트레이너 화면에 번호를 붙인 해설도",
      body: text(8, 22, "넓은 화면(가로 780px 이상)의 2D 트레이너", { c: "t13 tb tm" })
        + g(rect(4, 4, 432, 332, { rx: 16, c: "pn" }) + hdr.svg + modes + info + kp.svg + scene
          + badge(1, 340, 8) + badge(2, 226, 68) + badge(3, 224, 98) + badge(4, 414, 72) + badge(5, 226, r.quick[1] + r.quick[3] / 2) + badge(6, 226, r.octave[1] + 22) + badge(7, 226, r.pad[1] + r.pad[3] / 2), { transform: "translate(0 36)" }),
      caption: "넓은 화면에서의 2D 트레이너예요. 폰을 세로로 들면 키패드가 화면 아래에 고정돼요.",
      notes: [
        [1, "헤더 단추", "<span class=\"btn-ref\">3D 보기</span>, <span class=\"btn-ref\">매뉴얼</span>(이 설명서), <span class=\"btn-ref\">⚙</span>(설정)."],
        [2, "학습 모드", "<b>자유 연주</b> · <b>퀴즈</b> · <b>멜로디</b> 가운데 하나를 골라요."],
        [3, "음 정보 카드", "음역 배지, 음 이름, 대체 운지 단추, 지금 누르는 손가락(L1 = 왼손 검지 …)이 나와요."],
        [4, "운지 화면", "클라리넷과 두 손이 보이고, 눌러야 할 키가 빨갛게 바뀌어요."],
        [5, "빠른 분류", "낮은 C4 · 높은 C5 · 반음 — 숫자 키가 가리킬 구간을 한 번에 바꿔요."],
        [6, "옥타브·변화표", "옥타브(3–6)와 ♭ ♮ ♯를 골라요."],
        [7, "계이름 키패드", "1(도) – 7(시). 누르면 그 음의 운지가 나타나고 소리가 나요."],
      ],
    };
  }

  /* ───────────── 3단계 빠른 시작 ───────────── */
  {
    const P = (x, title, inner) => rect(x, 30, 132, 168, { rx: 14, c: "pn" }) + text(x + 66, 20, title, { anchor: "middle", c: "t13 tb" }) + inner(x + 10);
    const p1 = P(8, "① 옥타브·변화표", (ox) => text(ox + 56, 58, "옥타브", { anchor: "middle", c: "t11 tm tb" }) + segments(ox, 66, 112, 26, ["3", "4", "5", "6"], 1, { c: "t12" })
      + text(ox + 56, 112, "변화표", { anchor: "middle", c: "t11 tm tb" }) + segments(ox, 120, 112, 26, ["♭", "♮", "♯"], 2, { c: "t12" })
      + text(ox + 56, 176, "4 와 ♯ 선택", { anchor: "middle", c: "t12 tb ta" }));
    const p2 = P(154, "② 숫자 누르기", (ox) => [1, 2, 3, 4, 5, 6, 7].map((d, i) => {
      const x = ox + i * 16;
      return rect(x, 70, 13.5, 46, { rx: 4, c: i === 3 ? "pl on" : "pl" }) + text(x + 6.75, 87, String(d), { anchor: "middle", c: `t11 tb${i === 3 ? " tw" : ""}` }) + text(x + 6.75, 106, ["도", "레", "미", "파", "솔", "라", "시"][i], { anchor: "middle", c: `t10 tb${i === 3 ? " tw" : " tm"}` });
    }).join("") + tapMark(ox + 3 * 16 + 6.75, 128) + text(ox + 56, 176, "4(파) 누르기", { anchor: "middle", c: "t12 tb ta" }));
    const p3 = P(300, "③ 운지 확인", (ox) => place(clarinet(m, note("Fs4").primary), ox + 20, 56, 0.84) + text(ox + 64, 92, "파♯4", { c: "t18 tb" }) + chip(ox + 56, 104, "L1", { w: 40 }).svg
      + text(ox + 56, 176, "▶ 소리도 나요", { anchor: "middle", c: "t12 tb ta" }));
    F["quick-start"] = {
      title: "3단계 빠른 시작: 파♯4 찾기", vb: [440, 206], cls: "narrow",
      desc: "옥타브 4와 변화표 샵을 고른 뒤 숫자 4를 누르면 파샵4의 운지(왼손 검지)가 표시되는 세 단계",
      body: p1 + p2 + p3 + arrow("M142 114H152", "a") + arrow("M288 114H298", "a"),
      caption: "예: 파♯4 — 옥타브 4, 변화표 ♯를 고르고 숫자 4(파)를 누릅니다.",
    };
  }

  /* ───────────── 화면 크기별 배치 ───────────── */
  {
    const blk = (x, y, w, h, label, c = "pn2") => rect(x, y, w, h, { rx: 5, c }) + (label ? text(x + w / 2, y + h / 2 + 4, label, { anchor: "middle", c: "t10 tm tb" }) : "");
    const phone = rect(26, 8, 118, 244, { rx: 18, c: "pn" })
      + blk(34, 18, 102, 16, "헤더") + blk(34, 38, 102, 14, "모드") + blk(34, 56, 102, 38, "음 정보") + blk(34, 98, 102, 70, "운지 화면")
      + rect(32, 174, 106, 72, { rx: 10, c: "pn3" }) + text(85, 206, "키패드", { anchor: "middle", c: "t12 tb ta" }) + text(85, 224, "(아래 고정)", { anchor: "middle", c: "t10 ta" });
    const wide = rect(176, 8, 256, 200, { rx: 14, c: "pn" })
      + blk(184, 16, 240, 16, "헤더") + blk(184, 36, 240, 14, "모드")
      + blk(184, 56, 118, 40, "음 정보") + rect(184, 100, 118, 98, { rx: 6, c: "pn3" }) + text(243, 152, "키패드", { anchor: "middle", c: "t12 tb ta" })
      + blk(308, 56, 116, 142, "운지 화면");
    F.layouts = {
      title: "화면 크기에 따른 배치", vb: [440, 272], cls: "narrow",
      desc: "세로 폰에서는 키패드가 화면 아래에 고정되고, 넓은 화면에서는 왼쪽에 정보와 키패드, 오른쪽에 운지 화면이 놓이는 두 가지 배치",
      body: phone + wide + text(85, 270, "세로로 든 폰", { anchor: "middle", c: "t12 tb" }) + text(304, 232, "넓은 화면 (가로 780px 이상)", { anchor: "middle", c: "t12 tb" })
        + text(304, 250, "왼쪽: 정보 + 키패드 · 오른쪽: 운지 화면", { anchor: "middle", c: "t11 tm" }),
      caption: "같은 앱이 화면 크기에 맞게 배치를 바꿔요. 어느 쪽이든 모든 기능은 똑같아요.",
    };
  }

  /* ───────────── 클라리넷 각 부분 ───────────── */
  {
    const s = 4.4, tx = 140, ty = 96.5;
    // [name, note, y on the instrument (scene units), y of the text]
    const labels = [["마우스피스", "리드·리가처가 여기에 붙어요", -16, 24], ["배럴", "음정을 맞추는 짧은 마디", -8.8, 76], ["윗관 (상관)", "주로 왼손이 다뤄요", 10.5, 142], ["아랫관 (하관)", "주로 오른손이 다뤄요", 46, 298], ["벨", "소리가 퍼져 나가는 끝", 73, 418]];
    let out = place(clarinet(m, []), tx, ty, s);
    for (const [name, sub, yy, ly] of labels) {
      const [, sy] = toScreen(0, yy, tx, ty, s);
      out += path(`M${tx + 22} ${sy}L252 ${ly - 4}`, { c: "lnd" }) + circle(tx + 22, sy, 3, { c: "fillacc" }) + text(258, ly, name, { c: "t15 tb" }) + text(258, ly + 16, sub, { c: "t11 tm" });
    }
    F.parts = {
      title: "클라리넷 각 부분의 이름", vb: [430, 470], cls: "tall",
      desc: "마우스피스, 배럴, 윗관, 아랫관, 벨로 나뉜 클라리넷의 각 부분 이름",
      body: out,
      caption: "앱 화면의 클라리넷은 연주자를 마주 보는 방향으로 세워 그려요. 마디 사이의 하얀 띠가 연결 부분이에요.",
    };
  }

  /* ───────────── 두 손과 손가락 이름표 ───────────── */
  {
    const s = 5.4, tx = 188, ty = 113.4;
    const FING = { LT: "왼손 엄지", L1: "왼손 검지", L2: "왼손 중지", L3: "왼손 약지", L4: "왼손 새끼", R1: "오른손 검지", R2: "오른손 중지", R3: "오른손 약지", R4: "오른손 새끼" };
    const notes = ["LT", "L1", "L2", "L3", "L4", "R1", "R2", "R3", "R4"].map((c) => {
      const keys = m.priority[c].map((k) => KEY_NAME[k]);
      return [c, FING[c], keys.join(" · ")];
    });
    notes.push(["RT", "오른손 엄지(지지)", "엄지받침에 올려 악기를 받쳐요 (키를 누르지 않아요)"]);
    F.hands = {
      title: "두 손과 손가락 이름표", vb: [376, 575], cls: "tall",
      desc: "대기 자세에서 두 손이 클라리넷 구멍 위에 놓인 모습과 손가락 이름표(LT, L1–L4, R1–R4, RT)",
      body: place(clarinet(m, []) + restHands(m), tx, ty, s),
      caption: "L = 왼손(Left), R = 오른손(Right), T = 엄지(Thumb). 숫자 1–4는 검지·중지·약지·새끼예요. 화면 속 왼손은 그림의 오른쪽에 보여요(연주자를 마주 본 모습).",
      notes,
    };
  }

  /* ───────────── 키 이름 지도 ───────────── */
  {
    const s = 5.2, tx = 230, ty = 119.8;
    const left = [1, 3, 6, 9, 10, 11, 19, 21, 23], right = [0, 2, 4, 5, 7, 8, 12, 13, 14, 15, 16, 17, 18, 20, 22, 24];
    const colorOf = (k) => (m.owner[k] ? (m.owner[k][0] === "L" ? "L" : "R") : "N");
    // outline the keys by the hand that presses them
    const outline = m.COMPONENTS.map((_, k) => `<use href="#k${k}" class="kc kc${colorOf(k)}"/>`).join("");
    let out = place(clarinet(m, []) + outline, tx, ty, s);
    const spread = (keys, x0, anchor, minY) => {
      const sorted = [...keys].sort((a, b) => m.center(a)[1] - m.center(b)[1]);
      let prev = minY - 26;
      let res = "";
      for (const k of sorted) {
        const [cx, cy] = m.center(k);
        const [px, py] = toScreen(cx, cy, tx, ty, s);
        const ly = Math.max(py, prev + 25);
        prev = ly;
        const cls = colorOf(k) === "L" ? "tr" : colorOf(k) === "R" ? "ta" : "tm";
        const code = m.owner[k] ? ` · ${m.owner[k]}` : " · 연동";
        res += path(`M${px} ${py}L${anchor === "start" ? x0 - 6 : x0 + 6} ${ly}`, { c: "lnd" }) + circle(px, py, 2.6, { c: colorOf(k) === "L" ? "fillred" : colorOf(k) === "R" ? "fillacc" : "fillmuted" })
          + text(x0, ly + 4, KEY_NAME[k] + code, { anchor, c: `t12 tb ${cls}` });
      }
      return res;
    };
    out += spread(left, 138, "end", 30) + spread(right, 322, "start", 30);
    F["key-map"] = {
      title: "클라리넷의 키 25개와 이름", vb: [460, 560], cls: "tall xl", split: false,
      desc: "클라리넷의 구멍과 키 25개의 이름과, 각 키를 누르는 손가락 코드를 선으로 연결해 보여주는 지도",
      body: out,
      caption: "빨간 글씨 = 왼손 담당, 청록 글씨 = 오른손 담당, 회색 = 직접 누르는 손가락 없이 다른 키와 함께 닫히는 ‘연동’ 키. 같은 이름의 레버가 위·아래 두 곳에 있는 것은 왼손 새끼와 오른손 새끼가 각각 쓰기 때문이에요.",
    };
  }

  /* ───────────── 음역 4구간: 건반 ───────────── */
  {
    const N = m.DATA;
    const isBlack = (n) => /♯/.test(n.primaryName);
    const whites = N.filter((n) => !isBlack(n));
    const kw = 17.6, x0 = 12, y0 = 40, kh = 96;
    const xOf = new Map();
    whites.forEach((n, i) => xOf.set(n.midi, x0 + i * kw));
    let out = "";
    for (const n of whites) out += rect(xOf.get(n.midi), y0, kw, kh, { rx: 3, c: `wk rg-${n.register}` });
    for (const n of N.filter(isBlack)) { const xl = xOf.get(n.midi - 1); out += rect(xl + kw * 0.68, y0, kw * 0.64, kh * 0.6, { rx: 2, c: `bkey rg-${n.register} bk2` }); }
    // octave marks
    for (const n of whites.filter((w) => w.primaryName.startsWith("C") || w.midi === 52)) out += text(xOf.get(n.midi) + kw / 2, y0 + kh - 8, solfegeName(n.primaryName), { anchor: "middle", c: "t10 tb tkey" });
    // register bands
    const bands = ["chalumeau", "throat", "clarion", "altissimo"].map((r) => {
      const ns = N.filter((n) => n.register === r);
      const wh = ns.filter((n) => !isBlack(n));
      const xa = xOf.get(wh[0].midi), xb = xOf.get(wh.at(-1).midi) + kw;
      return { r, xa, xb, ns };
    });
    let bandsOut = "";
    bands.forEach(({ r, xa, xb, ns }, i) => {
      const top = i % 2 ? 150 : 150;
      bandsOut += rect(xa + 1, top, xb - xa - 2, 22, { rx: 8, c: `rg-${r}` }) + text((xa + xb) / 2, top + 15, REGISTER_KO[r], { anchor: "middle", c: `t12 tb rt-${r}` });
      bandsOut += text((xa + xb) / 2, top + 38, `${solfegeName(ns[0].primaryName)}–${solfegeName(ns.at(-1).primaryName)}`, { anchor: "middle", c: "t11 tm" });
    });
    F["registers-strip"] = {
      title: "음역 4구간 (E3–A6)", vb: [470, 214],
      desc: "E3부터 A6까지 42개 음을 건반 위에 놓고 샬뤼모, 목음역, 클라리온, 알티시모 네 구간을 색으로 나눈 그림",
      body: text(12, 22, `${m.DATA[0].primaryName} ~ ${m.DATA.at(-1).primaryName} (기보음 기준 ${m.DATA.length}음)`, { c: "t13 tb" }) + out + bandsOut,
      caption: "색이 같은 건반이 한 음역이에요. 위 이름은 계이름으로 쓴 기보음입니다.",
    };
  }

  /* ───────────── 음역 4구간: 오선 ───────────── */
  {
    const step = 6, bottomY = 176, x0 = 52;
    const yOfStep = (st) => bottomY - st * step;
    const diat = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
    const stepOf = (name) => { const mm = /^([A-G])[♯♭]?(\d)$/.exec(name); return (Number(mm[2]) * 7 + diat[mm[1]]) - (4 * 7 + diat.E); };
    const pts = [["E3", "chalumeau"], ["F♯4", "chalumeau"], ["G4", "throat"], ["A♯4", "throat"], ["B4", "clarion"], ["C6", "clarion"], ["C♯6", "altissimo"], ["A6", "altissimo"]];
    const gap = 48, startX = 112;
    let out = "";
    for (let i = 0; i < 5; i++) out += line(14, yOfStep(i * 2), 466, yOfStep(i * 2), { c: "staff" });
    // treble clef drawn as a line (no font glyph), spiral around the G line
    out += path("M1 3C5 3 6-4 1-5C-5-6-7 3-2 8C3 12 11 8 11-1C11-12 2-18-1-27C-4-36 0-46 4-46C8-46 9-39 5-31C3-26 3-14 3 0L2 17C1 25-3 28-7 25C-10 22-6 17-3 19", { c: "clefp", transform: `translate(${x0} ${yOfStep(2)})` });
    pts.forEach(([nm, reg], i) => {
      const x = startX + i * gap;
      const st = stepOf(nm);
      const y = yOfStep(st);
      if (st <= -2) for (let l = -2; l >= st - (st % 2 ? 1 : 0); l -= 2) out += line(x - 11, yOfStep(l), x + 11, yOfStep(l), { c: "staff" });
      if (st >= 10) for (let l = 10; l <= st; l += 2) out += line(x - 11, yOfStep(l), x + 11, yOfStep(l), { c: "staff" });
      out += ellipse(x, y, 6.6, 5, { c: `nh o rgn-${reg}`, transform: `rotate(-18 ${x} ${y})` });
      if (nm.includes("♯")) out += text(x - 17, y + 5, "♯", { anchor: "middle", c: "t16 tb" });
      out += text(x, 244, solfegeName(nm), { anchor: "middle", c: `t12 tb rt-${reg}` }) + text(x, 259, nm, { anchor: "middle", c: "t10 tm" });
    });
    [["chalumeau", 0, 1], ["throat", 2, 3], ["clarion", 4, 5], ["altissimo", 6, 7]].forEach(([r, a2, b2]) => {
      const xa = startX + a2 * gap - 22, xb = startX + b2 * gap + 22;
      out += rect(xa, 268, xb - xa, 22, { rx: 9, c: `rg-${r}` }) + text((xa + xb) / 2, 283, REGISTER_KO[r], { anchor: "middle", c: `t12 tb rt-${r}` });
    });
    F["registers-staff"] = {
      title: "음역의 경계 음을 오선에 표시", vb: [480, 300],
      desc: "높은음자리표 오선 위에 각 음역의 처음과 끝 음(E3, F샵4, G4, A샵4, B4, C6, C샵6, A6)을 표시한 그림",
      body: out,
      caption: "각 음역의 처음·끝 음을 오선에 찍었어요. 음표 아래는 계이름과 음 이름(기보음)입니다.",
    };
  }

  /* ───────────── 클라리온 = 샬뤼모 운지 + 레지스터 키 ───────────── */
  {
    const pairs = [["E3", "B4"], ["G3", "D5"], ["F4", "C6"]];
    const s = 1.7, colW = 146;
    let out = "";
    pairs.forEach(([lo, hi], i) => {
      const nLo = note(lo), nHi = note(hi);
      const x = 6 + i * colW;
      out += rect(x, 6, colW - 8, 276, { rx: 14, c: "pn" });
      out += place(clarinet(m, nLo.primary), x + 24, 50, s) + text(x + 24, 236, solfegeName(nLo.primaryName), { anchor: "middle", c: "t14 tb" }) + text(x + 24, 252, "샬뤼모", { anchor: "middle", c: "t11 tm" });
      out += text(x + 62, 140, "+", { anchor: "middle", c: "t24 tb ta" });
      out += place(clarinet(m, nHi.primary), x + 104, 50, s) + text(x + 104, 236, solfegeName(nHi.primaryName), { anchor: "middle", c: "t14 tb" }) + text(x + 104, 252, "클라리온", { anchor: "middle", c: "t11 tm" });
      const [kx, ky] = m.center(1);
      const [sx, sy] = toScreen(kx, ky, x + 104, 50, s);
      out += circle(sx, sy, 11, { c: "hl" });
      out += text(x + 62, 270, "레지스터 키 추가", { anchor: "middle", c: "t11 tb tr" });
    });
    F.twelfth = {
      title: "클라리온 = 샬뤼모 운지 + 레지스터 키", vb: [440, 288],
      desc: "E3과 B4, G3과 D5, F4와 C6의 운지를 나란히 놓고, 높은 음은 낮은 음의 운지에 레지스터 키만 더한 것임을 보여주는 그림",
      body: out,
      caption: "점선 동그라미가 더해진 레지스터 키(왼손 엄지)예요. 클라리온 14개 음(B4–C6)은 모두 12도 아래 샬뤼모 음의 운지에 이 키만 더하면 됩니다.",
    };
  }
  return F;
}
