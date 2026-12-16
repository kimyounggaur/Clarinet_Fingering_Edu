// Figures for settings, sound (transposition), themes and keyboard shortcuts.
// Everything is drawn from the app's own labels and rules (settings dialog markup, midiFromButton, shortcut handlers).
import { keypad, segments, textWidth } from "../lib/ui.mjs";
import { solfegeName } from "../lib/model.mjs";
import { arrow, badge, circle, esc, g, line, path, pill, rect, tag, text } from "../lib/svg.mjs";
import { box } from "../lib/flow.mjs";

export default function part4(m) {
  const F = {};
  /** Heading band: keeps the top-right corner (the zoom button) free of content. */
  const band = (label) => text(8, 22, label, { c: "t13 tb tm" });
  const nameOf = (midi) => {
    const n = m.byMidi.get(midi);
    return n ? solfegeName(n.primaryName) : "–";
  };
  /** Bold lead + normal rest in one text line. */
  const lead = (x, y, bold, rest, { c = "t12", anchor } = {}) =>
    tag("text", { x, y, c, "text-anchor": anchor }, tag("tspan", { c: "tb" }, esc(bold)) + esc(rest));

  /* ───────────── 연주 설정 대화상자 ───────────── */
  {
    const X = 30, W = 380, IX = 44, IW = 352;
    let y = 98;
    let body = "";
    const sec = (n, label, rows) => {
      const top = y;
      let s = text(IX, y + 11, label, { c: "t11 tb tm" });
      y += 17;
      for (const [labels, on] of rows) {
        s += segments(IX, y, IW, 26, labels, on, { c: "t11" });
        y += 30;
      }
      y += 4;
      return s + badge(n, 15, top + 30);
    };
    body += sec(1, "클라리넷 조", [[["B♭ 클라리넷", "A 클라리넷"], 0]]);
    body += sec(2, "합성 음색", [[["클라리넷", "트럼펫"], 0]]);
    body += sec(3, "표기", [[["계이름+영문", "계이름", "영문"], 0]]);
    body += sec(4, "테마", [[["자동", "라이트", "다크"], 0]]);
    body += sec(5, "애니메이션 속도", [[["보통", "천천히", "즉시"], 0]]);
    body += sec(6, "보기·소리", [[["소리 켬", "실음 재생"], 0], [["손 가이드 켬", "손가락 라벨 켬"], [0, 1]]]);
    const footY = y + 2;
    const cardH = footY + 38 - 50;
    const card =
      rect(X, 50, W, cardH, { rx: 14, c: "pn" })
      + text(IX, 77, "연주 설정", { c: "t16 tb" })
      + circle(X + W - 24, 72, 12, { c: "pl" })
      + text(X + W - 24, 76.5, "×", { anchor: "middle", c: "t15 tb" })
      + line(X + 10, 90, X + W - 10, 90, { c: "ln" });
    const foot =
      line(X + 10, footY, X + W - 10, footY, { c: "ln" })
      + text(IX, footY + 16, "설정은 이 기기에 저장됩니다.", { c: "t10 tm" })
      + text(IX, footY + 29, "소리가 꺼져 있으면 오디오 장치를 열지 않습니다.", { c: "t10 tm" });
    F["settings-dialog"] = {
      title: "연주 설정 대화상자",
      vb: [440, footY + 38 + 10], cls: "narrow",
      desc: "화면 오른쪽 위의 톱니바퀴 단추로 여는 연주 설정 대화상자. 클라리넷 조, 합성 음색, 표기, 테마, 애니메이션 속도, 보기·소리의 여섯 묶음이 있고 기본으로 눌려 있는 단추가 진하게 표시되어 있다",
      body: band("⚙ 단추를 누르면 열리는 ‘연주 설정’") + card + body + foot,
      caption: "진하게 칠해진 단추가 처음(기본) 상태예요. 바꾼 설정은 이 기기에 저장돼서 다음에 열어도 그대로예요.",
      notes: [
        [1, "클라리넷 조", "두 가지 중에서 골라요: <b>B♭ 클라리넷</b>(기본), <b>A 클라리넷</b>. 운지는 그대로이고 실제로 나는 소리의 높이만 달라져요. (바로 아래 ‘소리와 이조’ 그림)"],
        [2, "합성 음색", "두 가지 중에서 골라요: <b>클라리넷</b>(기본), <b>트럼펫</b>. 소리만 바뀌고 운지와 이조는 위의 클라리넷 조를 그대로 따라요. 두 음색 모두 소리 파일 없이 브라우저가 그 자리에서 만들어요."],
        [3, "표기", "화면에 나오는 음 이름을 <b>계이름+영문</b>(파♯4 · F♯4), <b>계이름</b>만, <b>영문</b>만 중에서 골라요."],
        [4, "테마", "처음에는 <b>자동</b>이에요. 기기의 밝은·어두운 화면 설정을 따라가요. <b>라이트</b>·<b>다크</b>를 고르면 늘 그 모습이에요."],
        [5, "애니메이션 속도", "손가락이 움직이는 속도를 <b>보통</b> · <b>천천히</b> · <b>즉시</b>에서 골라요. 기기의 ‘모션 줄이기’ 설정도 자동으로 존중해요."],
        [6, "보기·소리", "켜고 끄는 스위치 네 개예요: 소리, <b>실음 재생</b> ↔ <b>기보음 재생</b>, 손 가이드, 손가락 라벨. 단추 글자가 지금 상태를 알려 줘요(예: 소리 켬 ↔ 소리 끔)."],
      ],
    };
  }

  /* ───────────── 소리와 이조 ───────────── */
  {
    const KX = 40, KW = 60, KT = 128, KH = 96, BW = 34, BH = 58;
    const whites = [["G3", "솔3"], ["A3", "라3"], ["B3", "시3"], ["C4", "도4"], ["D4", "레4"], ["E4", "미4"]];
    const blacks = [100, 160, 280, 340]; // G♯3 · B♭3 · C♯4 · D♯4 (centres)
    let out = band("기보음 ‘도4’를 불었을 때");
    // arcs: written C4 → sounding B♭3 (−2) and A3 (−3)
    out += arrow(`M250 ${KT - 4}C250 96 160 96 160 ${KT - 4}`, "g")
      + arrow(`M266 ${KT - 4}C266 52 130 52 130 ${KT - 4}`, "w")
      + text(205, 92, "−2", { anchor: "middle", c: "t13 tb tg" })
      + text(197, 60, "−3", { anchor: "middle", c: "t13 tb twarn" });
    whites.forEach(([L, S], i) => {
      const x = KX + i * KW;
      const cls = i === 3 ? "fillacc" : i === 1 ? "fillwarn" : "wk";
      out += rect(x, KT, KW, KH, { rx: 4, c: cls, ...(cls === "wk" ? {} : { stroke: "#71828f", "stroke-width": 1 }) });
      const tc = i === 3 ? "ta" : i === 1 ? "twarn" : "tm";
      out += text(x + KW / 2, KT + KH + 18, S, { anchor: "middle", c: `t11 tb ${tc}` }) + text(x + KW / 2, KT + KH + 32, L, { anchor: "middle", c: "t10 tm" });
    });
    blacks.forEach((cx, i) => {
      out += rect(cx - BW / 2, KT, BW, BH, { rx: 3, c: i === 1 ? "fillok" : "bkey" });
    });
    out += text(160, KT + BH - 10, "B♭3", { anchor: "middle", c: "t10 tb tw" });

    const rows = [
      [1, "fillacc", "기보음", " · 도4 (C4) — 악보에 적힌 음"],
      [2, "fillok", "B♭ 클라리넷의 실음", " · 시♭3 (B♭3) — 반음 2개 아래"],
      [2, "fillwarn", "A 클라리넷의 실음", " · 라3 (A3) — 반음 3개 아래"],
    ];
    rows.forEach(([n, cls, b, rest], i) => {
      const cy = 286 + i * 24;
      out += badge(n, 16, cy) + rect(36, cy - 7, 14, 14, { rx: 4, c: cls }) + lead(58, cy + 4.5, b, rest);
    });
    out += rect(10, 358, 420, 28, { rx: 14, c: "pn3" })
      + badge(3, 28, 372)
      + text(228, 376.5, "운지(손가락 모양)는 두 악기 모두 같아요", { anchor: "middle", c: "t12 tb" });
    out += badge(4, 16, 412)
      + pill(40, 398, 132, 28, "실음 재생", { c: "pl", tc: "t12 tb" })
      + text(196, 403, "누르면", { anchor: "middle", c: "t10 tm tb" })
      + arrow("M178 412H214", "")
      + pill(220, 398, 132, 28, "기보음 재생", { c: "pl on", tc: "t12 tb tw" })
      + text(106, 441, "기본", { anchor: "middle", c: "t10 tm" })
      + text(286, 441, "기보음 높이 그대로", { anchor: "middle", c: "t10 tm" });
    F["transposition"] = {
      title: "소리와 이조: 기보음과 실음", vb: [440, 452], cls: "narrow",
      desc: "건반 위에서 기보음 도4와, 그보다 반음 2개 아래인 B♭ 클라리넷의 실음 시♭3, 반음 3개 아래인 A 클라리넷의 실음 라3을 색으로 보여 주는 그림. 아래에는 운지가 같다는 안내와 실음 재생·기보음 재생 단추가 있다",
      body: out,
      caption: "클라리넷은 악보에 쓴 음보다 낮은 소리가 나는 악기예요. 이 앱의 운지는 모두 악보(기보음) 기준이에요.",
      notes: [
        [1, "기보음", "악보에 적힌 음이에요. 운지표와 이 앱의 모든 운지·계이름이 기보음을 기준으로 해요."],
        [2, "실음", "실제로 나는 소리예요. <b>B♭ 클라리넷</b>은 기보음보다 반음 2개, <b>A 클라리넷</b>은 반음 3개 낮아요."],
        [3, "운지는 같아요", "클라리넷 조를 바꿔도 손가락 모양은 그대로예요. 바뀌는 것은 소리 높이뿐이에요."],
        [4, "재생 방식", "기본은 <b>실음 재생</b>이에요. 연주 설정의 이 단추를 누르면 <b>기보음 재생</b>으로 바뀌어서, 클라리넷 조와 상관없이 악보에 적힌 높이 그대로 들려요."],
      ],
    };
  }

  /* ───────────── 테마 ───────────── */
  {
    const LIGHT = { paper: "#f2f5f7", card: "#ffffff", scene: "#f8fafb", ink: "#17212b", line: "#d5dee4", key: "#c12b43", accent: "#123d52", body: "#35444f" };
    const DARK = { paper: "#10161b", card: "#1a232b", scene: "#24313a", ink: "#e8eef2", line: "#40515e", key: "#ff7a8f", accent: "#8fc9dc", body: "#7d93a3" };
    const W = 124, H = 150;
    const mini = (x, y, P) => {
      let s = rect(x, y, W, H, { rx: 10, fill: P.paper, stroke: P.line, "stroke-width": 1.4 });
      s += rect(x + 6, y + 6, 112, 20, { rx: 6, fill: P.card, stroke: P.line })
        + rect(x + 11, y + 10, 12, 12, { rx: 4, fill: P.key })
        + rect(x + 28, y + 13, 42, 6, { rx: 3, fill: P.ink })
        + circle(x + 104, y + 16, 5, { fill: P.line });
      s += rect(x + 6, y + 32, 36, 14, { rx: 5, fill: P.accent })
        + rect(x + 46, y + 32, 36, 14, { rx: 5, fill: P.card, stroke: P.line })
        + rect(x + 86, y + 32, 32, 14, { rx: 5, fill: P.card, stroke: P.line });
      s += rect(x + 6, y + 52, 112, 52, { rx: 8, fill: P.scene, stroke: P.line })
        + rect(x + 54, y + 57, 16, 42, { rx: 5, fill: P.body })
        + circle(x + 62, y + 68, 4.5, { fill: P.card, stroke: P.line })
        + circle(x + 62, y + 80, 4.5, { fill: P.key })
        + circle(x + 62, y + 92, 4.5, { fill: P.card, stroke: P.line });
      for (let i = 0; i < 7; i++) {
        s += rect(x + 6 + i * 16, y + 110, 14, 34, { rx: 4, fill: i === 4 ? P.accent : P.card, stroke: i === 4 ? P.accent : P.line });
      }
      return s;
    };
    const xs = [10, 158, 306];
    const Y = 52;
    let out = band("테마 세 가지 (미리보기)");
    out += mini(xs[0], Y, LIGHT)
      + tag("clipPath", { id: "th-auto-clip" }, rect(xs[0] + 62, Y - 2, 70, H + 4))
      + g(mini(xs[0], Y, DARK), { "clip-path": "url(#th-auto-clip)" })
      + line(xs[0] + 62, Y + 2, xs[0] + 62, Y + H - 2, { c: "lnd" })
      + mini(xs[1], Y, LIGHT) + mini(xs[2], Y, DARK);
    const labels = [["자동", "기기 설정을 따라가요"], ["라이트", "늘 밝은 화면"], ["다크", "늘 어두운 화면"]];
    labels.forEach(([a, b], i) => {
      const cx = xs[i] + W / 2;
      out += text(cx, Y + H + 24, a, { anchor: "middle", c: "t13 tb" }) + text(cx, Y + H + 40, b, { anchor: "middle", c: "t10 tm" }) + badge(i + 1, xs[i] + 12, Y + H + 16);
    });
    const y3 = Y + H + 58;
    const pills = ["2D 트레이너", "3D 보기", "매뉴얼"];
    out += badge(4, 16, y3 + 13);
    let px = 36;
    pills.forEach((p) => {
      const w = Math.ceil(textWidth(p, 12) + 22);
      out += pill(px, y3, w, 26, p, { c: "pl rt", tc: "t12 tb" });
      px += w + 10;
    });
    out += text(px + 2, y3 + 17.5, "← 같은 테마를 따라가요", { c: "t11 tm" });
    F["themes"] = {
      title: "테마: 자동 · 라이트 · 다크", vb: [440, y3 + 36],
      desc: "연주 설정의 테마 세 가지를 작은 화면 미리보기로 보여 준다. 자동은 반쪽은 밝고 반쪽은 어두운 그림, 라이트는 밝은 화면, 다크는 어두운 화면이다. 아래에는 2D 트레이너, 3D 보기, 매뉴얼이 같은 테마를 따라간다는 표시가 있다",
      body: out,
      caption: "그림 속 미리보기는 설명을 위한 것이라 어느 테마로 보든 색이 바뀌지 않아요.",
      notes: [
        [1, "자동 (기본)", "기기가 밝은 화면이면 밝게, 어두운 화면(다크 모드)이면 어둡게 보여요. 기기 설정을 바꾸면 따라서 바뀌어요."],
        [2, "라이트", "기기 설정과 상관없이 늘 밝은 화면이에요."],
        [3, "다크", "기기 설정과 상관없이 늘 어두운 화면이에요. 어두운 곳에서 눈이 덜 부셔요."],
        [4, "같이 적용돼요", "연주 설정에서 <b>라이트</b>나 <b>다크</b>를 고르면 3D 보기와 이 매뉴얼도 같은 모습으로 열려요. <b>자동</b>일 때는 각 화면이 기기 설정을 그대로 따라가요."],
      ],
    };
  }

  /* ───────────── 숫자 단축키 표 ───────────── */
  {
    const SOL = ["도", "레", "미", "파", "솔", "라", "시"];
    const LX = 30, LW = 74, CX = 110, CP = 46, CW = 42;
    const HY = 48, RY = [92, 136, 180], RH = 38;
    let out = band("숫자 키 1–7 × 수정 키");
    out += text(LX, HY + 21, "숫자 키", { c: "t11 tb tm" });
    for (let i = 0; i < 7; i++) {
      const x = CX + i * CP;
      out += rect(x, HY, CW, 34, { rx: 8, c: "pl" })
        + text(x + CW / 2, HY + 15, String(i + 1), { anchor: "middle", c: "t13 tb" })
        + text(x + CW / 2, HY + 28, SOL[i], { anchor: "middle", c: "t10 tm" });
    }
    const defs = [
      [1, "Ctrl +", "낮은 음", 4, "natural"],
      [2, "Shift +", "높은 음", 5, "natural"],
      [3, "Alt +", "반음 ♯", 4, "sharp"],
    ];
    defs.forEach(([n, key, sub, octave, acc], r) => {
      const y = RY[r];
      out += badge(n, 15, y + RH / 2)
        + rect(LX, y, LW, RH, { rx: 9, c: "pn2" })
        + text(LX + LW / 2, y + 16, key, { anchor: "middle", c: "t12 tb" })
        + text(LX + LW / 2, y + 30, sub, { anchor: "middle", c: "t10 tm" });
      for (let d = 1; d <= 7; d++) {
        const x = CX + (d - 1) * CP;
        const midi = m.midiFromButton(octave, d, acc);
        const ok = m.validCombo(octave, d, acc);
        if (ok) {
          out += rect(x, y, CW, RH, { rx: 8, c: "pl" }) + text(x + CW / 2, y + RH / 2 + 4.5, nameOf(midi), { anchor: "middle", c: "t12 tb" });
        } else {
          out += rect(x, y, CW, RH, { rx: 8, c: "pl wnp" }) + text(x + CW / 2, y + RH / 2 + 4.5, `= ${nameOf(midi)}`, { anchor: "middle", c: "t11 tb tm" });
        }
      }
    });
    const ly = RY[2] + RH + 16;
    out += badge(4, 15, ly + 12) + rect(LX, ly, 42, 24, { rx: 8, c: "pl wnp" }) + text(LX + 21, ly + 16, "= 파4", { anchor: "middle", c: "t11 tb tm" })
      + text(LX + 52, ly + 16, "같은 소리의 다른 이름이라 안내만 나와요", { c: "t11 tm" });
    F["shortcut-grid"] = {
      title: "숫자 단축키 표", vb: [440, ly + 34], cls: "narrow",
      desc: "숫자 1부터 7까지에 Ctrl, Shift, Alt를 더했을 때 고르는 음의 표. Ctrl은 도4부터 시4까지, Shift는 도5부터 시5까지, Alt는 도♯4, 레♯4, 파♯4, 솔♯4, 라♯4를 고르고 3번과 7번은 파4와 도5와 같은 음이라는 안내만 나온다",
      body: out,
      caption: "표는 ‘반음 C4’(낮은 쪽) 상태일 때예요. ‘높은 C5’ 쪽이면 Alt 줄이 도♯5 · 레♯5 · 파♯5 · 솔♯5 · 라♯5로 바뀌어요.",
      notes: [
        [1, "Ctrl + 숫자", "낮은 자연음 <b>도4 ~ 시4</b>를 골라요. 키 하나로 옥타브와 변화표를 한 번에 맞춰요."],
        [2, "Shift + 숫자", "높은 자연음 <b>도5 ~ 시5</b>를 골라요."],
        [3, "Alt + 숫자", "♯이 붙은 반음을 골라요. 어느 옥타브인지는 ‘빠른 분류’의 세 번째 단추(<span class=\"btn-ref\">반음 C4</span> 또는 <span class=\"btn-ref\">반음 C5</span>)가 정해요."],
        [4, "3번과 7번", "미♯은 파, 시♯은 도와 같은 소리라서 새 음을 고르지 않고 ‘같은 음이에요’ 안내만 보여 줘요."],
      ],
    };
  }

  /* ───────────── 방향키와 + − ───────────── */
  {
    let out = band("수정 키 없이 쓰는 키");
    const cap = (x, y, label) => rect(x, y, 44, 44, { rx: 10, c: "pn2" }) + text(x + 22, y + 28, label, { anchor: "middle", c: "t18 tb" });
    // octave row
    out += badge(1, 15, 58) + text(34, 62, "옥타브", { c: "t12 tb" })
      + cap(34, 70, "↓") + segments(86, 70, 296, 44, ["3", "4", "5", "6"], 1, { c: "t13" }) + cap(390, 70, "↑");
    // accidental row
    out += badge(2, 15, 142) + text(34, 146, "변화표", { c: "t12 tb" })
      + cap(34, 154, "−") + segments(86, 154, 296, 44, ["♭", "♮", "♯"], 1, { c: "t13" }) + cap(390, 154, "+");
    out += text(34, 122, "아래로 한 칸", { c: "t10 tm" }) + text(430, 122, "위로 한 칸", { anchor: "end", c: "t10 tm" });
    out += text(34, 206, "낮은 쪽으로 한 칸", { c: "t10 tm" }) + text(430, 206, "높은 쪽으로 한 칸", { anchor: "end", c: "t10 tm" });
    // example chain
    const y0 = 244;
    out += badge(3, 15, y0 - 10) + text(34, y0 - 6, "예: 옥타브 4 · ♮ 에서 시작해서", { c: "t12 tb" });
    const chips = [
      ["옥타브 4", "변화표 ♮", "pl"],
      ["옥타브 5", "변화표 ♮", "pl"],
      ["옥타브 5", "변화표 ♯", "pl"],
      ["파♯5", "F♯5", "pn3"],
    ];
    const keys = ["↑", "+", "4"];
    const cw = 82, gap = 30;
    chips.forEach(([a, b, cls], i) => {
      const x = 10 + i * (cw + gap);
      const last = i === chips.length - 1;
      out += rect(x, y0 + 12, cw, 44, { rx: 10, c: cls })
        + text(x + cw / 2, y0 + 30, a, { anchor: "middle", c: last ? "t14 tb" : "t11 tb" })
        + text(x + cw / 2, y0 + 46, b, { anchor: "middle", c: "t10 tm" });
      if (!last) {
        const ax = x + cw;
        out += arrow(`M${ax + 3} ${y0 + 34}H${ax + gap - 3}`, "a")
          + rect(ax + gap / 2 - 11, y0 + 8, 22, 20, { rx: 6, c: "pn2" })
          + text(ax + gap / 2, y0 + 22, keys[i], { anchor: "middle", c: "t12 tb" });
      }
    });
    F["shortcut-keys"] = {
      title: "방향키와 + − 키", vb: [440, y0 + 70], cls: "narrow",
      desc: "위아래 화살표 키는 옥타브 3부터 6까지를 한 칸씩 오르내리고, 플러스와 마이너스 키는 변화표를 플랫, 제자리, 샤프 순서로 한 칸씩 바꾼다. 예시로 옥타브 4 제자리표에서 위 화살표, 플러스, 숫자 4를 차례로 누르면 파샵5가 선택된다",
      body: out,
      caption: "끝에 닿으면 더 가지 않고 멈춰요. 옥타브는 3~6, 변화표는 ♭~♯ 사이예요.",
      notes: [
        [1, "↑ ↓ — 옥타브", "<kbd>↑</kbd>는 옥타브를 한 칸 올리고 <kbd>↓</kbd>는 한 칸 내려요. 3에서 6 사이에서 움직여요."],
        [2, "+ − — 변화표", "<kbd>+</kbd>는 ♭ → ♮ → ♯ 쪽으로, <kbd>−</kbd>는 반대쪽으로 한 칸씩 바꿔요."],
        [3, "숫자로 고르기", "<kbd>1</kbd>~<kbd>7</kbd>을 수정 키 없이 누르면 지금 맞춰 둔 옥타브와 변화표로 그 계이름을 골라요. 누르고 있는 동안 소리가 나요. 없는 조합(예: 미♯)은 안내만 나와요."],
      ],
    };
  }

  /* ───────────── Ctrl+숫자가 안 될 때 ───────────── */
  {
    const KX = 34, KW = 396;
    let out = band("Ctrl + 숫자가 안 먹힐 때");
    out += badge(1, 16, 76)
      + rect(KX, 58, 52, 36, { rx: 9, c: "pn2" }) + text(KX + 26, 81, "Ctrl", { anchor: "middle", c: "t12 tb" })
      + text(KX + 64, 81, "+", { anchor: "middle", c: "t13 tb tm" })
      + rect(KX + 76, 58, 46, 36, { rx: 9, c: "pn2" }) + text(KX + 99, 81, "1~7", { anchor: "middle", c: "t12 tb" })
      + arrow(`M${KX + 130} 76H${KX + 162}`, "r")
      + box(KX + 166, 54, KW - 166, 44, "브라우저가 먼저 쓰는 키일 수 있어요", ["탭 이동에 쓰여 앱에 안 올 수 있어요"], "warn", { size: "t12", subSize: "t10" });
    out += arrow("M232 102V128", "a") + text(244, 120, "그럴 땐 화면 단추를 눌러요", { c: "t11 tb ta" });
    const kp = keypad(KX, 136, KW, { quick: 0, octave: 1, acc: 1, pressed: -1, compact: true });
    out += kp.svg;
    const [qx, qy, qw, qh] = kp.rows.quick, [px, py, pw, ph] = kp.rows.pad;
    out += rect(qx, qy, qw, qh, { rx: 9, c: "hl" }) + rect(px, py, pw, ph, { rx: 9, c: "hl" })
      + badge(2, 16, qy + qh / 2) + badge(3, 16, py + ph / 2);
    const endY = 136 + kp.h + 24;
    out += text(232, endY, "화면 단추는 브라우저와 상관없이 늘 같은 일을 해요", { anchor: "middle", c: "t12 tb" });
    F["reserved-key"] = {
      title: "Ctrl + 숫자가 안 될 때", vb: [440, endY + 16], cls: "narrow",
      desc: "Ctrl과 숫자를 함께 눌러도 소리가 안 나는 경우를 설명하는 그림. 브라우저가 그 키를 탭 이동에 쓰면 앱에 전달되지 않을 수 있으므로, 화면의 빠른 분류 단추와 숫자 단추를 누르면 같은 음을 고를 수 있다",
      body: out,
      caption: "단축키는 편의 기능이에요. 화면 단추는 어느 브라우저에서나 같은 일을 해요.",
      notes: [
        [1, "Ctrl + 숫자", "크롬·엣지 같은 일부 브라우저는 <kbd>Ctrl</kbd>+숫자를 탭 이동에 써서, 키가 앱까지 오지 않을 수 있어요."],
        [2, "빠른 분류 단추", "<span class=\"btn-ref\">낮은 C4</span>는 <kbd>Ctrl</kbd>+숫자, <span class=\"btn-ref\">높은 C5</span>는 <kbd>Shift</kbd>+숫자, <span class=\"btn-ref\">반음 C4</span>는 <kbd>Alt</kbd>+숫자와 같은 옥타브·변화표를 맞춰 줘요."],
        [3, "숫자 단추", "분류를 고른 다음 숫자 단추 <b>1~7</b>을 누르면 단축키와 같은 음이 골라져요. 키보드의 숫자 키(<kbd>1</kbd>~<kbd>7</kbd>)와 <kbd>↑</kbd> <kbd>↓</kbd> <kbd>+</kbd> <kbd>−</kbd>로 맞춰도 돼요."],
      ],
    };
  }

  return F;
}
