// The files the fingertip fit was solved for. src/hand_fit.json keeps their fingerprints, and tests/view3d.mjs compares them (no npm packages needed).
import { createHash } from "node:crypto";
import fs from "node:fs";

const ROOT = new URL("../../../", import.meta.url);
const SOURCES = [
  "assets/clarinet_hands_fingering_web.glb",
  "assets/master_hand_v1_web.glb",
  "tools/hands3d/data/fingering_clips.json",
  "tools/hands3d/data/key_layout_3d.json",
  "tools/view3d/src/master_hand_drivers.json",
];

const digest = (data) => createHash("sha256").update(data).digest("hex").slice(0, 16);

export function fingerprints() {
  return Object.fromEntries(SOURCES.map((path) => {
    const bytes = fs.readFileSync(new URL(path, ROOT));   // JSON is compared by content: line endings may change on the way
    return [path, digest(path.endsWith(".json") ? JSON.stringify(JSON.parse(bytes.toString("utf8"))) : bytes)];
  }));
}
/** Name of a fit, made from its poses: tells whether the built page holds the same one. */
export const fitId = ({ clips, poses }) => digest(JSON.stringify([Object.entries(clips).sort(([a], [b]) => (a < b ? -1 : 1)).map(([name, use]) => [name, use.R, use.L]), poses.R, poses.L]));
