// Builds ../../clarinet_3d_view.html: page.html + src/*.js (three.js bundled inline)
//   + NOTES (the app's DATA) + FINGERS (finger assignment, derived from the app's finger model).
// usage: cd tools/view3d && npm ci && npm run build
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";
import { readConst } from "../../tests/helpers/app-source.mjs";
import { fingerInfo } from "./finger-info.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..", "..");
const appHtml = await readFile(path.join(root, "clarinet_solfege_trainer.html"), "utf8");
const DATA = readConst(appHtml, "DATA");
const NOTES = DATA.map(({ id, midi, primaryName, enharmonic, register, primary, alternate }) =>
  ({ id, midi, primaryName, enharmonic, register, primary, alternate }));
const threeVersion = JSON.parse(await readFile(path.join(here, "node_modules", "three", "package.json"), "utf8")).version;
const stamp = new Date().toISOString().slice(0, 10);

const result = await esbuild.build({
  entryPoints: [path.join(here, "src", "main.js")],
  bundle: true,
  format: "esm",
  minify: true,
  target: "es2020",
  write: false,
  legalComments: "inline",
  define: {
    __BUILD__: JSON.stringify(`three.js ${threeVersion} · 빌드 ${stamp} · 음 ${NOTES.length}개 · 대체 ${NOTES.filter((n) => n.alternate).length}개`),
  },
});
const bundle = result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const page = await readFile(path.join(here, "page.html"), "utf8");
if (!page.includes("/*BUNDLE*/")) throw new Error("page.html has no /*BUNDLE*/ placeholder");
if (!page.includes("/*NOTES*/")) throw new Error("page.html has no /*NOTES*/ placeholder");
if (!page.includes("/*FINGERS*/")) throw new Error("page.html has no /*FINGERS*/ placeholder");
const embed = (value) => JSON.stringify(value).replace(/</g, "\\u003c");
const html = page
  .replace("/*NOTES*/", () => embed(NOTES))
  .replace("/*FINGERS*/", () => embed(fingerInfo(appHtml)))
  .replace("/*BUNDLE*/", () => bundle);
const out = path.join(root, "clarinet_3d_view.html");
await writeFile(out, html, "utf8");
console.log(`built ${path.relative(root, out)} — ${(Buffer.byteLength(html) / 1024).toFixed(1)} KiB (three.js ${threeVersion}, ${NOTES.length} notes)`);
