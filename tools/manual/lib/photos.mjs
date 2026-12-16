// Real screenshots of the 3D page (tools/manual/assets/*.webp, made by capture/capture-3d.mjs) used inside figures.
// Each picture is stored ONCE in the page (as an SVG <symbol> in a hidden <svg>); figures only <use> it, so a picture
// that appears in two figures costs its bytes once.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { use } from "./svg.mjs";

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../assets");
const index = JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8"));
const used = new Set();

/** Where the elements of the 3D page are on the full-page screenshot "3d-page" (CSS pixels of the 1280-wide capture). */
export const layout = index.layout;
export const photoSize = (name) => {
  const meta = index.images[name];
  if (!meta) throw new Error(`photo "${name}" is not listed in assets/index.json`);
  return meta;
};

/** Draws the picture into the box x,y,w (height follows the picture unless h is given). */
export function photo(name, x, y, w, h = null) {
  const meta = photoSize(name);
  used.add(name);
  return use(`ph-${name}`, { x, y, width: w, height: h ?? (w * meta.h) / meta.w, c: "ph" });
}

export const resetPhotos = () => used.clear();

/** The hidden <svg> holding the pictures that figures asked for. */
export function photoDefs() {
  const symbols = [...used].sort().map((name) => {
    const { w, h } = photoSize(name);
    const b64 = fs.readFileSync(path.join(dir, `${name}.webp`)).toString("base64");
    return `<symbol id="ph-${name}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice"><image width="${w}" height="${h}" href="data:image/webp;base64,${b64}"/></symbol>`;
  });
  return symbols.length ? `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>${symbols.join("")}</defs></svg>` : "";
}
