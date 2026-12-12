// Builds ../../clarinet_manual.html (the online manual) from
//   page.html + manual.css + manual.js          the page shell
//   content/*.html                              the text, one file per chapter (figure spots: <!--fig:id-->, generated tables: <!--block:name-->)
//   figures/*.mjs, lib/*.mjs                    the illustrations (SVG as code, drawn from the app's own data)
//   ../../clarinet_solfege_trainer.html         the app: key geometry, notes, finger rules, songs are read from it
// The result is ONE self-contained file (no external requests). Run:  node tools/manual/build.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { makeBlocks } from "./blocks.mjs";
import allFigures from "./figures/index.mjs";
import { sharedDefs } from "./lib/clarinet.mjs";
import { loadModel } from "./lib/model.mjs";
import { photoDefs, resetPhotos } from "./lib/photos.mjs";
import { esc, svg as wrapSvg } from "./lib/svg.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
export const OUTPUT = path.resolve(here, "../../clarinet_manual.html");
const read = (...p) => fs.readFileSync(path.join(here, ...p), "utf8");

function renderFigure(id, no, def) {
  const [w, h] = def.vb;
  const art = wrapSvg(`f-${id}`, [0, 0, w, h], def.title, def.desc, def.body);
  const notes = def.notes?.length
    ? `<ol class="fig-notes">${def.notes.map(([n, title, text]) => `<li><span class="no">${n}</span><div>${title ? `<b>${title}</b> ` : ""}${text}</div></li>`).join("")}</ol>`
    : "";
  const cls = ["fig", def.cls || "", notes && def.split !== false ? "split" : ""].filter(Boolean).join(" ");
  return `<figure class="${cls}" id="fig-${id}"><div class="fig-art">${art}<button class="zoom-btn" type="button" aria-label="그림 ${no} 크게 보기" title="크게 보기">⤢</button></div>${notes}<figcaption><span class="fig-no">그림 ${no}</span>${def.caption}</figcaption></figure>`;
}

/** Table of contents from the <h2>/<h3> of the content. */
function buildToc(content) {
  const items = [...content.matchAll(/<h([23]) id="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/g)].map(([, level, id, inner]) => {
    const num = /<span class="n">([^<]*)<\/span>/.exec(inner)?.[1];
    const title = inner.replace(/<[^>]+>/g, "").trim();
    return { level: Number(level), id, label: num ? `${num}. ${title.slice(num.length).trim()}` : title };
  });
  const groups = [];
  for (const it of items) {
    if (it.level === 2) groups.push({ ...it, subs: [] });
    else groups.at(-1)?.subs.push(it);
  }
  const link = (it) => `<a href="#${it.id}">${esc(it.label)}</a>`;
  return `<ol>${groups.map((g) => `<li>${link(g)}${g.subs.length ? `<ol>${g.subs.map((s) => `<li>${link(s)}</li>`).join("")}</ol>` : ""}</li>`).join("")}</ol>`;
}

export function buildManual() {
  const m = loadModel();
  const blocks = makeBlocks(m);
  resetPhotos();
  const figures = allFigures(m);
  const used = new Set();

  const vars = {
    notes: m.DATA.length, alternates: m.DATA.filter((n) => n.alternate).length,
    fingerings: m.DATA.length + m.DATA.filter((n) => n.alternate).length, keys: m.COMPONENTS.length,
    lowest: m.DATA[0].primaryName, highest: m.DATA.at(-1).primaryName, songs: m.SONGS.length,
  };

  const files = fs.readdirSync(path.join(here, "content")).filter((f) => f.endsWith(".html")).sort();
  let content = files.map((f) => read("content", f)).join("\n");
  content = content.replace(/\{\{(\w+)\}\}/g, (all, k) => {
    if (k === "figs") return all; // the figure count is only known once the figures are placed (below)
    if (!(k in vars)) throw new Error(`unknown {{${k}}}`);
    return String(vars[k]);
  });
  let figNo = 0;
  content = content.replace(/<!--fig:([\w-]+)-->/g, (_, id) => {
    const def = figures[id];
    if (!def) throw new Error(`figure "${id}" is used in content/ but not defined in figures/`);
    if (used.has(id)) throw new Error(`figure "${id}" is used twice`);
    used.add(id);
    return renderFigure(id, ++figNo, def);
  });
  content = content.replaceAll("{{figs}}", String(figNo));
  const unused = Object.keys(figures).filter((id) => !used.has(id));
  if (unused.length) throw new Error(`figures defined but never placed in content/: ${unused.join(", ")}`);
  content = content.replace(/<!--block:(\w+)(?:\s+([\w-]+))?-->/g, (_, name, arg) => {
    if (typeof blocks[name] !== "function") throw new Error(`unknown block "${name}"`);
    return blocks[name](arg);
  });

  const toc = buildToc(content);
  let page = read("page.html");
  const parts = { "/*CSS*/": read("manual.css"), "/*JS*/": read("manual.js") };
  for (const [k, v] of Object.entries(parts)) page = page.replace(k, () => v.trimEnd());
  page = page.replaceAll("<!--TOC-->", () => toc).replace("<!--CONTENT-->", () => content).replace("<!--DEFS-->", () => sharedDefs(m) + photoDefs());
  return { html: page, figureCount: figNo, figures: [...used] };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { html, figureCount } = buildManual();
  fs.writeFileSync(OUTPUT, html);
  console.log(`clarinet_manual.html: ${(Buffer.byteLength(html) / 1024).toFixed(0)} KiB, ${figureCount} figures`);
}
