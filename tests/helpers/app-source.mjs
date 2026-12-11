// Shared helpers for the Node tests that read code and constants out of the single-file app.
// The app (clarinet_solfege_trainer.html) has no module system, so tests pull pieces out of the HTML text:
//   - initializerFor / readConst  : the literal assigned to a top-level `const NAME = …;`
//   - markedCode                  : the code between TESTABLE_*_START / TESTABLE_*_END comment markers
//   - functionSource              : the full source text of a top-level `function name(...) {…}`
// Everything here is pure text/vm work: no DOM, no npm packages.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

export const APP_URL = new URL("../../clarinet_solfege_trainer.html", import.meta.url);
export const SOURCE_URL = new URL("../../01%20Source/clarinet_standard_fingering_chart.html", import.meta.url);

export function readRequired(url, label = "product HTML") {
  assert(fs.existsSync(url), `${label} not found: ${url.pathname}`);
  return fs.readFileSync(url, "utf8");
}

export const readApp = () => readRequired(APP_URL, "product HTML");

/** Text of the initializer of the single top-level `const NAME = <initializer>;` declaration. */
export function initializerFor(text, name, label = "") {
  const where = label ? `${label}: ` : "";
  const declaration = new RegExp(`\\bconst\\s+${name}\\s*=`, "g");
  const matches = [...text.matchAll(declaration)];
  assert.equal(matches.length, 1, `${where}expected exactly one const ${name}`);
  const start = matches[0].index + matches[0][0].length;
  let quote = null;
  let escaped = false;
  let lineComment = false;
  let blockComment = false;
  let depth = 0;
  for (let index = start; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];
    if (lineComment) {
      if (char === "\n") lineComment = false;
      continue;
    }
    if (blockComment) {
      if (char === "*" && next === "/") {
        blockComment = false;
        index += 1;
      }
      continue;
    }
    if (quote) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === quote) quote = null;
      continue;
    }
    if (char === "/" && next === "/") {
      lineComment = true;
      index += 1;
      continue;
    }
    if (char === "/" && next === "*") {
      blockComment = true;
      index += 1;
      continue;
    }
    if (char === '"' || char === "'" || char === "`") quote = char;
    else if (char === "[" || char === "{" || char === "(") depth += 1;
    else if (char === "]" || char === "}" || char === ")") depth -= 1;
    else if (char === ";" && depth === 0) return text.slice(start, index).trim();
  }
  assert.fail(`${where}could not extract const ${name}`);
}

/** Evaluate an expression in an empty sandbox (no globals) and return the result. */
export function evaluateSource(source, filename) {
  return vm.runInNewContext(`(${source})`, Object.create(null), { filename, timeout: 1_000 });
}

/** vm values carry the sandbox's prototypes; copy Set/Map/Array/Object into plain host values for deepStrictEqual. */
export function toHost(value) {
  if (value === null || typeof value !== "object") return value;
  const tag = Object.prototype.toString.call(value);
  if (tag === "[object Set]") return Array.from(value, toHost);
  if (tag === "[object Map]") return Array.from(value, ([key, entry]) => [toHost(key), toHost(entry)]);
  if (Array.isArray(value)) return Array.from(value, toHost);
  return Object.fromEntries(Object.keys(value).map((key) => [key, toHost(value[key])]));
}

/** `const NAME = …;` of an HTML text, evaluated and converted to host values. */
export function readConst(text, name, label = "clarinet_solfege_trainer.html") {
  return toHost(evaluateSource(initializerFor(text, name, label), `${label}:${name}`));
}

/** Code between a START and END marker comment (each must appear exactly once, START before END). */
export function markedCode(html, startMark, endMark) {
  const start = html.indexOf(startMark);
  const end = html.indexOf(endMark);
  assert(start >= 0 && end > start, `missing or reversed marker pair: ${startMark}`);
  assert.equal(html.indexOf(startMark, start + startMark.length), -1, `duplicate marker: ${startMark}`);
  assert.equal(html.indexOf(endMark, end + endMark.length), -1, `duplicate marker: ${endMark}`);
  return html.slice(start + startMark.length, end);
}

/** Full source of the single top-level `function name(...) { ... }` (signature and body, strings/comments aware). */
export function functionSource(html, name) {
  const declaration = new RegExp(`\\bfunction\\s+${name}\\s*\\(`, "g");
  const matches = [...html.matchAll(declaration)];
  assert.equal(matches.length, 1, `expected exactly one function ${name}`);
  let signatureDepth = 1;
  let signatureQuote = null;
  let signatureEscaped = false;
  let signatureEnd = -1;
  for (let index = matches[0].index + matches[0][0].length; index < html.length; index += 1) {
    const char = html[index];
    if (signatureQuote) {
      if (signatureEscaped) signatureEscaped = false;
      else if (char === "\\") signatureEscaped = true;
      else if (char === signatureQuote) signatureQuote = null;
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      signatureQuote = char;
      continue;
    }
    if (char === "(") signatureDepth += 1;
    else if (char === ")") {
      signatureDepth -= 1;
      if (signatureDepth === 0) {
        signatureEnd = index;
        break;
      }
    }
  }
  assert(signatureEnd >= 0, `unterminated signature for function ${name}`);
  const open = html.indexOf("{", signatureEnd + 1);
  assert(open >= 0, `missing body for function ${name}`);
  let depth = 0;
  let quote = null;
  let escaped = false;
  let lineComment = false;
  let blockComment = false;
  for (let index = open; index < html.length; index += 1) {
    const char = html[index];
    const next = html[index + 1];
    if (lineComment) {
      if (char === "\n") lineComment = false;
      continue;
    }
    if (blockComment) {
      if (char === "*" && next === "/") {
        blockComment = false;
        index += 1;
      }
      continue;
    }
    if (quote) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === quote) quote = null;
      continue;
    }
    if (char === "/" && next === "/") {
      lineComment = true;
      index += 1;
      continue;
    }
    if (char === "/" && next === "*") {
      blockComment = true;
      index += 1;
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      quote = char;
      continue;
    }
    if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) return html.slice(matches[0].index, index + 1);
    }
  }
  assert.fail(`unterminated body for function ${name}`);
}
