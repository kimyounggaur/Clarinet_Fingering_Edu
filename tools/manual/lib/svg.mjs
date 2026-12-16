// Tiny helpers that write SVG markup as strings. Colours and fonts are NOT written here: every figure uses CSS classes
// (defined in ../page.html) that read the same CSS variables as the app, so figures follow the light / dark theme.

export const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const num = (v) => (Number.isInteger(v) ? String(v) : String(Math.round(v * 100) / 100));

/** Attribute string. `c` is short for class; undefined / null / false values are skipped. */
function attrs(a) {
  let out = "";
  for (const [k, v] of Object.entries(a)) {
    if (v === undefined || v === null || v === false) continue;
    out += ` ${k === "c" ? "class" : k}="${esc(typeof v === "number" ? num(v) : v)}"`;
  }
  return out;
}
export const tag = (name, a = {}, inner = null) => (inner === null ? `<${name}${attrs(a)}/>` : `<${name}${attrs(a)}>${inner}</${name}>`);

export const g = (inner, a = {}) => tag("g", a, inner);
export const rect = (x, y, w, h, a = {}) => tag("rect", { x, y, width: w, height: h, ...a });
export const circle = (cx, cy, r, a = {}) => tag("circle", { cx, cy, r, ...a });
export const ellipse = (cx, cy, rx, ry, a = {}) => tag("ellipse", { cx, cy, rx, ry, ...a });
export const line = (x1, y1, x2, y2, a = {}) => tag("line", { x1, y1, x2, y2, ...a });
export const path = (d, a = {}) => tag("path", { d, ...a });
export const use = (href, a = {}) => tag("use", { href: `#${href}`, ...a });

/**
 * Text. `lines` may be a string or an array of lines (each its own <tspan>, `lh` apart).
 * anchor: start | middle | end
 */
export function text(x, y, lines, a = {}) {
  const { anchor, lh = 16, ...rest } = a;
  const list = Array.isArray(lines) ? lines : [lines];
  const inner = list.length === 1 ? esc(list[0]) : list.map((l, i) => tag("tspan", { x, dy: i === 0 ? 0 : lh }, esc(l))).join("");
  return tag("text", { x, y, "text-anchor": anchor, ...rest }, inner);
}

/** Numbered callout badge (the numbers are explained in the list under the figure). */
export const badge = (n, x, y, r = 11) => g(circle(x, y, r) + text(x, y + 4.6, String(n), { anchor: "middle" }), { c: "co" });

/** Callout badge for drawings that lie on a screenshot: fixed red, so it reads on the (always light) screenshot in every theme. */
export const ovBadge = (n, x, y, r = 12) => g(circle(x, y, r) + text(x, y + 4.6, String(n), { anchor: "middle" }), { c: "ovb" });

/** Arrow that lies on a screenshot: fixed red (readable on the always-light pictures in every theme). */
export const ovArrow = (d, a = {}) => path(d, { c: "ovl", "marker-end": "url(#arro)", ...a });

/** Arrow (uses the markers from the shared <defs>): kind "" | "a" (accent) | "r" (red). */
export const arrow = (d, kind = "", a = {}) => path(d, { c: `ar${kind ? " ar-" + kind : ""}`, "marker-end": `url(#arr${kind})`, ...a });

/** A rounded "card" panel. */
export const panel = (x, y, w, h, a = {}) => rect(x, y, w, h, { rx: 10, c: "pn", ...a });

/** Rounded pill / button with centred label. */
export function pill(x, y, w, h, label, a = {}) {
  const { c = "pl", tc = "t13", rx = h / 2, anchor, ...rest } = a;
  return rect(x, y, w, h, { rx, c, ...rest }) + text(x + w / 2, y + h / 2 + 4.6, label, { anchor: "middle", c: tc });
}

/** Wraps content in an <svg> with accessibility text. `id` makes the title/desc ids unique within the page. */
export function svg(id, viewBox, title, desc, inner, extra = {}) {
  const [, , w, h] = viewBox;
  return tag(
    "svg",
    { xmlns: "http://www.w3.org/2000/svg", viewBox: viewBox.join(" "), role: "img", "aria-labelledby": `${id}-t ${id}-d`, focusable: "false", "data-w": w, "data-h": h, ...extra },
    tag("title", { id: `${id}-t` }, esc(title)) + tag("desc", { id: `${id}-d` }, esc(desc)) + inner,
  );
}
