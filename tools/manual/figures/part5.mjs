// Figures for sharing links, what is saved, sound / shortcut troubleshooting and the lesson loop.
// Facts come from the app's code: updateHash/restoreHash (address), persistSettings/persistQuizProgress (storage),
// shouldIgnoreKeyboardEvent/shortcutKindFromEvent (keyboard), soundingMidiForAudio (sound).
import { box, link } from "../lib/flow.mjs";
import { arrow, badge, circle, esc, line, pill, rect, tag, text } from "../lib/svg.mjs";
import { textWidth } from "../lib/ui.mjs";

export default function part5(m) {
  const F = {};
  /** Heading band: keeps the top-right corner (the zoom button) free of content. */
  const band = (label) => text(8, 22, label, { c: "t13 tb tm" });

  /* ───────────── 주소(URL)의 구조 ───────────── */
  {
    const rows = [
      [1, "자유 연주", [["note=Fs4", ["고른 음", "(파♯4)"], "pn3"], ["instrument=Bb", ["클라리넷 조", "(B♭)"], "pl"], ["alt=1", ["대체 운지", "(있을 때만)"], "pl wnp"]]],
      [2, "퀴즈", [["mode=quiz", ["퀴즈 모드"], "pn3"], ["bank=low", ["문제 은행", "(낮은 계이름)"], "pl"]]],
      [3, "멜로디", [["mode=melody", ["멜로디 모드"], "pn3"], ["song=airplane", ["곡", "(비행기)"], "pl"]]],
    ];
    let out = band("주소 끝의 # 뒤에 지금 화면이 적혀요");
    rows.forEach(([n, title, tokens], r) => {
      const y = 40 + r * 98;
      const by = y + 26;
      out += badge(n, 15, y + 12) + text(34, y + 16, title, { c: "t12 tb" });
      out += rect(34, by, 392, 30, { rx: 15, c: "pn2" }) + text(48, by + 19, "…html", { c: "t11 tm" }) + text(88, by + 20, "#", { c: "t14 tb tm" });
      let x = 104;
      tokens.forEach(([t, label, cls], i) => {
        const w = Math.ceil(textWidth(t, 12) * 0.86 + 16);
        out += rect(x, by + 4, w, 22, { rx: 11, c: cls }) + text(x + w / 2, by + 19, t, { anchor: "middle", c: "t12 tb" });
        label.forEach((l, k) => {
          out += text(x + w / 2, by + 47 + k * 12, l, { anchor: "middle", c: k === 0 ? "t10 tb" : "t10 tm" });
        });
        x += w;
        if (i < tokens.length - 1) {
          out += text(x + 8, by + 19, "&", { anchor: "middle", c: "t12 tb tm" });
          x += 16;
        }
      });
    });
    const fy = 40 + 3 * 98 + 2;
    out += badge(4, 15, fy + 10) + text(34, fy + 14, "화면을 옮길 때마다 주소가 저절로 바뀌어요", { c: "t12 tb" })
      + text(34, fy + 30, "‘뒤로 가기’ 기록은 늘어나지 않아요", { c: "t11 tm" });
    F["url-anatomy"] = {
      title: "주소(URL)에 담기는 화면 상태", vb: [440, fy + 44], cls: "narrow",
      desc: "트레이너 주소 끝의 # 뒤에 자유 연주에서는 note, instrument, alt 값이, 퀴즈에서는 mode=quiz와 bank 값이, 멜로디에서는 mode=melody와 song 값이 적히는 구조를 세 줄로 보여 주는 그림",
      body: out,
      caption: "주소의 # 뒤만 보면 지금 어떤 화면인지 알 수 있어요. 이 주소를 그대로 열면 같은 화면이 열려요.",
      notes: [
        [1, "자유 연주", "<code>note</code>는 고른 음이에요(예: <code>Fs4</code> = 파♯4, ♯은 s로 적고 ♭음은 같은 소리의 ♯ 이름을 써요). <code>instrument</code>는 <code>Bb</code> 또는 <code>A</code>, <code>alt=1</code>은 대체 운지예요."],
        [2, "퀴즈", "<code>bank</code>는 문제 은행이에요: <code>low</code> 낮은 계이름 · <code>high</code> 높은 계이름 · <code>semitone</code> 반음 · <code>all24</code> 전체 24음 · <code>all42</code> 심화 42음. 이 주소로 열면 그 은행의 새 퀴즈가 시작돼요."],
        [3, "멜로디", "<code>song</code>은 곡이에요: <code>airplane</code> 비행기 · <code>little-star</code> 반짝반짝 작은 별 · <code>butterfly</code> 나비야. 곡의 처음부터 열려요."],
        [4, "저절로 바뀌어요", "직접 고칠 필요가 없어요. 주소가 바뀌어도 ‘뒤로 가기’ 기록은 쌓이지 않아서, 뒤로 가기를 눌러도 앞 음으로 돌아가지 않아요."],
      ],
    };
  }

  /* ───────────── 링크로 공유하기 ───────────── */
  {
    const W = 124, XS = [10, 158, 306], Y = 52, H = 158;
    const card = (i, n, title, art, lines) => {
      const x = XS[i];
      let s = rect(x, Y, W, H, { rx: 12, c: "pn" }) + badge(n, x + 18, Y + 18) + text(x + 36, Y + 23, title, { c: "t13 tb" }) + art(x);
      lines.forEach((l, k) => { s += text(x + W / 2, Y + 128 + k * 14, l, { anchor: "middle", c: k === 0 ? "t11 tb" : "t10 tm" }); });
      return s;
    };
    const phone = (x, y) => rect(x, y, 34, 58, { rx: 7, c: "pl" }) + text(x + 17, y + 33, "파♯4", { anchor: "middle", c: "t11 tb" }) + line(x + 12, y + 7, x + 22, y + 7, { c: "ln" });
    const monitor = (x, y) => rect(x, y, 62, 42, { rx: 5, c: "pl" }) + text(x + 31, y + 25, "파♯4", { anchor: "middle", c: "t12 tb" }) + line(x + 31, y + 42, x + 31, y + 50, { c: "ln" }) + line(x + 21, y + 50, x + 41, y + 50, { c: "ln" });
    let out = band("특정 음을 링크로 보내는 방법");
    out += card(0, 1, "음 고르기", (x) => rect(x + 15, Y + 44, 100, 64, { rx: 12, c: "pn2" }) + text(x + 65, Y + 74, "파♯4", { anchor: "middle", c: "t20 tb" }) + text(x + 65, Y + 93, "F♯4", { anchor: "middle", c: "t11 tm" }), ["공유할 음을 골라요", "(예: 파♯4)"]);
    out += card(1, 2, "주소 복사", (x) => rect(x + 9, Y + 52, 112, 26, { rx: 13, c: "pn2" }) + text(x + 65, Y + 69, "…#note=Fs4&…", { anchor: "middle", c: "t10 tb" })
      + rect(x + 47, Y + 86, 24, 20, { rx: 4, c: "pl" }) + rect(x + 59, Y + 92, 24, 20, { rx: 4, c: "pn3" }), ["주소창의 주소를", "복사해요"]);
    out += card(2, 3, "열기", (x) => phone(x + 12, Y + 44) + monitor(x + 58, Y + 54), ["받은 사람이 열면", "같은 음이 열려요"]);
    out += arrow(`M${XS[0] + W + 2} ${Y + 79}H${XS[1] - 3}`, "a") + arrow(`M${XS[1] + W + 2} ${Y + 79}H${XS[2] - 3}`, "a");
    out += box(10, 226, 206, 54, "담겨요", ["음 · 클라리넷 조 · 대체 운지"], "ok", { size: "t12", subSize: "t10" })
      + box(224, 226, 206, 54, "안 담겨요", ["소리 · 테마 같은 내 설정"], "warn", { size: "t12", subSize: "t10" })
      + badge(4, 14, 226);
    F["share-flow"] = {
      title: "링크로 공유하기", vb: [440, 294], cls: "narrow",
      desc: "음을 고르고, 주소창의 주소를 복사하고, 받은 사람이 열면 같은 음이 열리는 세 단계. 아래에는 주소에 담기는 것(음, 클라리넷 조, 대체 운지)과 담기지 않는 것(소리, 테마 같은 개인 설정)이 있다",
      body: out,
      caption: "수업 자료나 메시지에 링크를 넣어 두면, 누르는 순간 그 음의 운지가 열려요.",
      notes: [
        [1, "음 고르기", "자유 연주에서 보여 주고 싶은 음을 골라요. 대체 운지가 있는 음은 보여 줄 쪽(기본·대체)도 골라요."],
        [2, "주소 복사", "브라우저 주소창의 주소를 그대로 복사해요. 주소는 음을 고를 때마다 저절로 바뀌어 있어요."],
        [3, "열기", "받은 사람이 그 주소를 열면 같은 음, 같은 클라리넷 조, 같은 운지가 열려요. 휴대폰과 컴퓨터 모두 같아요."],
        [4, "담기는 것 · 안 담기는 것", "주소에는 화면 상태만 담겨요. 소리 켬/끔이나 테마 같은 설정은 받은 사람의 기기 설정을 따라요. 퀴즈와 멜로디 링크는 그 모드의 처음 상태로 열려요."],
      ],
    };
  }

  /* ───────────── 저장되는 것 ───────────── */
  {
    const panel = (x, head, sub, headCls, items, kind) => {
      let s = rect(x, 52, 206, 202, { rx: 12, c: "pn" }) + text(x + 14, 76, head, { c: `t13 tb ${headCls}` }) + text(x + 14, 91, sub, { c: "t10 tm" });
      items.forEach(([a, b], i) => {
        const y = 100 + i * 50;
        s += rect(x + 12, y, 182, 42, { rx: 10, c: kind }) + text(x + 24, y + 18, a, { c: "t12 tb" }) + text(x + 24, y + 33, b, { c: "t10 tm" });
      });
      return s;
    };
    let out = band("이 기기에 남는 것과 남지 않는 것");
    out += panel(10, "저장돼요", "다음에 열어도 그대로예요", "tg", [["연주 설정", "조 · 음색 · 표기 · 테마 · 속도 · 소리"], ["퀴즈 기록", "끝낸 퀴즈의 정답 수 (음별)"], ["3D 보기 설정", "전환 속도 · 소매 · 누른 키 강조"]], "pl okp");
    out += panel(224, "저장 안 돼요", "창을 닫으면 사라져요", "tbad", [["진행 중인 퀴즈", "문제 · 남은 기회"], ["멜로디 재생 위치", "다시 열면 처음부터"], ["고른 음", "주소(#)에는 남아요"]], "pl wnp");
    out += badge(1, 16, 52) + badge(2, 230, 52)
      + rect(10, 266, 420, 34, { rx: 17, c: "pn3" }) + badge(3, 28, 283)
      + text(232, 288, "모두 이 기기·이 브라우저 안에만 있어요", { anchor: "middle", c: "t12 tb" });
    F["storage"] = {
      title: "저장되는 것과 저장되지 않는 것", vb: [440, 312], cls: "narrow",
      desc: "이 기기에 저장되는 연주 설정, 퀴즈 기록, 3D 보기 설정과 저장되지 않는 진행 중인 퀴즈, 멜로디 재생 위치, 고른 음(주소에는 남음)을 두 칸으로 나눠 보여 주는 그림. 아래에는 모두 이 기기 안에만 있다는 안내가 있다",
      body: out,
      caption: "설정과 기록은 이 기기의 브라우저에만 있어요. 다른 기기에서 열면 처음 상태예요.",
      notes: [
        [1, "저장돼요", "<b>연주 설정</b>은 바꾸는 즉시, <b>3D 보기 설정</b>도 바꾸는 즉시 저장돼요. <b>퀴즈 기록</b>은 퀴즈를 끝까지 풀었을 때 정답 수와 음별 기록이 쌓여요. 이 기록을 보여 주는 화면은 따로 없어요."],
        [2, "저장 안 돼요", "퀴즈를 풀다 말거나 멜로디 연주 중에 창을 닫으면 그 진행은 사라져요. 고른 음은 저장되지 않지만 주소(#)에 남아서, 새로 고쳐도 같은 음이 열려요."],
        [3, "이 기기 안에만", "설정과 기록은 서버로 보내지 않고, 다른 기기와 공유되지도 않아요. 브라우저가 저장을 막은 환경(일부 사생활 보호 모드 등)에서는 이번 방문 동안만 기억해요."],
      ],
    };
  }

  /* ───────────── 소리 문제 해결 ───────────── */
  {
    const AX = 10, AW = 210, FX = 262, FW = 168, BH = 56;
    const Q = [
      [50, "소리 켬으로 돼 있나요?", ["연주 설정 ▸ 보기·소리"], "소리 켬을 눌러요", ["꺼 두면 소리 장치를 안 열어요"]],
      [134, "숫자 단추를 눌러 봤나요?", ["페이지를 연 직후라면 확인해요"], "단추를 한 번 눌러요", ["누르기 전엔 브라우저가 막아요"]],
      [218, "기기 음량은 괜찮나요?", ["음량 · 무음 스위치 · 이어폰"], "기기에서 켜요", ["음량을 올리고 무음을 풀어요"]],
    ];
    let out = band("소리가 안 나요");
    Q.forEach(([y, qt, qs, ft, fs], i) => {
      out += box(AX, y, AW, BH, qt, qs, "ask", { size: "t12", subSize: "t10" })
        + box(FX, y, FW, BH, ft, fs, "warn", { size: "t12", subSize: "t10" })
        + link([[AX + AW + 2, y + BH / 2], [FX - 2, y + BH / 2]], { kind: "r", label: "아니요", at: [(AX + AW + FX) / 2, y + BH / 2 - 7], anchor: "middle" })
        + badge(i + 1, AX + 2, y + 2);
      if (i < Q.length - 1) out += link([[AX + AW / 2, y + BH + 2], [AX + AW / 2, y + 84 - 2]], { kind: "a", label: "예", at: [AX + AW / 2 + 9, y + BH + 18] });
    });
    out += link([[AX + AW / 2, 218 + BH + 2], [AX + AW / 2, 300]], { kind: "a", label: "예", at: [AX + AW / 2 + 9, 218 + BH + 18] })
      + box(10, 302, 420, 40, "그래도 안 나면 페이지를 새로 고치고 다시 눌러 봐요", [], "step", { size: "t12" });
    out += line(10, 360, 430, 360, { c: "lnd" }) + text(8, 378, "소리는 나는데 악보보다 낮아요", { c: "t13 tb tm" });
    out += box(AX, 394, AW, BH, "악보보다 낮게 들려요", ["B♭ 클라리넷 −2 · A 클라리넷 −3"], "ask", { size: "t12", subSize: "t10" })
      + box(FX, 394, FW, BH, "정상이에요", ["기보음 재생으로 바꿀 수 있어요"], "ok", { size: "t12", subSize: "t10" })
      + link([[AX + AW + 2, 394 + BH / 2], [FX - 2, 394 + BH / 2]], { kind: "g", label: "맞아요", at: [(AX + AW + FX) / 2, 394 + BH / 2 - 7], anchor: "middle" })
      + badge(4, AX + 2, 394);
    F["sound-flow"] = {
      title: "소리가 안 날 때 · 낮게 들릴 때", vb: [440, 464], cls: "narrow",
      desc: "소리가 안 날 때 확인할 세 가지(소리 켬 설정, 단추를 직접 눌러 보기, 기기 음량과 무음)를 차례로 묻는 흐름도와, 소리가 악보보다 낮게 들리는 것은 실음 재생이라 정상이라는 안내",
      body: out,
      caption: "위에서 아래로 차례로 확인해 보세요. 대부분 첫 번째나 세 번째에서 해결돼요.",
      notes: [
        [1, "소리 켬", "연주 설정의 <b>소리 끔</b> 상태에서는 소리가 나지 않고, 오디오 장치도 열지 않아요. <b>소리 켬</b>으로 바꿔요."],
        [2, "처음 한 번 누르기", "브라우저는 사용자가 직접 누르기 전에는 소리를 허락하지 않아요. 이 앱은 처음 음을 누를 때 소리를 준비해요. 페이지를 연 직후라면 숫자 단추를 한 번 눌러 보세요."],
        [3, "기기 쪽 확인", "기기의 음량, 무음(진동) 스위치, 이어폰·블루투스 연결을 확인해요."],
        [4, "낮게 들리는 것은 정상", "기본은 <b>실음 재생</b>이라 B♭ 클라리넷은 악보보다 반음 2개, A 클라리넷은 반음 3개 낮게 들려요. 악보 높이로 듣고 싶으면 연주 설정에서 <b>기보음 재생</b>으로 바꿔요."],
      ],
    };
  }

  /* ───────────── 단축키가 안 될 때 ───────────── */
  {
    const items = [
      ["입력·선택 칸에 커서가 있을 때", "예: ‘문제 은행’ 선택 칸. 화면 빈 곳을 누른 뒤 눌러요"],
      ["연주 설정이 열려 있을 때", "설정을 닫으면 다시 돼요"],
      ["한글 등을 입력기로 조합하는 중일 때", "조합을 끝낸 뒤에 눌러요"],
      ["⌘ 키(맥)나 Windows 키와 함께일 때", "다른 단축키와 겹치지 않게 쓰지 않아요"],
      ["수정 키를 둘 이상 함께 누를 때", "Ctrl · Shift · Alt 중 하나만 써요"],
      ["숫자 패드의 숫자 키", "키보드 윗줄의 숫자 키 1~7을 써요"],
    ];
    const icons = [
      (y) => rect(50, y + 11, 44, 22, { rx: 5, c: "pl" }) + line(60, y + 15, 60, y + 29, { c: "ar ar-a" }) + line(68, y + 22, 86, y + 22, { c: "ln" }),
      (y) => rect(52, y + 8, 40, 28, { rx: 6, c: "pl" }) + line(52, y + 17, 92, y + 17, { c: "ln" }) + line(58, y + 24, 82, y + 24, { c: "ln" }) + line(58, y + 29, 72, y + 29, { c: "ln" }),
      (y) => text(72, y + 28, "가", { anchor: "middle", c: "t16 tb" }) + line(60, y + 33, 84, y + 33, { c: "ar ar-a" }),
      (y) => rect(58, y + 10, 28, 24, { rx: 7, c: "pn2" }) + text(72, y + 27, "⌘", { anchor: "middle", c: "t14 tb" }),
      (y) => rect(52, y + 5, 40, 16, { rx: 5, c: "pn2" }) + text(72, y + 17, "Ctrl", { anchor: "middle", c: "t10 tb" }) + rect(52, y + 24, 40, 16, { rx: 5, c: "pn2" }) + text(72, y + 36, "Shift", { anchor: "middle", c: "t10 tb" }),
      (y) => rect(56, y + 8, 28, 28, { rx: 7, c: "pn2" }) + text(70, y + 28, "1", { anchor: "middle", c: "t15 tb" }) + circle(88, y + 10, 8, { c: "fillbad" }) + text(88, y + 14, "×", { anchor: "middle", c: "t12 tb tw" }),
    ];
    let out = band("숫자 단축키가 먹히지 않는 경우");
    items.forEach(([a, b], i) => {
      const y = 48 + i * 50;
      out += rect(10, y, 420, 44, { rx: 10, c: "pn2" }) + badge(i + 1, 26, y + 22) + icons[i](y)
        + text(108, y + 19, a, { c: "t12 tb" }) + text(108, y + 34, b, { c: "t10 tm" });
    });
    out += rect(10, 354, 420, 30, { rx: 15, c: "pn3" }) + badge(7, 28, 369) + text(232, 373, "그래도 안 되면 화면의 단추를 눌러요", { anchor: "middle", c: "t12 tb" });
    F["shortcut-trouble"] = {
      title: "단축키가 안 먹힐 때", vb: [440, 398], cls: "narrow",
      desc: "숫자 단축키가 동작하지 않는 여섯 가지 경우: 입력이나 선택 칸에 커서가 있을 때, 연주 설정이 열려 있을 때, 입력기로 글자를 조합하는 중일 때, 명령 키나 윈도 키와 함께일 때, 수정 키를 둘 이상 누를 때, 숫자 패드의 숫자를 쓸 때. 그래도 안 되면 화면 단추를 누른다",
      body: out,
      caption: "단축키가 안 될 때는 대부분 이 여섯 가지 중 하나예요.",
      notes: [
        [1, "입력·선택 칸", "글자를 입력하거나 목록을 고르는 칸에 커서가 있으면 키를 그 칸이 먼저 받아요. 화면의 빈 곳을 한 번 눌러 커서를 빼 주세요."],
        [2, "연주 설정이 열려 있을 때", "설정창이 열려 있는 동안에는 단축키를 받지 않아요. × 단추로 닫으면 다시 돼요."],
        [3, "입력기 조합 중", "한글 같은 글자를 입력기로 만드는 중에는 키를 단축키로 쓰지 않아요."],
        [4, "⌘ · Windows 키", "이 키를 함께 누르면 단축키로 쓰지 않아요. 맥의 ⌘ 키, 윈도의 Windows 키가 해당돼요."],
        [5, "수정 키 둘 이상", "<kbd>Ctrl</kbd>, <kbd>Shift</kbd>, <kbd>Alt</kbd>는 하나만 함께 눌러요. <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+숫자처럼 둘 이상이면 무시해요."],
        [6, "숫자 패드", "단축키는 키보드 윗줄의 숫자 키를 써요. 숫자 패드의 숫자 키는 인식하지 않아요."],
        [7, "그 밖에", "<kbd>AltGr</kbd> 조합은 쓰지 않아요. 키를 계속 누르고 있어도 처음 한 번만 인식하고, 다른 창으로 옮기면 누르고 있던 키는 풀려요. 안 될 때는 화면 단추가 같은 일을 해요."],
      ],
    };
  }

  /* ───────────── 수업 활용 루프 ───────────── */
  {
    const W = 190, H = 98;
    const step = (x, y, n, title, subs, chip) =>
      rect(x, y, W, H, { rx: 12, c: "pn" }) + badge(n, x + 20, y + 21) + text(x + 40, y + 26, title, { c: "t14 tb" })
      + subs.map((s, k) => text(x + 16, y + 48 + k * 14, s, { c: "t11 tm" })).join("")
      + pill(x + 12, y + 70, W - 24, 20, chip, { c: "pl rt", tc: "t10 tb" });
    let out = band("수업에서 이렇게 돌려 보세요 (제안)");
    out += step(10, 52, 1, "보여 주기", ["음을 고르면 손 모양과", "소리가 함께 나와요"], "자유 연주 · 3D 보기")
      + step(240, 52, 2, "따라 하기", ["내 악기로 같은 운지를", "잡고 소리를 맞춰 봐요"], "기본 ↔ 대체 운지")
      + step(240, 198, 3, "확인", ["계이름을 보고 단추로", "답해요 (기회 2번)"], "퀴즈 10문제")
      + step(10, 198, 4, "복습", ["틀린 음만 다시 풀고", "곡으로 이어 가요"], "틀린 문제만 다시 · 멜로디");
    out += arrow("M204 101H236", "a") + arrow("M335 152V194", "a") + arrow("M236 247H204", "a") + arrow("M105 194V152", "a")
      + text(220, 182, "↻", { anchor: "middle", c: "t20 tb ta" });
    out += text(220, 322, "한 번에 음을 몇 개만 골라 이 순서로 돌려요", { anchor: "middle", c: "t11 tb tm" });
    F["lesson-loop"] = {
      title: "수업 활용 흐름 (제안)", vb: [440, 336], cls: "narrow",
      desc: "보여 주기, 따라 하기, 확인, 복습의 네 단계를 시계 방향으로 도는 수업 활용 제안. 각 단계에 쓰는 앱 기능이 함께 적혀 있다: 자유 연주와 3D 보기, 기본과 대체 운지 비교, 퀴즈 10문제, 틀린 문제만 다시 풀기와 멜로디",
      body: out,
      caption: "수업 활용 제안이에요. 실제 수업 방식은 선생님이 정하시면 돼요.",
      notes: [
        [1, "보여 주기", "자유 연주에서 음을 고르면 손 모양, 키 색, 소리가 함께 나와요. 손 방향이 헷갈리면 3D 보기에서 돌려 가며 보여 줘요."],
        [2, "따라 하기", "학생이 자기 악기로 같은 운지를 잡아 봐요. 대체 운지가 있는 음은 기본과 대체를 번갈아 눌러 비교해요."],
        [3, "확인", "퀴즈는 화면에 나온 계이름을 단추로 찾는 연습이에요. 답한 뒤에는 그 음의 운지가 화면에 나와요. 문제 은행으로 범위를 조절해요."],
        [4, "복습", "결과 화면의 <span class=\"btn-ref\">틀린 문제만 다시</span>로 약한 음을 반복하고, 멜로디 모드로 곡 속에서 써 봐요."],
      ],
    };
  }

  return F;
}
