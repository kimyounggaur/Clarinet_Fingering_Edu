// Wireframe pieces that look like the app's screen parts (header, mode bar, keypad, chips …).
// Used by several figures so the same part always looks the same.
import { circle, g, rect, text } from "./svg.mjs";

/** App header bar: brand on the left, buttons on the right. buttons = [{label, w, on?}] drawn right to left order given left→right. */
export function appHeader(x, y, w, { title = "클라리넷 운지 트레이너", buttons = [], h = 34, mark = true } = {}) {
  let out = rect(x, y, w, h, { rx: 9, c: "pn2" });
  let bx = x + w - 6;
  const drawn = [];
  for (const b of [...buttons].reverse()) {
    bx -= b.w;
    drawn.unshift({ ...b, x: bx });
    bx -= 5;
  }
  if (mark) out += rect(x + 7, y + h / 2 - 9, 18, 18, { rx: 6, c: "fillred" }) + text(x + 16, y + h / 2 + 4.5, "♪", { anchor: "middle", c: "t12 tw" });
  out += text(x + (mark ? 31 : 10), y + h / 2 + 4.5, title, { c: "t12 tb" });
  for (const b of drawn) {
    out += rect(b.x, y + 5, b.w, h - 10, { rx: 7, c: b.on ? "pl on" : "pl" }) + text(b.x + b.w / 2, y + h / 2 + 4, b.label, { anchor: "middle", c: `t11 tb${b.on ? " tw" : ""}` });
  }
  return { svg: out, buttons: drawn };
}

/** Row of segmented buttons. labels[i]; `on` = index (or indexes) pressed. */
export function segments(x, y, w, h, labels, on = -1, { c = "t12", gap = 4 } = {}) {
  const sel = new Set([].concat(on));
  const bw = (w - gap * (labels.length - 1)) / labels.length;
  let out = "";
  labels.forEach((l, i) => {
    const bx = x + i * (bw + gap);
    const act = sel.has(i);
    out += rect(bx, y, bw, h, { rx: 7, c: act ? "pl on" : "pl" });
    const lines = Array.isArray(l) ? l : [l];
    lines.forEach((ln, j) => {
      out += text(bx + bw / 2, y + h / 2 + 4 + (j - (lines.length - 1) / 2) * 13, ln, { anchor: "middle", c: `${c} tb${act ? " tw" : ""}` });
    });
  });
  return out;
}

const SOL = ["도", "레", "미", "파", "솔", "라", "시"];

/**
 * The keypad card of the free-play screen: quick classes, octave, accidental, and the seven number keys.
 * Returns { svg, h, rows:{quick,octave,acc,pad} } so callouts can point at the rows.
 */
export function keypad(x, y, w, { quick = 0, octave = 1, acc = 1, pressed = -1, compact = false, label = true } = {}) {
  const pad = 8, rh = compact ? 22 : 26, gap = 6;
  const lw = label ? 54 : 0;
  const sx = x + pad + lw, sw = w - pad * 2 - lw;
  let cy = y + pad;
  const rows = {};
  let out = rect(x, y, w, 10, { rx: 12, c: "pn" }); // placeholder, resized below
  const row = (key, name, labels, on, h = rh) => {
    rows[key] = [x + 4, cy - 2, w - 8, h + 4];
    if (label) out += text(x + pad, cy + h / 2 + 4, name, { c: "t11 tm tb" });
    out += segments(sx, cy, sw, h, labels, on, { c: "t11" });
    cy += h + gap;
  };
  row("quick", "빠른 분류", [["낮은", "C4"], ["높은", "C5"], ["반음", "C4"]], quick, compact ? 30 : 34);
  row("octave", "옥타브", ["3", "4", "5", "6"], octave);
  row("acc", "변화표", ["♭", "♮", "♯"], acc);
  cy += 2;
  const kw = (w - pad * 2 - 4 * 6) / 7, kh = compact ? 40 : 48;
  rows.pad = [x + 4, cy - 3, w - 8, kh + 6];
  for (let i = 0; i < 7; i++) {
    const kx = x + pad + i * (kw + 4);
    const act = i === pressed;
    out += rect(kx, cy + (act ? 2 : 0), kw, kh, { rx: 8, c: act ? "pl on" : "pl" })
      + text(kx + kw / 2, cy + kh / 2 - 1 + (act ? 2 : 0), String(i + 1), { anchor: "middle", c: `t15 tb${act ? " tw" : ""}` })
      + text(kx + kw / 2, cy + kh / 2 + 14 + (act ? 2 : 0), SOL[i], { anchor: "middle", c: `t11 tb${act ? " tw" : " tm"}` });
  }
  cy += kh + pad;
  const h = cy - y;
  out = out.replace(/^<rect[^>]*\/>/, rect(x, y, w, h, { rx: 12, c: "pn" }));
  return { svg: out, h, rows };
}

/** Rough text width at `px` size: Hangul is about one em wide, Latin letters ~0.62 em, spaces and middle dots narrow. */
export const textWidth = (s, px = 11) => [...String(s)].reduce((a, ch) => a + (/[\u3131-\uD79D]/.test(ch) ? px * 1.03 : ch === " " ? px * 0.32 : ch === "·" ? px * 0.42 : px * 0.64), 0);

/** A small finger chip like the app's ("L1 · 왼손 검지"). */
export function chip(x, y, label, { right = false, w = 0 } = {}) {
  const cw = w || Math.max(40, Math.ceil(textWidth(label, 11) + 14));
  return { svg: rect(x, y, cw, 20, { rx: 10, c: right ? "pl on" : "pl red" }) + text(x + cw / 2, y + 14, label, { anchor: "middle", c: right ? "t11 tb tw" : "t11 tb twf" }), w: cw };
}

/** Register badge pill. */
export function regBadge(x, y, key, label, w = 54) {
  return rect(x, y, w, 20, { rx: 10, c: `rg-${key}` }) + text(x + w / 2, y + 14, label, { anchor: "middle", c: `t11 tb rt-${key}` });
}

/** A phone-sized hand/finger "tap" marker: ring + dot. */
export const tapMark = (x, y) => g(circle(x, y, 13, { c: "tapr" }) + circle(x, y, 4.5, { c: "tapd" }), { c: "tap" });
