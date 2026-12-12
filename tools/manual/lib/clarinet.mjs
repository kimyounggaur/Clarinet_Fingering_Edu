// The clarinet drawing used by the figures. It is built from the SAME numbers as the app's 2D screen
// (COMPONENTS key rectangles, body shapes, hand positions), so the pictures look like the app.
// Coordinates below are the app's scene coordinates: x -34..34, y -21..84, viewer faces the player.
import { circle, ellipse, g, line, path, rect, tag, text, use } from "./svg.mjs";

const FINGER_ORDER = ["LT", "L1", "L2", "L3", "L4", "R1", "R2", "R3", "R4"];
/** Where the app puts each finger's label and the end of its leader line (scene coordinates). */
const LABEL_SPECS = [["LT", -29, -5, -12, 1], ["L1", 30, 1, 17, 3], ["L2", 30, 11, 19, 10], ["L3", 30, 20, 19, 17], ["L4", 30, 30, 17, 24], ["R1", -30, 34, -17, 35], ["R2", -30, 43, -19, 42], ["R3", -30, 52, -19, 49], ["R4", -30, 62, -17, 56], ["RT", 30, 49, 13, 48]];

const keyShape = (m, id) => {
  const [x, y, w, h] = m.COMPONENTS[id];
  return m.ROUND_IDS.has(id)
    ? ellipse(x + w / 2, y + h / 2, w / 2, h / 2, { id: `k${id}`, "vector-effect": "non-scaling-stroke" })
    : rect(x, y, w, h, { id: `k${id}`, rx: Math.min(m.HORIZONTAL_IDS.has(id) ? 1.45 : 1.15, w / 2, h / 2), "vector-effect": "non-scaling-stroke" });
};

/** Hidden <svg> with everything the figures reuse (<use href="#...">): body, keys, palms, arrow heads. Must stay in the page. */
export function sharedDefs(m) {
  const wood = `<linearGradient id="bodyWood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#111a20"/><stop offset=".45" stop-color="#35444f"/><stop offset=".72" stop-color="#11191f"/><stop offset="1" stop-color="#050a0e"/></linearGradient>`
    + `<linearGradient id="skinGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f8d8be"/><stop offset=".55" stop-color="#f1c19e"/><stop offset="1" stop-color="#e9ad86"/></linearGradient>`;
  const keys = m.COMPONENTS.map((_, id) => keyShape(m, id)).join("");
  const body = g(
    path("M-1.9-19.2h3.8l.8 4.9-.3 1.6h-4.8l-.3-1.6Z", { fill: "#12171c", stroke: "#071016", "stroke-width": ".8" })
    + rect(-3.1, -13.1, 6.2, 8.6, { rx: 1.5, fill: "url(#bodyWood)", stroke: "#111a21", "stroke-width": ".8" })
    + rect(-3, -4.7, 6, 31, { rx: 2.3, fill: "url(#bodyWood)", stroke: "#111a21", "stroke-width": ".82" })
    + rect(-3.25, 26, 6.5, 40.8, { rx: 2.3, fill: "url(#bodyWood)", stroke: "#111a21", "stroke-width": ".82" })
    + path("M-3.25 65.4-5.8 76Q0 81.2 5.8 76L3.25 65.4Z", { fill: "url(#bodyWood)", stroke: "#111a21", "stroke-width": ".9" })
    + path("M-3-4.8h6M-3.1 25.9h6.2M-3.2 65.3h6.4", { stroke: "#dce4e9", "stroke-width": "1" })
    + path("M-7-10v38.5M7.2 7v33.5M-7.2 32v35", { fill: "none", stroke: "#aebac3", "stroke-width": ".62" }),
    { id: "clar" },
  );
  const open = g(use("clar") + m.COMPONENTS.map((_, id) => use(`k${id}`, { c: "ko" })).join(""), { id: "clar-open" });
  const palms = path("M15.5-1.2C21.8-3.2 27 1.8 27.8 8c1 7.6-1.8 16.5-6.3 21.5-3.5 2.5-7.1-.1-8-4.7C12.2 18.2 12.9 6.1 15.5-1.2Z", { id: "palmL", fill: "url(#skinGrad)", stroke: "#a66c51", "stroke-width": ".72", opacity: ".9" })
    + path("M-15.2 31.2c-6.5-1-11.7 2.8-12.6 9.1-1.2 7.7 2.4 16.9 7.3 21.3 3.7 2.1 7-.8 7.7-5.4 1-6.7.3-18.8-2.4-25Z", { id: "palmR", fill: "url(#skinGrad)", stroke: "#a66c51", "stroke-width": ".72", opacity: ".9" });
  const markers = [["arr", "mk"], ["arra", "mk mka"], ["arrr", "mk mkr"], ["arro", "mk mko"], ["arrg", "mk mkg"], ["arrw", "mk mkw"]]
    .map(([id, c]) => tag("marker", { id, viewBox: "0 0 10 10", refX: 8, refY: 5, markerWidth: 4.2, markerHeight: 4.2, orient: "auto-start-reverse" }, path("M0 0L10 5L0 10Z", { c })))
    .join("");
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>${wood}${keys}${body}${open}${palms}${markers}</defs></svg>`;
}

/** The clarinet with some keys pressed (direct) or linked, in scene coordinates. */
export function clarinet(m, pattern = []) {
  const roles = pattern.length ? m.keyRoles(pattern) : new Map();
  const overlays = [...roles].map(([k, role]) => use(`k${k}`, { c: role === "linked" ? "kp kl" : "kp" })).join("");
  return use("clar-open") + overlays;
}

/** Same, as a small stand-alone <svg> for the fingering chart cards. */
export function miniClarinet(m, pattern, label) {
  return tag("svg", { viewBox: "-14 -21 27 104", role: "img", "aria-label": label, focusable: "false", c: "mini" }, clarinet(m, pattern));
}

const fingerPath = (m, finger, x, y) => {
  const [bx, by] = m.STARTS[finger];
  let c1x, c1y, c2x, c2y;
  if (finger === "LT") { c1x = -14; c1y = 1.2; c2x = x - 1.5; c2y = y; }
  else if (finger.startsWith("L")) { c1x = 13; c1y = by + (y - by) * 0.18; c2x = 8.2; c2y = y - 0.8; }
  else { c1x = -13; c1y = by + (y - by) * 0.18; c2x = -8.4; c2y = y - 0.8; }
  return `M${bx} ${by}C${c1x} ${c1y} ${c2x} ${c2y} ${x} ${y}`;
};

/**
 * Both hands in the "ready" pose of the app (every fingertip rests on its hole), in scene coordinates.
 * only: optional list of finger codes to draw (default all); labels: draw the finger codes with leader lines.
 */
export function restHands(m, { only = null, labels = true, hot = [] } = {}) {
  const draw = (f) => !only || only.includes(f);
  let out = use("palmL") + use("palmR");
  out += path("M8 43.5C12 43 14.4 46.8 13.1 50.4", { c: "fo", "stroke-width": 3.4 }) + path("M8 43.5C12 43 14.4 46.8 13.1 50.4", { c: "fs", "stroke-width": 2.6 })
    + rect(4.7, 45, 5, 1.5, { rx: 0.7, fill: "#c8d2d8", stroke: "#6f7e88", "stroke-width": ".45" });
  for (const f of FINGER_ORDER) {
    if (!draw(f)) continue;
    const [x, y] = m.REST[f];
    const d = fingerPath(m, f, x, y);
    const on = hot.includes(f);
    out += path(d, { c: "fo" + (on ? " on" : ""), "stroke-width": 3.4 }) + path(d, { c: "fs" + (on ? " on" : ""), "stroke-width": 2.6 })
      + ellipse(x, y, 2.2, 2.55, { c: "tip" }) + circle(x, y, 1.05, { c: "contact" + (on ? " on" : "") });
  }
  if (labels) {
    for (const [f, lx, ly, ex, ey] of LABEL_SPECS) {
      if (f !== "RT" && !draw(f)) continue;
      const on = hot.includes(f);
      out += path(`M${ex} ${ey}L${lx + (lx < 0 ? 1.5 : -1.5)} ${ly - 1}`, { c: "ld" + (on ? " on" : "") })
        + text(lx, ly, f, { anchor: lx < 0 ? "end" : "start", c: "fl" + (on ? " on" : "") });
    }
  }
  return out;
}

/** Draws `inner` (scene coordinates) into a box: maps scene point (0,0) to (tx,ty) and scales by s. */
export const place = (inner, tx, ty, s) => g(inner, { transform: `translate(${tx} ${ty}) scale(${s})` });

/** Convert a scene point to the screen coordinates produced by place(). */
export const toScreen = (x, y, tx, ty, s) => [tx + x * s, ty + y * s];

export { FINGER_ORDER, LABEL_SPECS, line };
