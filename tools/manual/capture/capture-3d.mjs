// Takes the real screenshots of the 3D page that the manual uses (software WebGL in headless Chrome) and turns them into
// small WebP files in tools/manual/assets/. The finished files are committed, so building the manual needs none of this:
// run it only when the 3D page itself changes.   Needs: playwright (+ a Chrome), sharp.
//   node tools/manual/capture/capture-3d.mjs
//   (set TOOLS_MODULES=/path/to/node_modules/ if playwright / sharp are installed somewhere else)
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../../..");
const assets = path.resolve(here, "../assets");
const req = createRequire(process.env.TOOLS_MODULES ? process.env.TOOLS_MODULES.replace(/\/?$/, "/") : import.meta.url);
const { chromium } = req("playwright");
const sharp = req("sharp");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cap3d-"));
fs.mkdirSync(assets, { recursive: true });

const server = http.createServer((rq, res) => {
  const file = path.join(root, decodeURIComponent(new URL(rq.url, "http://x").pathname));
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, body) => {
    if (err) { res.writeHead(404).end(); return; }
    const ext = path.extname(file);
    res.writeHead(200, { "content-type": ext === ".html" ? "text/html; charset=utf-8" : ext === ".glb" ? "model/gltf-binary" : "application/octet-stream" });
    res.end(body);
  });
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--enable-webgl"],
});
const errors = [];
const newPage = async (viewport, dsf = 2) => {
  const ctx = await browser.newContext({ viewport, colorScheme: "light", deviceScaleFactor: dsf });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" && !/GPU stall/.test(m.text())) errors.push(m.text()); });
  await page.goto(`${base}/clarinet_3d_view.html#note=Cs4`);
  await page.waitForFunction(() => window.__view3d?.ready === true, null, { timeout: 120000 });
  await page.waitForTimeout(1200);
  return page;
};
const png = (name) => path.join(tmp, `${name}.png`);
const settle = (page, ms = 1300) => page.waitForTimeout(ms);
const setNote = (page, id, alt = false) => page.evaluate(([noteId, useAlt]) => {
  window.__view3d.selectNote(noteId);
  const btn = document.getElementById("altBtn");
  if (useAlt !== (btn.getAttribute("aria-pressed") === "true")) btn.click();
}, [id, alt]);
const setView = (page, v) => page.evaluate((name) => window.__view3d.setView(name, true), v);
const toggle = (page, id) => page.evaluate((i) => document.getElementById(i).click(), id);

/* 1) the whole page on a desktop window ------------------------------------------------------------------------ */
const layout = {};
{
  const page = await newPage({ width: 1280, height: 900 });
  await page.addStyleTag({ content: ".stage{position:relative!important;top:auto!important;height:640px!important;min-height:0!important}" });
  await settle(page);
  await setView(page, "front");
  await settle(page);
  const R = await page.evaluate(() => {
    const r = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return [b.left + scrollX, b.top + scrollY, b.width, b.height]; };
    const out = {
      header: r("header.top"), back: r("#backLink"), title: r("header.top h1"), manual: r("#manualLink"),
      stage: r("#stage"), viewTools: r(".view-tools"), view: [...document.querySelectorAll("[data-view]")].map((b) => { const x = b.getBoundingClientRect(); return [x.left + scrollX, x.top + scrollY, x.width, x.height]; }),
      info: r("section[aria-labelledby=noteTitle]"), badge: r("#regBadge"), noteTitle: r("#noteTitle"), noteMeta: r("#noteMeta"), prev: r("#prevBtn"), next: r("#nextBtn"), alt: r("#altBtn"), chips: r("#fingerChips"), linked: r("#linkedText"), legend: r(".legend"),
      picker: r("section[aria-labelledby=pickerTitle]"), pickerBody: r("#notePicker"), rest: r(".note-btn[data-id=rest]"), e3: r(".note-btn[data-id=E3]"), cs4: r(".note-btn[data-id=Cs4]"),
      groups: [...document.querySelectorAll(".note-group")].map((g) => { const x = g.getBoundingClientRect(); return [x.left + scrollX, x.top + scrollY, x.width, x.height]; }),
      opts: r("section[aria-labelledby=optsTitle]"), speed: [...document.querySelectorAll("[data-speed]")].map((b) => { const x = b.getBoundingClientRect(); return [x.left + scrollX, x.top + scrollY, x.width, x.height]; }), sleeve: r("#sleeveBtn"), keyBtn: r("#keyBtn"), buildInfo: r("#buildInfo"),
      page: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
    };
    return out;
  });
  layout.page = R;
  await page.screenshot({ path: png("page"), fullPage: true });
  await page.context().close();
}

/* 2) the 3D scene alone, in several sizes ---------------------------------------------------------------------- */
{
  const page = await newPage({ width: 1280, height: 900 });
  await page.addStyleTag({ content: ".top,.panel,.view-tools{display:none!important}.layout{display:block!important;max-width:none!important;padding:0!important}.stage{position:relative!important;top:auto!important;border:0!important;border-radius:0!important;box-shadow:none!important;min-height:0!important;max-width:none!important}" });
  const size = (w, h) => page.addStyleTag({ content: `.stage{width:${w}px!important;height:${h}px!important}` });
  const shot = async (name, w, h, view) => { await size(w, h); await settle(page, 500); await setView(page, view); await settle(page); await page.locator("#stage").screenshot({ path: png(name) }); };

  await setNote(page, "Cs4");
  await shot("front", 420, 560, "front");
  await shot("left", 420, 420, "left");
  await shot("right", 420, 420, "right");
  await shot("back", 420, 560, "back");
  await toggle(page, "sleeveBtn");
  await shot("sleeve-off", 420, 560, "front");
  await toggle(page, "sleeveBtn");
  await setNote(page, "rest");
  await shot("rest", 420, 560, "front");

  // gestures
  await setNote(page, "Cs4");
  await shot("front-again", 420, 560, "front");
  const box = await page.locator("#view").boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy); await page.mouse.down();
  await page.mouse.move(cx + 70, cy, { steps: 8 }); await page.mouse.move(cx + 150, cy + 10, { steps: 8 });
  await page.mouse.up();
  await settle(page, 1800);
  await page.locator("#stage").screenshot({ path: png("rotated") });
  await setView(page, "front"); await settle(page, 900);
  await page.mouse.move(cx, cy - 60);
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, -240); await page.waitForTimeout(150); }
  await settle(page, 1800);
  await page.locator("#stage").screenshot({ path: png("zoomed") });
  await setView(page, "front");

  // key colours: E3 = left little finger presses the E/B lever (red), the right-hand F/C lever closes with it (pink)
  await setNote(page, "E3");
  await shot("e3-left", 560, 420, "left");
  await shot("e3-right", 560, 420, "right");
  await toggle(page, "keyBtn");
  await shot("e3-left-off", 560, 420, "left");
  await toggle(page, "keyBtn");

  // alternate fingering: D♯4 (sliver key with the linked cap)
  await setNote(page, "Ds4", true);
  await shot("alt-ds4", 560, 420, "left");
  await page.context().close();
}

/* 3) a phone: the stage stays pinned while the page scrolls ----------------------------------------------------- */
{
  const page = await newPage({ width: 390, height: 844 });
  await settle(page);
  await page.screenshot({ path: png("phone-top") });
  await page.evaluate(() => document.getElementById("pickerTitle").scrollIntoView({ block: "start" }));
  await settle(page, 900);
  await page.screenshot({ path: png("phone-scrolled") });
  layout.phone = await page.evaluate(() => {
    const r = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; };
    return { stage: r("#stage"), header: r("header.top"), picker: r("section[aria-labelledby=pickerTitle]") };
  });
  await page.context().close();
}
await browser.close();
server.close();

/* 4) WebP files (rounded corners are baked in, so a figure needs no clip paths) -------------------------------- */
const index = {};
const round = (w, h, r) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="${r}" ry="${r}"/></svg>`);
async function out(src, name, w, h, { r = 0, q = 80, crop = null } = {}) {
  let img = sharp(png(src));
  if (crop) img = img.extract(crop);
  let buf = await img.resize(w, h, { fit: "cover" }).toBuffer();
  if (r) buf = await sharp(buf).ensureAlpha().composite([{ input: round(w, h, r), blend: "dest-in" }]).toBuffer();
  const file = path.join(assets, `${name}.webp`);
  await sharp(buf).webp({ quality: q, effort: 6, alphaQuality: 90 }).toFile(file);
  index[name] = { w, h, bytes: fs.statSync(file).size };
}
await out("page", "3d-page", 1000, Math.round((layout.page.page[1] * 1000) / layout.page.page[0]), { q: 76 });
await out("front", "3d-front", 420, 560, { r: 14 });
await out("left", "3d-left", 420, 420, { r: 14 });
await out("right", "3d-right", 420, 420, { r: 14 });
await out("back", "3d-back", 420, 560, { r: 14 });
await out("rest", "3d-rest", 300, 400, { r: 12 });
await out("sleeve-off", "3d-sleeve-off", 300, 400, { r: 12 });
await out("front", "3d-sleeve-on", 300, 400, { r: 12 });
await out("e3-left", "3d-keys-red", 560, 420, { r: 14 });
await out("e3-right", "3d-keys-pink", 560, 420, { r: 14 });
await out("e3-left-off", "3d-keys-off", 420, 315, { r: 12 });
await out("e3-left", "3d-keys-on", 420, 315, { r: 12 });
await out("rotated", "3d-rotated", 300, 400, { r: 12 });
await out("zoomed", "3d-zoomed", 300, 400, { r: 12 });
await out("front-again", "3d-front-small", 300, 400, { r: 12 });
await out("alt-ds4", "3d-alt-ds4", 480, 360, { r: 14 });
await out("phone-top", "3d-phone-top", 390, 844, { r: 22, q: 76 });
await out("phone-scrolled", "3d-phone-scrolled", 390, 844, { r: 22, q: 76 });
fs.writeFileSync(path.join(assets, "index.json"), JSON.stringify({ images: index, layout }, null, 1) + "\n");
fs.rmSync(tmp, { recursive: true, force: true });
const total = Object.values(index).reduce((a, v) => a + v.bytes, 0);
console.log(`wrote ${Object.keys(index).length} images, ${(total / 1024).toFixed(0)} KiB; console errors: ${errors.length ? errors.slice(0, 4).join(" | ") : "none"}`);
