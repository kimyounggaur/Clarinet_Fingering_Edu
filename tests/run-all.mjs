// Runs every test in this folder (tests/*.mjs, except this file) one after another and prints a summary.
// usage (repo root): node tests/run-all.mjs
// Each test is a standalone Node script that prints one PASS line and exits 0, or throws and exits non-zero.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const files = fs
  .readdirSync(here)
  .filter((name) => name.endsWith(".mjs") && name !== path.basename(fileURLToPath(import.meta.url)))
  .sort();

let failed = 0;
for (const name of files) {
  const started = performance.now();
  const run = spawnSync(process.execPath, [path.join(here, name)], { encoding: "utf8" });
  const seconds = ((performance.now() - started) / 1000).toFixed(1);
  const ok = run.status === 0;
  if (!ok) failed += 1;
  const lastLine = (run.stdout || "").trim().split("\n").pop() || "";
  console.log(`${ok ? "PASS" : "FAIL"}  ${name.padEnd(22)} ${seconds}s  ${ok ? lastLine : ""}`);
  if (!ok) console.log(`${run.stdout || ""}${run.stderr || ""}`.trim().split("\n").map((line) => `      ${line}`).join("\n"));
}
console.log(`\n${files.length - failed}/${files.length} test files passed`);
process.exit(failed ? 1 : 0);
