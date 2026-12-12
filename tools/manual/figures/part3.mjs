// Figures for the 3D chapter (6) and the fingering chart (7).
// The 3D pictures are REAL screenshots of the 3D page (assets/*.webp); numbers, outlines and arrows are drawn on top.
import { clarinet, place } from "../lib/clarinet.mjs";
import { box } from "../lib/flow.mjs";
import { KEY_NAME, REGISTER_KO, keyListName, solfegeName } from "../lib/model.mjs";
import { layout, photo } from "../lib/photos.mjs";
import { arrow, badge, circle, esc, line, ovArrow, ovBadge, path, pill, rect, tag, text } from "../lib/svg.mjs";
import { textWidth } from "../lib/ui.mjs";

export default function part3(m) {
  const F = {};
  const note = (id) => m.byId.get(id);
  /** Heading band at the top of a figure: keeps the top-right corner (the zoom button) free of content. */
  const band = (label) => text(8, 22, label, { c: "t13 tb tm" });

  /** The 3D page's finger chip: "왼손 엄지 · 엄지 구멍" (bold label), tinted by hand. */
  const chip3d = (x, y, label, keys, hand = "L", w = 0) => {
    const t = `${label} · ${keys}`;
    const cw = w || Math.ceil(textWidth(t, 11) + 16);
    const cls = hand === "S" ? "pl rt" : hand === "R" ? "pl rt" : "pl lt";
    const inner = tag("tspan", { c: "tb" }, esc(label)) + esc(` · ${keys}`);
    return { w: cw, svg: rect(x, y, cw, 21, { rx: 10.5, c: cls, opacity: hand === "S" ? 0.8 : null }) + tag("text", { x: x + cw / 2, y: y + 14.5, "text-anchor": "middle", c: "t11" }, inner) };
  };

  /* ───────────── 3D 화면 구성 ───────────── */
  {
    const S = 520 / 1280, X0 = 10, Y0 = 50;
    const L = layout.page;
    const R = ([x, y, w, h], pad = 0) => [X0 + x * S - pad, Y0 + y * S - pad, w * S + pad * 2, h * S + pad * 2];
    const U = (...rs) => {
      const x = Math.min(...rs.map((r) => r[0])), y = Math.min(...rs.map((r) => r[1]));
      return [x, y, Math.max(...rs.map((r) => r[0] + r[2])) - x, Math.max(...rs.map((r) => r[1] + r[3])) - y];
    };
    const ov = (r, pad = 2) => { const [x, y, w, h] = R(r, pad); return rect(x, y, w, h, { rx: 6, c: "ovf" }); };
    const bx = X0 + (L.info[0] + L.info[2]) * S - 26;
    const cy = (r) => Y0 + (r[1] + r[3] / 2) * S;
    const outlines = [L.back, L.manual, L.stage, U(...L.view), U(L.badge, L.noteTitle, L.noteMeta), U(L.prev, L.next, L.alt), U(L.chips, L.linked, L.legend), L.picker, L.cs4, L.opts].map((r) => ov(r)).join("");
    const badges = [
      [1, X0 + L.back[0] * S - 6, cy(L.back)], [1, X0 + L.manual[0] * S - 14, cy(L.manual)],
      [2, X0 + L.stage[0] * S + 16, Y0 + L.stage[1] * S + 16], [3, X0 + L.view[0][0] * S - 15, cy(L.view[0])],
      [4, bx, cy(L.noteTitle)], [5, X0 + (L.alt[0] + L.alt[2]) * S + 22, cy(L.alt)],
      [6, bx, Y0 + (L.chips[1] + L.chips[3] - 18) * S], [7, bx, Y0 + (L.picker[1] + 24) * S],
      [8, X0 + (L.cs4[0] + L.cs4[2]) * S - 1, Y0 + L.cs4[1] * S + 1], [9, bx, Y0 + (L.opts[1] + 24) * S],
    ].map(([n, x, y]) => ovBadge(n, x, y, 11)).join("");
    F["ui-3d"] = {
      title: "3D 보기 화면 구성", vb: [540, 662],
      desc: "3D 보기 페이지의 실제 화면에 번호를 붙인 해설도. 위쪽 헤더, 왼쪽 3D 화면과 시점 단추, 오른쪽의 음 정보 카드, 음 고르기 목록, 보기 설정 카드",
      body: text(10, 30, "3D 보기 페이지 (실제 화면)", { c: "t13 tb tm" }) + photo("3d-page", X0, Y0, 520) + outlines + badges,
      caption: "3D 보기 페이지(실제 화면). 폭이 넓은 화면에서는 3D 화면이 왼쪽, 정보와 목록이 오른쪽에 놓여요.",
      notes: [
        [1, "헤더", "왼쪽의 <span class=\"btn-ref\">← 2D 트레이너</span>는 지금 고른 음을 그대로 들고 2D 화면으로 돌아가고, 오른쪽의 <span class=\"btn-ref\">매뉴얼</span>은 이 설명서를 새 탭에서 열어요."],
        [2, "3D 화면", "클라리넷과 두 손이 입체로 보여요. 끌어서 돌리고, 두 손가락(핀치)이나 마우스 휠로 확대해요."],
        [3, "시점 단추", "<b>정면</b> · <b>왼손</b> · <b>오른손</b> · <b>뒤(엄지)</b> 네 가지 시점을 한 번에 바꿔요."],
        [4, "음 정보", "음역 배지, 계이름과 음 이름(도♯4 · C♯4), 같은 소리의 다른 이름, 기본·대체 운지 여부가 나와요."],
        [5, "음 이동 단추", "<b>◀ 이전 음</b> · <b>다음 음 ▶</b>은 반음씩 이동해요. 대체 운지가 있는 음이면 오른쪽 단추로 <b>기본 운지 ↔ 대체 운지</b>를 바꿔요."],
        [6, "손가락 칩과 색 안내", "어느 손가락이 어느 구멍·키를 누르는지 알려 줘요. 그 아래에 함께 닫히는 연동 키와 색 안내(빨강 = 누르는 키, 분홍 = 연동 키)가 있어요."],
        [7, "음 고르기", "시작(대기)과 네 음역의 모든 음이 단추로 있어요. 빨간 점은 대체 운지가 있는 음이에요."],
        [8, "지금 고른 음", "진하게 표시된 단추가 지금 3D 화면에 보이는 음이에요."],
        [9, "보기 설정", "전환 속도, 소매 보임·숨김, 누른 키 강조를 바꿔요. 이 설정은 이 기기에 저장돼요."],
      ],
    };
  }

  /* ───────────── 네 가지 시점 ───────────── */
  {
    const W = 212, xs = [6, 222];
    let tileNo = 0;
    const tile = (name, label, x, y, h) => pill(x + W / 2 - 54, y, 108, 24, label, { c: "pl on", tc: "t13 tb tw" }) + badge(++tileNo, x + W / 2 - 54 + 12, y + 12, 10)
      + photo(name, x, y + 32, W, h) + rect(x, y + 32, W, h, { rx: 14, c: "ln", fill: "none" });
    const hT = (W * 560) / 420, hS = W;
    F["views-4"] = {
      title: "네 가지 시점", vb: [440, 586], cls: "narrow",
      desc: "같은 음을 정면, 뒤(엄지), 왼손, 오른손 네 시점에서 본 3D 화면",
      body: tile("3d-front", "정면", xs[0], 6, hT) + tile("3d-back", "뒤(엄지)", xs[1], 6, hT)
        + tile("3d-left", "왼손", xs[0], 6 + 32 + hT + 12, hS) + tile("3d-right", "오른손", xs[1], 6 + 32 + hT + 12, hS),
      caption: "같은 음(도♯4)을 시점만 바꿔 본 모습. 시점 단추를 누르면 카메라가 부드럽게 움직여요.",
      notes: [
        [1, "정면", "처음에 보이는 시점이에요. 두 손 전체의 위치와 어느 구멍을 막는지 한눈에 봐요."],
        [2, "뒤(엄지)", "엄지가 닿는 뒤쪽을 보여 줘요. 엄지 구멍과 레지스터 키를 확인할 때 좋아요."],
        [3, "왼손", "왼손과 윗관을 크게 보여 줘요. 왼손 검지·중지·약지·새끼의 키를 자세히 볼 수 있어요."],
        [4, "오른손", "오른손과 아랫관을 크게 보여 줘요. 오른손 손가락과 새끼 레버를 자세히 볼 수 있어요."],
      ],
    };
  }

  /* ───────────── 돌리기·확대 ───────────── */
  {
    const W = 124, h = (W * 400) / 300, xs = [6, 158, 310], y0 = 82, py = 48;
    const mouse = (x, y, hot) => rect(x, y, 16, 24, { rx: 8, c: "pn2" }) + line(x, y + 10, x + 16, y + 10, { c: "ln" }) + line(x + 8, y, x + 8, y + 10, { c: "ln" })
      + (hot === "L" ? path(`M${x} ${y + 10}V${y + 8}A8 8 0 0 1 ${x + 8} ${y}V${y + 10}Z`, { c: "fillred" }) : rect(x + 6.5, y + 3, 3, 6, { rx: 1.5, c: "fillred" }));
    const two = (x, y) => circle(x + 3, y + 22, 4, { c: "fillred" }) + circle(x + 23, y + 4, 4, { c: "fillred" })
      + arrow(`M${x + 8} ${y + 17}L${x + 1} ${y + 25}`, "r") + arrow(`M${x + 18} ${y + 9}L${x + 25} ${y + 1}`, "r");
    const tile = (i, name, label, l1, l2) => pill(xs[i], py, W, 24, label, { c: i === 0 ? "pl" : "pl on", tc: i === 0 ? "t12 tb" : "t12 tb tw" }) + badge(i + 1, xs[i] + 12, py + 12, 10)
      + photo(name, xs[i], y0, W, h) + rect(xs[i], y0, W, h, { rx: 12, c: "ln", fill: "none" })
      + text(xs[i] + W / 2, y0 + h + 52, l1, { anchor: "middle", c: "t11 tb" }) + (l2 ? text(xs[i] + W / 2, y0 + h + 67, l2, { anchor: "middle", c: "t11 tm" }) : "");
    const dragArrow = ovArrow(`M${xs[1] + 22} ${y0 + 140}C${xs[1] + 48} ${y0 + 156} ${xs[1] + 78} ${y0 + 156} ${xs[1] + 104} ${y0 + 140}`) + circle(xs[1] + 22, y0 + 140, 4.5, { fill: "#b51f32", stroke: "#fff", "stroke-width": 1.5 });
    F.gestures = {
      title: "3D 화면 돌리기와 확대", vb: [440, 332], cls: "narrow",
      desc: "처음 정면 모습, 끌어서 돌린 모습, 휠이나 두 손가락으로 확대한 모습의 세 장면과 마우스·터치 조작 아이콘",
      body: band("마우스와 터치로 3D 화면 조작하기") + tile(0, "3d-front-small", "처음 모습", "‘정면’ 시점", "시점 단추를 누른 상태")
        + tile(1, "3d-rotated", "끌어서 돌리기", "마우스로 끌기", "손가락 한 개로 끌기") + dragArrow + mouse(xs[1] + W / 2 - 8, y0 + h + 6, "L")
        + tile(2, "3d-zoomed", "확대·축소", "휠 굴리기", "두 손가락 벌리기·오므리기") + mouse(xs[2] + W / 2 - 38, y0 + h + 6, "W") + two(xs[2] + W / 2 + 14, y0 + h + 6)
        + arrow(`M${xs[0] + W + 3} ${y0 + h / 2}H${xs[1] - 3}`, "a") + arrow(`M${xs[1] + W + 3} ${y0 + h / 2}H${xs[2] - 3}`, "a"),
      caption: "마음대로 돌려 보다가도, 아래의 시점 단추(예: 정면)를 누르면 그 시점으로 부드럽게 돌아와요.",
      notes: [
        [1, "처음 모습", "<b>정면</b> 시점으로 시작해요. 시점 단추 중 지금 시점이 진하게 표시돼요."],
        [2, "돌리기", "화면을 끌면 클라리넷 주위를 돌아볼 수 있어요. 끄는 순간 시점 단추의 선택 표시가 사라져요."],
        [3, "확대·축소", "마우스 휠을 굴리거나 두 손가락을 벌리면 확대, 오므리면 축소돼요. 손가락 끝의 모양까지 살펴보세요."],
      ],
    };
  }

  /* ───────────── 키 색: 누르는 키와 연동 키 ───────────── */
  {
    const W = 212, h = (W * 420) / 560, x0 = [6, 222], y0 = 82, py = 48;
    const k = W / 560;
    const ring = (cx, cy) => circle(cx, cy, 15, { c: "ovf" });
    const sw = (x, y, c, label) => rect(x, y, 16, 16, { rx: 5, c }) + text(x + 23, y + 12.5, label, { c: "t12 tb" });
    F["key-colors"] = {
      title: "키 색: 누르는 키와 연동 키", vb: [440, 310], cls: "narrow",
      desc: "미3을 왼손과 오른손 쪽에서 가까이 본 두 장면. 왼손 새끼가 누르는 E/B 레버는 빨강, 함께 닫히는 오른손 쪽 F/C 레버는 분홍으로 칠해져 있다",
      body: band("미3(E3) 한 음의 키 색") + pill(x0[0], py, W, 24, "미3 · 왼손 새끼가 누르는 키", { c: "pl red", tc: "t12 tb twf" }) + badge(1, x0[0] + 4, py + 12, 10) + pill(x0[1], py, W, 24, "미3 · 함께 닫히는 키", { c: "pl pink", tc: "t12 tb tdk" }) + badge(2, x0[1] + 4, py + 12, 10)
        + photo("3d-keys-red", x0[0], y0, W) + rect(x0[0], y0, W, h, { rx: 14, c: "ln", fill: "none" }) + photo("3d-keys-pink", x0[1], y0, W) + rect(x0[1], y0, W, h, { rx: 14, c: "ln", fill: "none" })
        + ring(x0[0] + 312 * k, y0 + 327 * k) + ring(x0[1] + 253 * k, y0 + 345 * k)
        + rect(30, y0 + h + 16, 380, 36, { rx: 10, c: "pn2" })
        + sw(44, y0 + h + 26, "fillred", "빨강 = 누르는 키") + sw(214, y0 + h + 26, "fillpink", "분홍 = 함께 닫히는 연동 키") + badge(3, 30, y0 + h + 34, 10),
      caption: "3D 화면의 키 색 규칙. 빨강은 손가락이 직접 누르는 키, 분홍은 직접 누르지 않아도 함께 닫히는 연동 키예요.",
      notes: [
        [1, "빨강", `손가락이 직접 누르는 키예요. 미3에서는 왼손 새끼가 <b>${KEY_NAME[15]}</b>를 눌러요.`],
        [2, "분홍", `손가락이 누르지 않아도 연동 장치 때문에 함께 닫히는 키예요. 미3에서는 오른손 쪽 <b>${KEY_NAME[24]}</b>가 해당돼요. 정보 카드에도 ‘함께 닫히는 연동 키’로 적혀요.`],
        [3, "2D 트레이너와 같은 규칙", "2D 화면에서도 누르는 키는 진한 빨강, 연동 키는 연한 빨강(점선 테두리)이에요."],
      ],
    };
  }

  /* ───────────── 보기 설정 ───────────── */
  {
    const seg = (x, y, w, label, on) => pill(x, y, w, 26, label, { c: on ? "pl on" : "pl", tc: on ? "t12 tb tw" : "t12 tb" });
    const W1 = 150, h1 = (W1 * 400) / 300, W2 = 206, h2 = (W2 * 315) / 420;
    const xs1 = [53, 237], xs2 = [8, 226];
    const frame = (x, y, w, h) => rect(x, y, w, h, { rx: 12, c: "ln", fill: "none" });
    // row 0: transition speed. Bars show how long the hand needs to change shape (the app's fade times: 0.18 s / 0.45 s / instant).
    const speeds = [["전환 보통", 0.18, "0.18초", true], ["천천히", 0.45, "0.45초", false], ["즉시", 0, "바로", false]];
    let row0 = "";
    speeds.forEach(([label, sec, t, on], i) => {
      const x = 30 + i * 120;
      row0 += seg(x, 8, 108, label, on) + rect(x, 44, 108, 8, { rx: 4, c: "fillacs" }) + rect(x, 44, Math.max(3, (sec / 0.45) * 108), 8, { rx: 4, c: "fillacc" })
        + text(x + 54, 70, t, { anchor: "middle", c: "t11 tb tm" });
    });
    row0 += badge(1, 42, 21, 10);
    const y1 = 78 + 40, y2 = y1 + h1 + 14 + 26 + 8 + 6;
    F["view-options"] = {
      title: "보기 설정으로 달라지는 모습", vb: [440, y2 + h2 + 12],
      desc: "전환 속도 세 단계의 길이와, 소매 보임·숨김, 누른 키 강조 켬·끔에 따라 3D 화면이 어떻게 달라지는지 비교한 실제 화면 네 장",
      body: row0
        + seg(xs1[0] + W1 / 2 - 52, y1 - 32, 104, "소매 보임", true) + badge(2, xs1[0] + W1 / 2 - 52 + 12, y1 - 19, 10) + seg(xs1[1] + W1 / 2 - 52, y1 - 32, 104, "소매 숨김", false)
        + photo("3d-sleeve-on", xs1[0], y1, W1) + frame(xs1[0], y1, W1, h1) + photo("3d-sleeve-off", xs1[1], y1, W1) + frame(xs1[1], y1, W1, h1)
        + seg(xs2[0] + W2 / 2 - 76, y2 - 32, 152, "누른 키 강조 켬", true) + badge(3, xs2[0] + W2 / 2 - 76 + 12, y2 - 19, 10) + seg(xs2[1] + W2 / 2 - 76, y2 - 32, 152, "누른 키 강조 끔", false)
        + photo("3d-keys-on", xs2[0], y2, W2) + frame(xs2[0], y2, W2, h2) + photo("3d-keys-off", xs2[1], y2, W2) + frame(xs2[1], y2, W2, h2),
      caption: "단추 이름은 지금 상태를 말해 줘요(예: 소매 보임 ↔ 소매 숨김). 설정은 이 기기에 저장돼서 다음에 열어도 그대로예요.",
      notes: [
        [1, "전환 속도", "<b>전환 보통</b> · <b>천천히</b> · <b>즉시</b> — 음을 바꿀 때 손 모양이 바뀌는 속도예요(막대가 길수록 천천히). <b>즉시</b>로 하면 시점 전환도 바로 바뀌어요. 컴퓨터가 ‘동작 줄이기’로 설정돼 있으면 처음부터 <b>즉시</b>로 시작해요."],
        [2, "소매", "손에 붙은 어두운 소매를 보이거나 숨겨요. 숨기면 손목 모양이 더 잘 보여요."],
        [3, "누른 키 강조", "켜면 누르는 키가 빨강, 연동 키가 분홍으로 칠해져요. 끄면 색 없이 손 모양만 보이니, 스스로 맞혀 보고 싶을 때 써 보세요."],
      ],
    };
  }

  /* ───────────── 기본·대체 운지 (3D) ───────────── */
  {
    const note3 = note("Ds4");
    const card = (x, y, w, alt) => {
      const inf = m.infoOf(note3, alt);
      const sol = solfegeName(note3.primaryName), enh = ` = ${solfegeName(note3.enharmonic)} (${note3.enharmonic})`;
      let out = rect(x, y, w, 262, { rx: 12, c: "pn" })
        + text(x + 12, y + 28, `${sol} · ${note3.primaryName}`, { c: "t16 tb" })
        + text(x + 12, y + 46, `${REGISTER_KO[note3.register]}${enh}`, { c: "t10 tm" })
        + text(x + 12, y + 59, `${alt ? "대체" : "기본"} 운지 · 기보음`, { c: "t10 tm" })
        + pill(x + 12, y + 70, 92, 26, alt ? "대체 운지" : "기본 운지", { c: alt ? "pl on" : "pl", tc: alt ? "t12 tb tw" : "t12 tb" });
      let cy = y + 106;
      const placed = [];
      for (const u of inf.uses) {
        const c = chip3d(x + 12, cy, u.label, keyListName(u.keys), u.code[0] === "R" ? "R" : "L");
        out += c.svg; placed.push({ key: `${u.code}|${u.keys.join()}`, x: x + 12, y: cy, w: c.w }); cy += 26;
      }
      out += chip3d(x + 12, cy, "오른손 엄지", "엄지받침(지지)", "S").svg; cy += 30;
      out += text(x + 12, cy + 4, inf.linked.length ? `함께 닫히는 연동 키: ${inf.linked.map((k) => KEY_NAME[k]).join(", ")}` : "함께 닫히는 연동 키 없음", { c: "t10 tm" });
      return { svg: out, placed };
    };
    const a = card(6, 48, 208, false), b = card(226, 48, 208, true);
    const diff = (mine, other) => mine.placed.filter((p) => !other.placed.some((q) => q.key === p.key)).map((p) => rect(p.x - 3, p.y - 3, p.w + 6, 27, { rx: 13, c: "ovf" })).join("");
    const W = 230, h = (W * 360) / 480;
    F["alt-3d"] = {
      title: "3D 화면의 기본·대체 운지", vb: [440, 48 + 262 + 14 + h + 34], cls: "narrow",
      desc: "레샵4의 기본 운지와 대체 운지에서 정보 카드의 손가락 칩이 어떻게 달라지는지 비교한 그림과 대체 운지의 3D 화면",
      body: band("레♯4(D♯4): 기본 운지와 대체 운지") + a.svg + b.svg + diff(a, b) + diff(b, a)
        + arrow("M214 162H226", "a")
        + photo("3d-alt-ds4", (440 - W) / 2, 48 + 262 + 14, W) + rect((440 - W) / 2, 48 + 262 + 14, W, h, { rx: 12, c: "ln", fill: "none" })
        + text(220, 48 + 262 + 14 + h + 22, "대체 운지 · 왼손 약지가 슬리버 키를 눌러요", { anchor: "middle", c: "t12 tb ta" })
        + badge(1, 6 + 120, 48 + 83, 10) + badge(1, 226 + 120, 48 + 83, 10)
        + [[a, b, 6], [b, a, 226]].map(([mine, other, cx]) => mine.placed.filter((p) => !other.placed.some((q) => q.key === p.key)).map((p) => badge(2, cx + 196, p.y + 10.5, 10)).join("")).join(""),
      caption: "레♯4(미♭4)의 두 운지. 점선으로 표시한 칩이 서로 다른 부분이에요. 슬리버 키의 손가락 배정은 앱의 모델을 따른 것이라 교재에 따라 다를 수 있어요.",
      notes: [
        [1, "바꾸는 방법", "<b>기본 운지</b> 단추를 누르면 <b>대체 운지</b>로 바뀌고, 다시 누르면 돌아와요. 3D 손 모양과 손가락 칩이 함께 바뀌어요."],
        [2, "무엇이 달라질까", "이 음에서는 기본 운지가 오른손 검지(사이드 키 4)를 쓰고, 대체 운지는 왼손 약지(슬리버 키)를 써서 1·2번 사이 캡이 함께 닫혀요."],
        [3, "대체 운지가 있는 음", "음 고르기 목록의 <b>빨간 점</b>으로 알아봐요. 대체 운지가 없는 음에서는 이 단추가 ‘기본 운지’로 흐리게 보이고 눌러도 바뀌지 않아요."],
      ],
    };
  }

  /* ───────────── 음 고르기 목록 ───────────── */
  {
    const X0 = 12, gap = 6, cols = 6, bw = (416 - gap * (cols - 1)) / cols, bh = 36;
    const groups = [["start", "시작"], ...["chalumeau", "throat", "clarion", "altissimo"].map((r) => [r, REGISTER_KO[r]])];
    let y = 10, out = "";
    const pos = {};
    const btn = (x, yy, main, sub, { on = false, dot = false } = {}) => rect(x, yy, bw, bh, { rx: 9, c: on ? "pl on" : "pl" })
      + text(x + bw / 2, yy + 16, main, { anchor: "middle", c: `t13 tb${on ? " tw" : ""}` }) + text(x + bw / 2, yy + 29, sub, { anchor: "middle", c: `t10${on ? " tw" : " tm"}` })
      + (dot ? circle(x + bw - 8, yy + 8, 3.2, { c: "fillred" }) : "");
    for (const [key, label] of groups) {
      out += text(X0, y + 9, label, { c: "t11 tb tm" });
      y += 16;
      if (key === "start") {
        out += btn(X0, y, "대기", "손 올려놓기"); pos.rest = [X0, y]; y += bh + gap;
      } else {
        const ns = m.DATA.filter((n) => n.register === key);
        ns.forEach((n, i) => {
          const x = X0 + (i % cols) * (bw + gap), yy = y + Math.floor(i / cols) * (bh + gap);
          const on = n.id === "Cs4";
          out += btn(x, yy, solfegeName(n.primaryName), n.primaryName, { on, dot: Boolean(n.alternate) });
          pos[n.id] = [x, yy];
        });
        y += Math.ceil(ns.length / cols) * (bh + gap);
        pos[`title-${key}`] = [X0, y];
      }
      y += 4;
    }
    const first = pos.E3, sel = pos.Cs4, rest = pos.rest;
    const titleY = 10 + 16 + bh + gap + 4 + 9; // y of the 샬뤼모 title text
    const badges = ovBadge(1, X0 + textWidth("샬뤼모", 11) + 16, titleY - 4, 10) + ovBadge(2, first[0], first[1] + bh / 2, 10) + ovBadge(3, first[0] + bw + gap + 4, first[1] + 4, 10)
      + ovBadge(4, sel[0], sel[1] + 2, 10) + ovBadge(5, rest[0] + bw + 4, rest[1] + bh / 2, 10);
    const kc = (x, y2, label) => rect(x, y2, 26, 22, { rx: 6, c: "pl" }) + text(x + 13, y2 + 15.5, label, { anchor: "middle", c: "t13 tb" });
    const footY = y + 6;
    const foot = kc(X0, footY, "←") + kc(X0 + 32, footY, "→") + text(X0 + 68, footY + 15, "키보드로 반음씩 이동 (E3 → A6)", { c: "t11 tb" })
      + circle(X0 + 8, footY + 40, 3.6, { c: "fillred" }) + text(X0 + 20, footY + 44, "빨간 점 = 대체 운지가 있는 음", { c: "t11 tm" });
    F["note-picker-3d"] = {
      title: "음 고르기 목록", vb: [440, footY + 56], cls: "tall",
      desc: "3D 보기의 음 고르기 목록을 본뜬 그림. 시작(대기)과 샬뤼모, 목음역, 클라리온, 알티시모 네 음역의 단추가 있고 대체 운지가 있는 음에는 빨간 점이 있으며 도샵4가 선택돼 있다",
      body: out + badges + foot,
      caption: "음 고르기 목록(그림은 실제 단추의 배치를 본뜬 거예요). 처음에는 ‘대기’(손을 올려놓은 준비 자세)가 선택돼 있어요.",
      notes: [
        [1, "음역별 묶음", `단추가 <b>${groups.slice(1).map((g) => g[1]).join(" · ")}</b> 네 음역으로 나뉘어 있어요. 맨 위의 <b>시작</b>에는 대기 단추가 있어요.`],
        [2, "음 단추", "굵은 글씨가 계이름, 아래 작은 글씨가 음 이름이에요. 눌러서 바로 그 음의 운지를 봐요."],
        [3, "빨간 점", "대체 운지가 있는 음이에요. 이런 음은 ‘기본 운지 ↔ 대체 운지’를 바꿔 볼 수 있어요."],
        [4, "선택한 음", "진하게 표시된 단추가 지금 3D 화면의 음이에요."],
        [5, "대기", "손가락을 구멍 위에 가볍게 올려 둔 준비 자세예요. 모든 구멍이 열려 있는 상태와는 달라요."],
      ],
    };
  }

  /* ───────────── 대기 자세 → 음을 고르면 ───────────── */
  {
    const W = 150, h = (W * 400) / 300, xs = [26, 264], py = 48, y0 = 82;
    const tile = (i, name, label, on, l1, l2) => pill(xs[i], py, W, 24, label, { c: on ? "pl on" : "pl", tc: on ? "t12 tb tw" : "t12 tb" }) + badge(i + 1, xs[i] + 12, py + 12, 10)
      + photo(name, xs[i], y0, W, h) + rect(xs[i], y0, W, h, { rx: 12, c: "ln", fill: "none" })
      + text(xs[i] + W / 2, y0 + h + 22, l1, { anchor: "middle", c: "t12 tb" }) + text(xs[i] + W / 2, y0 + h + 39, l2, { anchor: "middle", c: "t11 tm" });
    F["rest-pose"] = {
      title: "대기 자세와 음을 고른 모습", vb: [440, y0 + h + 52],
      desc: "3D 보기를 처음 열었을 때의 대기 자세(손가락을 구멍 위에 가볍게 올려 둔 모습)와, 도샵4를 고른 뒤 필요한 손가락이 키를 누른 모습을 정면에서 나란히 보여 주는 그림",
      body: band("3D 보기의 대기 자세") + tile(0, "3d-rest", "대기 · 손 올려놓기", true, "손가락이 구멍 위에", "가볍게 올려져 있어요")
        + tile(1, "3d-front-small", "도♯4를 고르면", false, "필요한 손가락이", "구멍과 키를 눌러요")
        + arrow(`M${xs[0] + W + 6} ${y0 + h / 2}H${xs[1] - 6}`, "a") + text((xs[0] + W + xs[1]) / 2, y0 + h / 2 - 8, "음 고르기", { anchor: "middle", c: "t11 tb ta" }),
      caption: "같은 정면 시점에서 본 모습이에요. 왼쪽은 처음 열었을 때, 오른쪽은 도♯4(C♯4)를 고른 뒤예요.",
      notes: [
        [1, "대기 자세", "주소에 음이 없이 3D 보기를 열면 이 모습으로 시작해요. 손가락을 구멍 위에 가볍게 올려 둔 준비 자세로, 모든 구멍이 열려 있는 상태와는 달라요."],
        [2, "음을 고르면", "고른 음에 필요한 손가락이 움직여 구멍과 키를 눌러요. 움직이는 속도는 보기 설정의 전환 속도로 바꿀 수 있어요."],
        [3, "대기로 돌아가기", "음 고르기 목록 맨 위 ‘시작’의 <b>대기</b> 단추를 누르면 언제든 이 자세로 돌아와요."],
      ],
    };
  }

  /* ───────────── 휴대폰에서 보기 ───────────── */
  {
    const W = 196, h = (W * 844) / 390, xs = [14, 230], y0 = 40, k = W / 390;
    const P = layout.phone;
    const stageBox = (x) => rect(x + P.stage[0] * k - 2, y0 + P.stage[1] * k - 2, P.stage[2] * k + 4, P.stage[3] * k + 4, { rx: 8, c: "ovf" });
    const frame = (x) => rect(x, y0, W, h, { rx: 18, c: "ln", fill: "none", "stroke-width": 2 });
    F["phone-3d"] = {
      title: "휴대폰에서 3D 보기", vb: [440, y0 + h + 12], cls: "narrow",
      desc: "휴대폰 세로 화면의 3D 보기. 맨 위에서 시작한 화면과, 아래로 스크롤해도 3D 화면이 위에 고정되어 있는 화면을 나란히 비교",
      body: pill(xs[0] + W / 2 - 60, 6, 120, 26, "화면 맨 위", { c: "pl", tc: "t12 tb" }) + pill(xs[1] + W / 2 - 60, 6, 120, 26, "아래로 스크롤", { c: "pl on", tc: "t12 tb tw" })
        + photo("3d-phone-top", xs[0], y0, W) + frame(xs[0]) + photo("3d-phone-scrolled", xs[1], y0, W) + frame(xs[1])
        + stageBox(xs[0]) + stageBox(xs[1])
        + ovBadge(1, xs[0] + 322 * k, y0 + 28 * k, 11) + ovBadge(2, xs[0] + P.stage[0] * k + 14, y0 + P.stage[1] * k + 14, 11) + ovBadge(2, xs[1] + P.stage[0] * k + 14, y0 + P.stage[1] * k + 14, 11)
        + ovBadge(3, xs[1] + 360 * k, y0 + 498 * k, 11)
        + ovArrow(`M${xs[0] + W + 4} ${y0 + h * 0.62}H${xs[1] - 4}`),
      caption: "폰을 세로로 든 화면(실제 화면). 3D 화면이 헤더 아래에 붙어 있어, 아래 목록에서 음을 골라도 손 모양이 계속 보여요.",
      notes: [
        [1, "? 단추", "화면이 좁으면(폭 479px 이하) ‘매뉴얼’ 글자 대신 <b>?</b> 모양으로 바뀌어요. 누르면 설명서가 새 탭에서 열려요."],
        [2, "고정된 3D 화면", "폭 960px 미만의 화면에서는 3D 화면이 헤더 아래에 고정돼요. 목록을 스크롤해도 사라지지 않아요."],
        [3, "스크롤되는 목록", "음 정보, 음 고르기, 보기 설정이 3D 화면 아래에서 위로 올라와요. 시점 단추도 3D 화면과 함께 남아 있어요."],
      ],
    };
  }

  /* ───────────── 3D가 안 나올 때 ───────────── */
  {
    const rows = [
      ["정상", "ok", "3D 화면이 나타나요", ["끌어서 돌려 보세요"]],
      ["파일을 바로 열었을 때", "warn", "‘GLB 파일 직접 열기’ 단추가 나와요", ["clarinet_hands_fingering_web.glb", "(약 7MB)를 골라 주세요"]],
      ["모델 파일을 못 찾을 때", "warn", "같은 단추로 GLB 파일을 골라요", ["‘3D 모델 파일을 찾지 못했어요’", "안내가 함께 나와요"]],
      ["WebGL을 못 쓰는 기기", "bad", "‘3D(WebGL)를 사용할 수 없어요’", ["2D 트레이너를 이용해 주세요"]],
    ];
    const y0 = 104, rh = 60, gapY = 12;
    let out = box(130, 8, 180, 34, "3D 보기 열기", [], "step") + arrow("M220 42V52", "")
      + box(100, 52, 240, 38, "3D 모델(GLB) 불러오기", ["막대와 ‘3D 모델 불러오는 중…’"], "ask");
    const trunkX = 22;
    out += path(`M100 71H${trunkX}V${y0 + 3 * (rh + gapY) + rh / 2}`, { c: "ar" });
    rows.forEach(([cond, kind, title, sub], i) => {
      const y = y0 + i * (rh + gapY);
      out += arrow(`M${trunkX} ${y + rh / 2}H34`, "")
        + rect(36, y + rh / 2 - 17, 136, 34, { rx: 17, c: kind === "ok" ? "pl okp" : kind === "bad" ? "pl badp" : "pl wnp" })
        + text(36 + 68, y + rh / 2 + 4.5, cond, { anchor: "middle", c: "t11 tb" })
        + arrow(`M174 ${y + rh / 2}H190`, kind === "bad" ? "r" : "a")
        + box(192, y, 240, rh, title, sub, kind, { size: "t12", subSize: "t10" });
      if (i === 1 || i === 3) out += badge(i === 1 ? 1 : 2, 38, y + rh / 2 - 17);
    });
    F["trouble-3d"] = {
      title: "3D 화면이 안 나올 때", vb: [440, y0 + 4 * (rh + gapY)], cls: "narrow",
      desc: "3D 보기를 열었을 때 정상, 파일을 바로 열었을 때, 모델 파일을 못 찾을 때, WebGL을 못 쓸 때 각각 무엇이 나타나고 어떻게 해결하는지 보여 주는 흐름도",
      body: out,
      caption: "웹 주소(서버)로 열면 모델 파일을 자동으로 불러와요. 컴퓨터에서 파일을 바로 열었다면 GLB 파일을 직접 골라 주세요.",
      notes: [
        [1, "파일을 바로 열었을 때", "브라우저 보안 때문에 3D 모델을 자동으로 불러올 수 없어요. <b>GLB 파일 직접 열기</b> 단추로 <code>assets</code> 폴더의 GLB 파일을 고르거나, 웹 주소로 열어 주세요."],
        [2, "WebGL을 못 쓸 때", "오래된 기기나 그래픽 기능이 꺼진 브라우저에서는 3D를 보여 줄 수 없어요. 2D 트레이너는 그대로 쓸 수 있어요."],
      ],
    };
  }

  /* ───────────── 운지표 읽는 법 ───────────── */
  {
    const card = (x, y, w, n, alts) => {
      const variants = [[false, "기본"], ...(alts && n.alternate ? [[true, "대체"]] : [])];
      const s = 1.95, h = 292;
      let out = rect(x, y, w, h, { rx: 14, c: "pn" });
      const pairW = variants.length * 82 + (variants.length - 1) * 14;
      variants.forEach(([alt, lab], i) => {
        const cx = x + (w - pairW) / 2 + i * 96 + 41;
        if (n.alternate) out += text(cx, y + 24, lab, { anchor: "middle", c: "t11 tb tm" });
        out += place(clarinet(m, m.patternOf(n, alt)), cx, y + 36 + 21 * s, s);
      });
      out += text(x + w / 2, y + h - 26, `${solfegeName(n.primaryName)}${n.enharmonic ? ` / ${solfegeName(n.enharmonic)}` : ""}`, { anchor: "middle", c: "t15 tb" })
        + text(x + w / 2, y + h - 9, `${n.primaryName}${n.enharmonic ? ` · ${n.enharmonic}` : ""}`, { anchor: "middle", c: "t11 tm" });
      return out;
    };
    const A = note("Ds4"), B = note("G3");
    F["chart-howto"] = {
      title: "운지표 카드 읽는 법", vb: [440, 304], cls: "narrow",
      desc: "레샵4의 기본·대체 운지 두 그림과 대체 운지가 없는 솔3의 한 그림으로 보는 운지표 카드. 빨간 키는 누르는 키, 점선의 연한 빨강은 함께 닫히는 연동 키",
      body: card(8, 6, 250, A, true) + card(274, 6, 158, B, false)
        + ovBadge(1, 22, 20, 11) + ovBadge(2, 58, 19, 11) + ovBadge(3, 44, 124, 11) + ovBadge(4, 22, 266, 11) + ovBadge(5, 274 + 158 - 18, 266, 11),
      caption: "한 칸이 한 음이에요. 음이 낮은 쪽부터 오른쪽으로 놓여요.",
      notes: [
        [1, "카드 한 장 = 음 하나", "카드 한 장이 음 하나예요. 음역마다 낮은 음에서 높은 음 순서로 이어져요."],
        [2, "기본 · 대체", "대체 운지가 있는 음은 기본 운지와 나란히 보여요. 없는 음은 그림이 한 개예요."],
        [3, "키 색", "진한 빨강 = 손가락이 직접 누르는 키, 연한 빨강 점선 = 함께 닫히는 연동 키, 흰색 = 열린 키예요."],
        [4, "이름", "굵은 글씨가 계이름(같은 소리의 다른 이름은 ‘/’로 함께), 아래 작은 글씨가 음 이름이에요."],
        [5, "누르면 앱으로", "카드의 그림을 누르면 트레이너에서 그 음의 운지가 열려요. 손가락 배정과 소리도 바로 확인할 수 있어요."],
      ],
    };
  }

  return F;
}
