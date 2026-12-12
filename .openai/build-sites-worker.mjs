import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const projectDir = path.resolve(process.argv[2] || ".");
const htmlPath = path.join(projectDir, "clarinet_solfege_trainer.html");
const view3dPath = path.join(projectDir, "clarinet_3d_view.html");
const manualPath = path.join(projectDir, "clarinet_manual.html");
const workerPath = path.join(projectDir, "dist", "server", "index.js");
const html = await readFile(htmlPath, "utf8");
// The optional 3D page is served too. Its 7MB model (assets/*.glb) is not embedded in the worker,
// so on this host the 3D page asks the user to pick the GLB file; static hosts serve it directly.
let view3d = null;
try {
  view3d = await readFile(view3dPath, "utf8");
} catch {
  view3d = null;
}
// The online manual (clarinet_manual.html) is one self-contained page, so it is served the same way.
let manual = null;
try {
  manual = await readFile(manualPath, "utf8");
} catch {
  manual = null;
}

const workerSource = `const HTML = ${JSON.stringify(html)};
const VIEW3D = ${JSON.stringify(view3d)};
const MANUAL = ${JSON.stringify(manual)};

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: { Allow: "GET, HEAD" },
      });
    }
    const page = url.pathname === "/" || url.pathname === "/clarinet_solfege_trainer.html"
      ? HTML
      : url.pathname === "/clarinet_3d_view.html" && VIEW3D
        ? VIEW3D
        : url.pathname === "/clarinet_manual.html" && MANUAL
          ? MANUAL
          : null;
    if (!page) {
      return new Response("Not Found", { status: 404 });
    }
    return new Response(request.method === "HEAD" ? null : page, {
      status: 200,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "public, max-age=300",
        "x-content-type-options": "nosniff",
        "referrer-policy": "no-referrer",
      },
    });
  },
};
`;

await mkdir(path.dirname(workerPath), { recursive: true });
await writeFile(workerPath, workerSource, "utf8");
