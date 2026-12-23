// Fits the fingertips of the common hand to the clarinet's keys for all 62 fingerings and writes ../src/hand_fit.json.
// usage: cd tools/view3d && npm ci && npm run fit      (two to three minutes; then npm run check-fit and npm run build)
// Run it when the hand file, the clarinet file or the finger assignment (tools/hands3d/data) changes.
//
// 1. one reference pose per hand: all tone holes closed, fingers curved naturally
// 2. every state of a hand that occurs in the fingerings (18 right, 28 left), staying near the reference pose, so that the hand keeps
//    still from note to note, fingers rise from the knuckle, and only the fingers that must move do
// 3. the same again, with every finger near its usual pose for the key it presses
import fs from "node:fs";
import { FITTED } from "../src/hands.js";
import { distanceField, instrumentParts, touchSurfaces } from "./clarinet.mjs";
import { CLIPS, FINGERS, fingerStates, openLab } from "./lab.mjs";
import { HandSolver } from "./solver.mjs";
import { fingerprints, fitId } from "./sources.mjs";

/** Reference pose: solved from this clip of the app, with these states and these natural bends (knuckle, middle joint, fingertip joint). */
const REFERENCE = {
  L: { clip: "C4", states: ["3", "4", "8", "13", "hover"] },
  R: { clip: "G3", states: ["rest", "17", "18", "20", "hover"] },
};
const CURVED = { index: [-14, -52, -20], middle: [-16, -56, -22], ring: [-16, -50, -20], pinky: [-14, -30, -14] };
const JOINT = { knuckle: "phalanx-proximal", middle: "phalanx-intermediate", tip: "phalanx-distal" };

/** Degrees (millimetres for shift) that a joint may leave its goal at the price of one. */
const EASE = {
  reference: { wrist: 9, shift: 8, thumbRoot: 9, thumb: 14, knuckle: 16, roll: 5, spread: 7, middle: 14, tip: 12 },
  hover: { knuckle: 40, roll: 4, spread: 6, middle: 7, tip: 7, thumbRoot: 14, thumb: 8 },
  usual: { knuckle: 10, roll: 4, spread: 6, middle: 10, tip: 10, thumbRoot: 6, thumb: 8 },
  special: { knuckle: 20, roll: 5, spread: 9, middle: 13, tip: 13, thumbRoot: 10, thumb: 12 },
  wrist: { wrist: 3, shift: 2 },
};
/** Keys for which the finger starts from the app's own pose instead of the reference pose: it is held quite differently there. */
const FROM_APP = new Set(["L index 0", "L index 2", "L thumb 1", "L thumb 1+3", "R pinky 24", "R index 6", "R index 10", "R index 9+10"]);
/** Keys crowded by their neighbours: the finger may turn twice as far. */
const CROWDED = new Set(["R pinky 21"]);
/** Side keys: the whole right hand goes along (ease of the wrist), and the index finger may spread this far. Key 6 is the farthest up. */
const SIDE_KEYS = { 10: 5, "9+10": 5, 6: 8 }, SIDE_SPREAD = 42;

const lab = await openLab(), parts = instrumentParts(lab.app), surfaces = touchSurfaces(parts), field = distanceField(parts);
const poses = {}, clips = {};

for (const side of ["R", "L"]) {
  lab.setApp("rest");
  const hand = new HandSolver(side, lab.sides[side], surfaces, field), all = hand.unknowns;
  const appPose = (clip) => { lab.setApp(clip); return hand.read(); };

  const ownPose = appPose(REFERENCE[side].clip);
  const reference = hand.solve([ownPose], {
    states: REFERENCE[side].states,
    goal: ownPose.map((value, j) => (JOINT[all[j].kind] && all[j].finger > 0
      ? CURVED[FINGERS[all[j].finger]][Object.keys(JOINT).indexOf(all[j].kind)] - hand.restBend[all[j].bone] : value)),
    hold: Float64Array.from(all, (u) => 1 / EASE.reference[u.kind]),
  }, 90).x;

  const found = new Map();                                // clips in which the hand does the same share one pose
  for (const clip of Object.keys(CLIPS)) {
    const states = fingerStates(clip, side), key = states.join(" ");
    if (!found.has(key)) found.set(key, { states, clips: [], app: appPose(clip) });
    found.get(key).clips.push(clip);
  }

  const solve = (hold, usual = null) => {
    const { states, app } = hold, named = (f) => `${side} ${FINGERS[f]} ${states[f]}`;
    const reach = side === "R" ? SIDE_KEYS[states[1]] || 0 : 0, farthest = reach === SIDE_KEYS[6];
    const half = (a, b) => a.map((value, j) => (value + b[j]) / 2);
    const start = farthest ? app.slice() : reference.slice(), goal = reference.slice();
    const firmness = all.map(({ finger: f, kind }, j) => {
      if (f < 0) {
        if (farthest) goal[j] = half(app, reference)[j];
        return 1 / (reach || EASE.wrist[kind]);
      }
      const usualPose = usual?.get(`${f} ${states[f]}`), pressing = states[f] !== "hover";
      let ease = EASE[!pressing ? "hover" : states[f] === REFERENCE[side].states[f] ? "usual" : "special"][kind];
      if (FROM_APP.has(named(f))) goal[j] = start[j] = app[j];
      if (CROWDED.has(named(f))) ease *= 2;
      if (farthest) ease /= 0.6;
      else if (usualPose && pressing) { goal[j] = start[j] = usualPose[j]; ease /= 1.6; }
      return 1 / ease;
    });
    const hard = states.some((_, f) => FROM_APP.has(named(f)) || CROWDED.has(named(f)));
    const starts = hard ? [start, app, half(start, app), reference, ...(hold.x ? [hold.x] : [])] : [start];
    if (reach) for (const from of [app, half(app, reference)]) for (const up of [4, 8]) starts.push(from.map((value, j) => value + (all[j].kind === "shift" && all[j].axis === 1 ? up : 0)));
    const best = hand.solve(starts, { states, goal, hold: Float64Array.from(firmness), indexSpread: reach ? SIDE_SPREAD : undefined }, hard ? 160 : 80);
    hold.cost = best.cost;
    return best.x;
  };
  for (const hold of found.values()) hold.x = solve(hold);
  const usual = new Map();                                // finger + state -> middle value of every unknown over all poses
  for (const f of FINGERS.keys()) for (const { states } of found.values()) {
    const same = [...found.values()].filter((h) => h.states[f] === states[f]).map((h) => h.x);
    usual.set(`${f} ${states[f]}`, Float64Array.from(all, (_, j) => same.map((x) => x[j]).sort((a, b) => a - b)[same.length >> 1]));
  }
  poses[side] = [...found.values()].map((hold, number) => {
    const x = hold.x = solve(hold, usual), turn = new Array(FITTED.length * 3).fill(0), shift = [0, 0, 0], round = (v) => +v.toFixed(2) || 0;
    all.forEach(({ bone, axis, kind }, j) => { if (kind === "shift") shift[axis] = round(x[j]); else turn[FITTED.indexOf(bone) * 3 + axis] = round(x[j]); });
    for (const clip of hold.clips) (clips[clip] ||= {})[side] = number;
    return { turn, shift };
  });
  for (const { states, clips: used, cost } of found.values()) console.log(`${side} ${states.join(" ").padEnd(28)} cost ${cost.toFixed(1).padStart(6)}  ${used.join(" ")}`);
}

for (const clip of Object.keys(CLIPS)) clips[clip] = { R: clips[clip].R, L: clips[clip].L };
const line = (value) => JSON.stringify(value);
const list = (side) => poses[side].map((p) => `      ${line(p)}`).join(",\n");
const names = Object.keys(CLIPS).map((c) => `    ${line(c)}: ${line(clips[c])}`).join(",\n");
fs.writeFileSync(new URL("../src/hand_fit.json", import.meta.url), `{
  "about": "Made by tools/view3d/fit/fit.mjs, do not edit. Hand poses with the fingertips on the keys: turn = degrees about each fitted bone's own axes from the base clip (bones in the order of FITTED in hands.js), shift = millimetres of the wrist. clips says which pose of each hand a clip uses.",
  "id": ${line(fitId({ clips, poses }))},
  "solved_for": ${line(fingerprints())},
  "base": "rest",
  "clips": {
${names}
  },
  "poses": {
    "R": [
${list("R")}
    ],
    "L": [
${list("L")}
    ]
  }
}
`);
