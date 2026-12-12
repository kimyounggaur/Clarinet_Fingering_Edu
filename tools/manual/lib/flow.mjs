// Boxes and connectors for flow-chart figures (troubleshooting, lesson loop …).
import { arrow, path, rect, text } from "./svg.mjs";

const KIND = { start: "pn3", ask: "pn2", step: "pn", ok: "pl okp", warn: "pl wnp", bad: "pl badp" };

/** A rounded box. `title` is bold, `sub` lines are smaller and muted. Lines must already be short enough to fit. */
export function box(x, y, w, h, title, sub = [], kind = "step", { size = "t12", subSize = "t11" } = {}) {
  const t = Array.isArray(title) ? title : [title];
  const s = Array.isArray(sub) ? sub : [sub];
  const lh = 15, sh = 14;
  const total = t.length * lh + s.length * sh;
  let cy = y + (h - total) / 2 + 11;
  let out = rect(x, y, w, h, { rx: 12, c: KIND[kind] });
  for (const l of t) { out += text(x + w / 2, cy, l, { anchor: "middle", c: `${size} tb` }); cy += lh; }
  for (const l of s) { out += text(x + w / 2, cy, l, { anchor: "middle", c: `${subSize} tm` }); cy += sh; }
  return out;
}

/** Connector: points = [[x,y],…] polyline ending with an arrow head; label is placed near `at`. */
export function link(points, { kind = "", label = "", at = null, anchor = "start" } = {}) {
  const d = points.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join("");
  let out = arrow(d, kind);
  if (label) {
    const [lx, ly] = at || points[1] || points[0];
    out += text(lx, ly, label, { anchor, c: `t11 tb ${kind === "r" ? "tr" : kind === "a" ? "ta" : "tm"}` });
  }
  return out;
}

export { path };
