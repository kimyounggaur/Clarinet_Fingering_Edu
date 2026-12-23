// Fits one hand to the clarinet: finds small turns of the hand's joints with which the skin touches the keys it should press,
// stays clear of everything else, and moves as little as possible from a goal pose.
// Method: least squares on the real skin (Levenberg-Marquardt). Angles are degrees, lengths millimetres.
import { Quaternion, Vector3 } from "three";
import { CELL_COUNT, cellAt, heightMap } from "./clarinet.mjs";
import { FINGERS, touched, touchedParts } from "./lab.mjs";

const RAD = Math.PI / 180;
/** How much a millimetre (or a degree beyond a joint's limit) counts. */
const PULL = { touch: 2.6, tooDeep: 2, clear: 2.2, padOnRing: 0.55, thumbOnRing: 0.12, padOnLever: 0.5, side: 0.5, reach: 1, hoverHeight: 0.45, hoverPlace: 0.12, limit: 0.4 };
/** Where the skin should be, seen from the metal: pressed in a little, as real fingertips are (this skin does not flatten). */
const PRESS = { ring: -0.9, lever: -0.6, deepest: -1.2 };
/** Distance to keep from parts a finger does not press; hovering fingers stay farther away; neighbouring fingers from each other. */
const KEEP = { pressing: 0.35, hovering: 2, finger: 0.3 };
/** Joint limits (the common hand's flexion, negative = towards the palm; spread to the sides). Fingertips never bend backwards. */
const LIMIT = { knuckle: [-80, 18], middle: [-105, -8], tip: [-75, -10], spread: [-22, 24], indexSpread: [-8, 36] };

/** Middle of the finger pads and where they sit on the common hand's last finger bones (metres, from master_hand_spec.json). */
const PADS = [[0, -0.0088, -0.01201], [0, -0.0068, -0.01023], [0, -0.00696, -0.01166], [0, -0.00746, -0.01089], [0, -0.00568, -0.00981]].map((p) => new Vector3(...p));
/** Keys touched away from the middle: [across, along] in mm. 1 with the thumb hole: its near end; 1 alone: its far half, so that the open thumb hole stays in sight;
 *  6: clear of the side keys below it; 16, 21: clear of the lever beside. */
const TOUCH_AT = { "1+3>1": [0, -4.6], "1>1": [-1, 2], 6: [0, -2], 16: [1.6, 0], 21: [-0.8, 0] };
/** Where the middle of the pad should be: 0 = over the middle of the key. Far little-finger levers are pressed with the end of the pad. */
const PAD_AT = { "1+3>3": [0, 1], "3>3": [0, -5], 11: [1, 0], 14: [3, 0], 15: [4, 0], 16: [3, 0], 21: [-4, 0], 24: [-1, 0] };
/** Keys pressed with the side of a finger instead of the pad: hand + finger + key -> phalanx. */
const SIDE_OF = { "L index 0": 2, "L index 2": 2, "R index 6": 1, "R index 9": 1, "R index 10": 1 };
/** Pads of hovering fingers: over which key, how far across, along and above. */
export const HOVER = {
  L: [["3", [0, -4, 9]], ["4", [0, 0, 9]], ["8", [0, 0, 9]], ["13", [0, 0, 9]], ["15", [0, 0, 8]]],
  R: [null, ["17", [0, 0, 9]], ["18", [0, 0, 9]], ["20", [0, 0, 9]], ["23", [-1, 3, 8]]],
};

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** The unknowns of a hand: turns about an app bone's own axes (0 bends, 1 rolls, 2 spreads), and the wrist's shift. */
function unknowns() {
  const list = [], turn = (bone, axis, kind, finger) => list.push({ bone, axis, kind, finger });
  for (const axis of [0, 1, 2]) turn("wrist", axis, "wrist", -1);
  for (const axis of [0, 1, 2]) turn("wrist", axis, "shift", -1);
  for (const axis of [0, 1, 2]) turn("thumb-metacarpal", axis, "thumbRoot", 0);
  ["thumb", "roll", "spread"].forEach((kind, axis) => turn("thumb-phalanx-proximal", axis, kind, 0));
  turn("thumb-phalanx-distal", 0, "thumb", 0);
  FINGERS.slice(1).forEach((f, i) => {
    ["knuckle", "roll", "spread"].forEach((kind, axis) => turn(`${f}-finger-phalanx-proximal`, axis, kind, i + 1));
    turn(`${f}-finger-phalanx-intermediate`, 0, "middle", i + 1);
    turn(`${f}-finger-phalanx-distal`, 0, "tip", i + 1);
  });
  return list;
}

export class HandSolver {
  /** Call while the app shows its rest pose: the unknowns are turns from there. */
  constructor(side, { rig, bones, skin }, surfaces, field) {
    Object.assign(this, { side, rig, bones, skin, surfaces, field });
    const own = rig.mesh.skeleton.bones;
    const carried = (name) => Uint8Array.from(own, (b) => {   // which of the hand's bones a joint moves; the forearm keeps pointing to the elbow
      for (let up = b; up?.isBone; up = up.parent) if (up.name === name) return b.name === "forearm" ? 0 : 1;
      return 0;
    });
    this.unknowns = unknowns().map((u) => ({ ...u, app: bones[u.bone], moves: u.kind === "shift" ? new Uint8Array(own.length).fill(1) : carried(u.bone) }));
    this.size = this.unknowns.length;
    this.rest = [...new Set(this.unknowns.map((u) => u.app))].map((bone) => ({ bone, turn: bone.quaternion.clone(), place: bone.position.clone() }));
    this.row = new Float64Array(this.size);
    this.heights = new Float32Array(CELL_COUNT);
    this.under = new Int32Array(CELL_COUNT);
    this.padBones = FINGERS.map((f) => own.findIndex((b) => b.name === (f === "thumb" ? "thumb-phalanx-distal" : `${f}-finger-phalanx-distal`)));
    this.region = Int16Array.from(skin.finger, (f, i) => (f < 0 ? 0 : 1 + f * 3 + Math.max(0, skin.phalanx[i] - 1)));
    // Turning the app's bone about its axis 2 spreads the finger of the common hand one way on one hand, the other way on the other
    const spread = () => rig.bones["index-finger-phalanx-proximal"].v.y, trial = new Float64Array(this.size);
    trial[this.unknowns.findIndex((u) => u.kind === "spread" && u.finger === 1)] = 2;
    this.pose(trial);
    this.spreadSign = spread();
    this.pose(new Float64Array(this.size));
    this.spreadSign = (this.spreadSign - spread()) / 2;
    this.restBend = Object.fromEntries(Object.entries(rig.bones).map(([name, b]) => [name, b.v.x]));
  }

  /** The app's pose as it is now, written as unknowns. */
  read() {
    return Float64Array.from(this.unknowns, ({ app, axis, kind }) => {
      const { turn, place } = this.rest.find((r) => r.bone === app);
      if (kind === "shift") return (app.position.getComponent(axis) - place.getComponent(axis)) * 1000;
      const q = turn.clone().invert().multiply(app.quaternion);
      if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      const s = Math.hypot(q.x, q.y, q.z);
      return [q.x, q.y, q.z][axis] * (s < 1e-9 ? 2 : 2 * Math.atan2(s, q.w) / s) / RAD;
    });
  }

  /** Puts the hand into a pose and works out where the skin is. */
  pose(x) {
    const axis = new Vector3(), q = new Quaternion();
    this.turned = new Map(this.rest.map(({ bone }) => [bone, [0, 0, 0]]));
    this.unknowns.forEach((u, j) => { if (u.kind !== "shift") this.turned.get(u.app)[u.axis] = x[j] * RAD; });
    for (const { bone, turn, place } of this.rest) {
      const r = this.turned.get(bone), angle = Math.hypot(...r);
      bone.position.copy(place);
      bone.quaternion.copy(turn);
      if (angle > 1e-12) bone.quaternion.multiply(q.setFromAxisAngle(axis.set(...r).divideScalar(angle), angle));
    }
    this.unknowns.forEach((u, j) => { if (u.kind === "shift") u.app.position.setComponent(u.axis, u.app.position.getComponent(u.axis) + x[j] / 1000); });
    this.bones.wrist.updateWorldMatrix(true, true);
    this.rig.follow(this.bones, { mirror: this.side === "L" });
    this.at = this.skin.pose();
    this.pads = this.padBones.map((b, f) => this.rig.mesh.skeleton.bones[b].localToWorld(PADS[f].clone()).multiplyScalar(1000).toArray());
  }

  // ---------------------------------------------------------------------------------------------- how points move with the unknowns
  /** World axis and centre of every unknown in the present pose (exact for turns that are not small). */
  findAxes() {
    this.axes = this.unknowns.map(({ app, axis, kind }) => {
      if (kind === "shift") return { along: new Vector3().setFromMatrixColumn(app.parent.matrixWorld, axis).normalize().toArray() };
      const r = this.turned.get(app), t = Math.hypot(...r), unit = [0, 1, 2].map((k) => +(k === axis)), once = cross(r, unit), twice = cross(r, once);
      const a = t < 1e-6 ? 0 : (1 - Math.cos(t)) / (t * t), b = t < 1e-6 ? 0 : (t - Math.sin(t)) / t ** 3;
      const local = new Vector3(...unit.map((v, k) => v - a * once[k] + b * twice[k])), length = local.length();
      return { turn: local.transformDirection(app.matrixWorld).multiplyScalar(length).toArray(), centre: new Vector3().setFromMatrixPosition(app.matrixWorld).multiplyScalar(1000).toArray() };
    });
  }
  /** Row of derivatives: how far a point goes in `direction` per unit of every unknown. share(j): how much of unknown j the point follows. */
  track(point, direction, share) {
    if (!this.normal) return;
    this.axes.forEach(({ along, turn, centre }, j) => {
      const s = share(this.unknowns[j].moves);
      if (!s) this.row[j] = 0;
      else if (along) this.row[j] = s * dot(along, direction);
      else this.row[j] = s * RAD * dot(turn, cross([point[0] - centre[0], point[1] - centre[1], point[2] - centre[2]], direction));
    });
  }
  vertex(i) { return [this.at[i * 3], this.at[i * 3 + 1], this.at[i * 3 + 2]]; }
  trackVertex(i, direction) {
    const { bone, weight } = this.skin;
    this.track(this.vertex(i), direction, (moves) => { let s = 0; for (let k = i * 4; k < i * 4 + 4; k++) if (moves[bone[k]]) s += weight[k]; return s; });
  }
  trackPad(f, direction) { this.track(this.pads[f], direction, (moves) => moves[this.padBones[f]]); }
  /** Adds (error x weight) squared to the cost, with the derivatives now in this.row. */
  put(error, weight) {
    this.cost += (error * weight) ** 2;
    if (!this.normal) return;
    const n = this.size, { matrix, slope } = this.normal;
    for (let i = 0; i < n; i++) {
      const a = this.row[i] * weight;
      if (!a) continue;
      slope[i] += a * error * weight;
      for (let j = 0; j < n; j++) matrix[i * n + j] += a * this.row[j] * weight;
    }
  }

  // ---------------------------------------------------------------------------------------------- what a good pose is
  /** task: states (five finger states), goal and hold (pose to stay near, and how firmly, per unknown), indexSpread (limit in degrees). */
  evaluate(x, task, { derivatives = true, report = null } = {}) {
    this.pose(x);
    this.cost = 0;
    this.normal = derivatives ? { matrix: new Float64Array(this.size ** 2), slope: new Float64Array(this.size) } : null;
    if (derivatives) this.findAxes();
    task.states.forEach((state, f) => {
      if (state === "hover") this.hover(f);
      else for (const key of touched(state)) this.touch(f, state, key, report);
    });
    this.keepClear(task.states, report);
    this.keepApart(task.states, report);
    this.keepNatural(x, task);
    return { cost: this.cost, ...this.normal };
  }

  hover(f) {
    const [key, place] = HOVER[this.side][f], { origin, u, v, n } = this.surfaces[key], from = this.pads[f].map((p, k) => p - origin[k]);
    [u, v, n].forEach((axis, k) => {
      this.trackPad(f, axis);
      this.put(dot(from, axis) - place[k], k === 2 ? PULL.hoverHeight : PULL.hoverPlace);
    });
  }

  touch(f, state, key, report) {
    const surface = this.surfaces[key], { origin, u, v, n, top, rim, rimHeight } = surface, triangles = this.skin.fingerTriangles[f], { heights, under } = this;
    heightMap(surface, this.at, triangles, -1, [-12, 14], heights, under);
    // moving the skin along its own normal m changes the height over a cell by m / (m . n)
    const press = (cell, error, weight) => {
      const [a, b, c] = [0, 1, 2].map((k) => this.vertex(triangles[under[cell] + k])), m = cross(b.map((p, k) => p - a[k]), c.map((p, k) => p - a[k]));
      const l = Math.hypot(...m) || 1, lean = dot(m, n) / l, by = 1 / (l * (Math.abs(lean) < 0.35 ? 0.35 * Math.sign(lean || -1) : lean));
      this.trackVertex(triangles[under[cell]], m.map((p) => p * by));
      this.put(error, weight);
    };
    const [across, along] = TOUCH_AT[`${state}>${key}`] || TOUCH_AT[key] || [0, 0], side = SIDE_OF[`${this.side} ${FINGERS[f]} ${key}`];
    let nearest = Infinity, farthest = -Infinity;
    if (rim) {                                            // a tone hole: closed all the way round
      const cells = rim(24);
      for (const cell of cells) {
        const gap = heights[cell] - rimHeight;
        if (Number.isNaN(gap)) { this.cost += (3.5 * PULL.touch) ** 2 / cells.length; farthest = Infinity; continue; }
        nearest = Math.min(nearest, gap); farthest = Math.max(farthest, gap);
        press(cell, gap - PRESS.ring, PULL.touch / Math.sqrt(cells.length) * (gap > PRESS.ring ? 1.15 : 0.85));
      }
    } else {                                              // a lever, or the thumb rest: touched about the middle, and nowhere sunk in
      let deepest = -1;
      for (let i = 0; i < CELL_COUNT; i++) if (heights[i] - top[i] < nearest) { nearest = heights[i] - top[i]; deepest = i; }
      if (nearest < PRESS.deepest) press(deepest, nearest - PRESS.deepest, PULL.tooDeep);
      const middle = [];
      for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
        const cell = cellAt(across + i * 0.4, along + j * 0.4), gap = heights[cell] - top[cell];
        if (!Number.isNaN(gap)) middle.push([gap, cell]);
      }
      middle.sort((a, b) => a[0] - b[0]);
      if (middle.length > 12) {
        const [gap, cell] = middle[Math.floor(middle.length / 4)];
        farthest = gap;
        press(cell, gap - PRESS.lever, PULL.touch);
      } else {                                            // not over the key yet: pull the nearest skin of that phalanx to it
        const target = origin.map((p, k) => p + u[k] * across + v[k] * along + n[k] * 0.4), i = this.nearestSkin(f, side || 3, target);
        this.cost += 40;
        farthest = Infinity;
        for (const axis of [u, v, n]) { this.trackVertex(i, axis); this.put(dot(this.vertex(i).map((p, k) => p - target[k]), axis), PULL.reach); }
      }
    }
    if (side || key === "rest") {                         // pressed with the side of the finger: its nearest skin over the middle of the key
      const i = this.nearestSkin(f, side || null, origin), from = this.vertex(i).map((p, k) => p - origin[k]);
      this.trackVertex(i, u); this.put(dot(from, u), PULL.side);
      this.trackVertex(i, v); this.put(dot(from, v) - along, PULL.side);
    } else if (key !== "1") {                             // pressed with the pad
      const from = this.pads[f].map((p, k) => p - origin[k]), [pu, pv] = PAD_AT[`${state}>${key}`] || PAD_AT[key] || [0, 0];
      const pull = !rim ? PULL.padOnLever : f === 0 ? PULL.thumbOnRing : PULL.padOnRing;
      this.trackPad(f, u); this.put(dot(from, u) - pu, pull);
      this.trackPad(f, v); this.put(dot(from, v) - pv, pull);
    }
    report?.push({ finger: FINGERS[f], key, nearest, farthest });
  }
  /** phalanx null: the outer two of the finger. */
  nearestSkin(f, phalanx, point) {
    const { skin, at } = this;
    let best = Infinity, found = -1;
    for (let i = 0; i < skin.count; i++) {
      if (skin.finger[i] !== f || (phalanx ? skin.phalanx[i] !== phalanx : skin.phalanx[i] < 2)) continue;
      const d = (at[i * 3] - point[0]) ** 2 + (at[i * 3 + 1] - point[1]) ** 2 + (at[i * 3 + 2] - point[2]) ** 2;
      if (d < best) { best = d; found = i; }
    }
    return found;
  }

  /** No skin inside the body or inside keys that the finger does not press: the four worst places of every phalanx and part. */
  keepClear(states, report) {
    const { skin, at, field } = this, parts = states.map(touchedParts), worst = new Map();
    for (let i = 0; i < skin.count; i++) {
      const x = at[i * 3], y = at[i * 3 + 1], z = at[i * 3 + 2], d = field.at(x, y, z), f = skin.finger[i];
      const free = f >= 0 && states[f] === "hover", keep = free ? KEEP.hovering : KEEP.pressing;
      if (d >= keep) continue;
      const part = field.partAt(x, y, z);
      if (f >= 0 && part && parts[f].includes(part)) continue;
      if (d >= 0 && f >= 0 && !free) {                    // just outside: outside of what?
        const g = field.away(x, y, z), step = d + 0.5;
        if (parts[f].includes(field.partAt(x - g[0] * step, y - g[1] * step, z - g[2] * step))) continue;
      }
      const group = `${this.region[i]} ${part}`, list = worst.get(group) || worst.set(group, []).get(group);
      if (list.length < 4) list.push({ d, i, keep, free, part }); else if (d < list[3].d) list[3] = { d, i, keep, free, part }; else continue;
      list.sort((a, b) => a.d - b.d);
    }
    for (const list of worst.values()) {
      for (const { d, i, keep, free } of list) {
        this.trackVertex(i, field.away(...this.vertex(i)));
        this.put(d - keep, PULL.clear * (free ? 0.5 : 1) / Math.sqrt(list.length));
      }
      if (list[0].d < -0.3) report?.push({ finger: FINGERS[skin.finger[list[0].i]] || "palm", inside: list[0].part, depth: -list[0].d });
    }
  }

  /** Neighbouring fingers on nearby keys do not run into each other. */
  keepApart(states, report) {
    const seat = (f) => this.surfaces[states[f] === "hover" ? HOVER[this.side][f][0] : touched(states[f])[0]].origin[1];
    for (let f = 1; f < 4; f++) {
      if (Math.abs(seat(f) - seat(f + 1)) >= 22) continue;
      const places = overlaps(this.skin, f, f + 1, KEEP.finger).slice(0, 4);
      for (const { i, other, normal, gap } of places) {
        this.trackVertex(i, normal);
        const mine = this.row.slice();
        this.trackVertex(other, normal);
        if (this.normal) for (let j = 0; j < this.size; j++) this.row[j] = mine[j] - this.row[j];
        this.put(gap - KEEP.finger, PULL.clear / Math.sqrt(places.length));
      }
      if (places[0]?.gap < -0.3) report?.push({ finger: FINGERS[f], inside: FINGERS[f + 1], depth: -places[0].gap });
    }
  }

  /** Near the goal pose and inside the joint limits. */
  keepNatural(x, { goal, hold, indexSpread }) {
    const only = (j, slope, error, weight) => { this.row.fill(0); this.row[j] = slope; this.put(error, weight); };
    for (let j = 0; j < this.size; j++) only(j, 1, x[j] - goal[j], hold[j]);
    this.unknowns.forEach(({ bone, kind, finger }, j) => {
      const limit = kind === "spread" && finger === 1 ? [LIMIT.indexSpread[0], indexSpread || LIMIT.indexSpread[1]] : LIMIT[kind];
      if (finger < 1 || !limit) return;
      const bend = kind === "spread" ? this.rig.bones[bone].v.y : this.rig.bones[bone].v.x, over = bend > limit[1] ? bend - limit[1] : bend < limit[0] ? bend - limit[0] : 0;
      if (over) only(j, kind === "spread" ? this.spreadSign : 1, over, PULL.limit);
    });
  }
  // ---------------------------------------------------------------------------------------------- finding it
  /** Best pose found from one start. */
  solveFrom(start, task, steps) {
    const n = this.size;
    let x = Float64Array.from(start), now = this.evaluate(x, task), damping = 0.02;
    for (let step = 0, quiet = 0; step < steps && quiet < 3; step++) {
      const move = solveLinear(now.matrix, now.slope, damping, n);
      const longest = Math.max(...move.map((v, j) => Math.abs(v) / (this.unknowns[j].kind === "shift" ? 1.5 : 6)));
      if (longest > 1) move.forEach((v, j) => { move[j] = v / longest; });
      const next = x.map((v, j) => v + move[j]), cost = this.evaluate(next, task, { derivatives: false }).cost;
      if (cost < now.cost) {
        quiet = now.cost - cost < 0.002 * now.cost ? quiet + 1 : 0;
        x = next;
        now = this.evaluate(x, task);
        damping = Math.max(1e-4, damping * 0.4);
      } else if ((damping *= 4) > 1e4) break;
    }
    return { x, cost: now.cost };
  }
  /** Best of several starts: hard keys have more than one place where the search can get stuck. */
  solve(starts, task, steps) {
    return starts.map((start) => this.solveFrom(start, task, steps)).reduce((best, next) => (next.cost < best.cost ? next : best));
  }
}

/** Solves (matrix + damping) move = -slope by elimination. */
function solveLinear(matrix, slope, damping, n) {
  const rows = Array.from({ length: n }, (_, i) => {
    const row = Float64Array.from({ length: n + 1 }, (_, j) => (j < n ? matrix[i * n + j] : -slope[i]));
    row[i] += damping * (matrix[i * n + i] + 0.01);
    return row;
  });
  for (let i = 0; i < n; i++) {
    let pivot = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(rows[r][i]) > Math.abs(rows[pivot][i])) pivot = r;
    [rows[i], rows[pivot]] = [rows[pivot], rows[i]];
    for (let r = i + 1; r < n; r++) {
      const f = rows[r][i] / rows[i][i];
      if (f) for (let c = i; c <= n; c++) rows[r][c] -= f * rows[i][c];
    }
  }
  const move = new Float64Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let rest = rows[i][n];
    for (let c = i + 1; c < n; c++) rest -= rows[i][c] * move[c];
    move[i] = rest / rows[i][i];
  }
  return move;
}

/** Skin of finger f nearer than `keep` to the skin of finger g, or inside it (gap below 0), deepest first. Webs between the fingers do not count. */
export function overlaps(skin, f, g, keep) {
  const { points, count, finger, share } = skin, CELL = 3, NEAR = 49;
  const own = skin.ownVertices ||= FINGERS.map((_, k) => Array.from({ length: count }, (_, i) => i).filter((i) => finger[i] === k && share[i] > 0.97));
  const key = (x, y, z) => Math.floor(x / CELL + 500) * 1e6 + Math.floor(y / CELL + 500) * 1e3 + Math.floor(z / CELL + 500), grid = new Map();
  for (const i of own[g]) {
    const k = key(points[i * 3], points[i * 3 + 1], points[i * 3 + 2]), list = grid.get(k);
    if (list) list.push(i); else grid.set(k, [i]);
  }
  const normals = new Float32Array(count * 3), t = skin.fingerTriangles[g], p = (i) => [points[i * 3], points[i * 3 + 1], points[i * 3 + 2]];
  for (let i = 0; i < t.length; i += 3) {
    const a = p(t[i]), m = cross(p(t[i + 1]).map((v, k) => v - a[k]), p(t[i + 2]).map((v, k) => v - a[k]));
    for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) normals[t[i + c] * 3 + k] += m[k];
  }
  const found = [];
  for (const i of own[f]) {
    const [x, y, z] = p(i);
    let best = NEAR, other = -1;
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let c = -2; c <= 2; c++) {
      for (const j of grid.get(key(x + a * CELL, y + b * CELL, z + c * CELL)) || []) {
        const d = (points[j * 3] - x) ** 2 + (points[j * 3 + 1] - y) ** 2 + (points[j * 3 + 2] - z) ** 2;
        if (d < best) { best = d; other = j; }
      }
    }
    if (other < 0) continue;
    const m = [normals[other * 3], normals[other * 3 + 1], normals[other * 3 + 2]], l = Math.hypot(...m) || 1, normal = m.map((v) => v / l), q = p(other);
    const gap = dot([x - q[0], y - q[1], z - q[2]], normal);
    if (gap < keep) found.push({ i, other, normal, gap });
  }
  return found.sort((a, b) => a.gap - b.gap);
}
