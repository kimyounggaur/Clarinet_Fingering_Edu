// The clarinet as the fingers feel it: the top of every key as a height map, and how far any point is from the instrument.
import { Vector3 } from "three";
import { KEYS } from "./lab.mjs";

const STEP = 0.4, HALF = 14;                              // height maps: grid of 0.4 mm, 14 mm to each side of the touch point
const CELLS = Math.round(2 * HALF / STEP) + 1;
const RING_TUBE = 0.85;                                   // tone-hole rings: thickness of the tube
const RING_RADIUS = { key_13: 4.8, key_20: 5.76 }, USUAL_RING = 5.52;

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Triangles of the instrument (nine numbers each) by part: key_00 ... key_24, Thumb_Rest, Key_Axles, Clarinet_Body ...; tone-hole discs apart. */
export function instrumentParts(app) {
  const parts = {}, v = new Vector3();
  app.updateMatrixWorld(true);
  app.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh) return;
    let top = o;
    while (top.parent !== app) top = top.parent;
    const name = o.material.name === "M_ToneHole" ? `${top.name}_hole` : top.name, { index, attributes } = o.geometry;
    for (let i = 0; i < index.count; i++) {
      v.fromBufferAttribute(attributes.position, index.getX(i)).applyMatrix4(o.matrixWorld).multiplyScalar(1000);
      (parts[name] ||= []).push(v.x, v.y, v.z);
    }
  });
  return Object.fromEntries(Object.entries(parts).map(([name, list]) => [name, Float32Array.from(list)]));
}

/**
 * Height map of the triangles that look towards `facing` (+1 = the way the key looks, -1 = towards the key), on the grid of a surface.
 * points: xyz of every vertex, triangles: vertex numbers, or null when points holds one triangle after another.
 * Keeps the highest triangle for +1, the lowest for -1; `which` (optional) gets the triangle's place in the list.
 */
export function heightMap(surface, points, triangles, facing, [low, high], out = new Float32Array(CELLS * CELLS), which = null) {
  const { origin: o, u, v, n } = surface, count = triangles ? triangles.length : points.length / 3;
  const corner = [new Float64Array(3), new Float64Array(3), new Float64Array(3)];
  out.fill(NaN);
  which?.fill(-1);
  for (let t = 0; t < count; t += 3) {
    for (let k = 0; k < 3; k++) {
      const p = (triangles ? triangles[t + k] : t + k) * 3, x = points[p] - o[0], y = points[p + 1] - o[1], z = points[p + 2] - o[2];
      corner[k][0] = (x * u[0] + y * u[1] + z * u[2] + HALF) / STEP;
      corner[k][1] = (x * v[0] + y * v[1] + z * v[2] + HALF) / STEP;
      corner[k][2] = x * n[0] + y * n[1] + z * n[2];
    }
    const [a, b, c] = corner, area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (area * facing < 1e-9 || a[2] < low - 4 || a[2] > high + 4) continue;
    const i0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]) - 1e-6)), i1 = Math.min(CELLS - 1, Math.floor(Math.max(a[0], b[0], c[0]) + 1e-6));
    const j0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]) - 1e-6)), j1 = Math.min(CELLS - 1, Math.floor(Math.max(a[1], b[1], c[1]) + 1e-6));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const p = ((i - a[0]) * (c[1] - a[1]) - (j - a[1]) * (c[0] - a[0])) / area, q = ((b[0] - a[0]) * (j - a[1]) - (b[1] - a[1]) * (i - a[0])) / area;
      if (p < -1e-6 || q < -1e-6 || p + q > 1 + 1e-6) continue;
      const h = a[2] + p * (b[2] - a[2]) + q * (c[2] - a[2]), cell = j * CELLS + i;
      if (h < low || h > high || (h - out[cell]) * facing <= 0) continue;
      out[cell] = h;
      if (which) which[cell] = t;
    }
  }
  return out;
}
/** Grid cell of a place on a surface (millimetres from its touch point, u across and v along the clarinet), and back. */
export const cellAt = (x, y) => Math.round((y + HALF) / STEP) * CELLS + Math.round((x + HALF) / STEP);
export const CELL_COUNT = CELLS * CELLS;

/** Where fingers touch, by key id, and "rest" for the thumb rest: frame, height map of the top, and the cells round and inside the rim of a tone hole. */
export function touchSurfaces(parts) {
  const make = (part, origin, normal, along) => {
    const l = Math.hypot(...normal), n = normal.map((x) => x / l), surface = { origin, n, v: along, u: cross(along, n) };
    surface.top = heightMap(surface, parts[part], null, 1, [-1.6, 6]);
    return surface;
  };
  const surfaces = {};
  for (const [part, key] of Object.entries(KEYS)) {
    const surface = surfaces[key.app_key_id] = make(part, key.touch_point_m.map((x) => x * 1000), key.surface_normal, [0, 1, 0]);
    if (key.kind !== "ring") continue;
    const radius = RING_RADIUS[part] || USUAL_RING;
    surface.rim = (count) => Array.from({ length: count }, (_, k) => cellAt(radius * Math.cos(2 * Math.PI * k / count), radius * Math.sin(2 * Math.PI * k / count)));
    surface.disc = Array.from({ length: CELL_COUNT }, (_, i) => i).filter((i) => Math.hypot(i % CELLS * STEP - HALF, Math.floor(i / CELLS) * STEP - HALF) <= radius);
    surface.rimHeight = RING_TUBE;
  }
  surfaces.rest = make("Thumb_Rest", [0, -274.9, -20.2], [0, -1, 0], [0, 0, -1]); // underside of the hook the right thumb carries
  return surfaces;
}

// ------------------------------------------------------------------------------------------------ distance to the instrument
const GRID = { step: 0.4, x: -28, y: -400, z: -28, nx: 141, ny: 951, nz: 141 }, TURN = 360;

/**
 * Distance from any point near the hands to the instrument: positive outside, negative inside.
 * Every part is filled from its outside down to the clarinet's axis, so that a finger that has gone right through a thin lever counts as inside it.
 */
export function distanceField(parts) {
  const { step, x: X, y: Y, z: Z, nx, ny, nz } = GRID, names = Object.keys(parts), size = nx * ny * nz;
  const reach = new Float32Array(TURN * ny), owner = new Uint8Array(TURN * ny).fill(255); // farthest surface by angle round the axis and height
  names.forEach((name, id) => {
    const t = parts[name];
    for (let i = 0; i < t.length; i += 9) {
      const a = t.subarray(i, i + 3), b = t.subarray(i + 3, i + 6), c = t.subarray(i + 6, i + 9);
      if (Math.max(a[1], b[1], c[1]) < Y || Math.min(a[1], b[1], c[1]) > Y + ny * step) continue;
      const side = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), n = Math.min(1200, Math.ceil(Math.max(side(a, b), side(a, c), side(b, c)) / 0.18));
      for (let p = 0; p <= n; p++) for (let q = 0; q <= n - p; q++) {
        const [x, y, z] = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * p / n + (c[k] - a[k]) * q / n), row = Math.round((y - Y) / step);
        if (row < 0 || row >= ny) continue;
        const cell = row * TURN + (Math.round(Math.atan2(x, z) / (2 * Math.PI) * TURN) + TURN) % TURN, r = Math.hypot(x, z);
        if (r > reach[cell]) { reach[cell] = r; owner[cell] = id; }
      }
    }
  });
  const inside = new Uint8Array(size), part = new Uint8Array(size).fill(255);
  for (let j = 0, i = 0; j < ny; j++) for (let k = 0; k < nz; k++) for (let h = 0; h < nx; h++, i++) {
    const x = X + h * step, z = Z + k * step, cell = j * TURN + (Math.round(Math.atan2(x, z) / (2 * Math.PI) * TURN) + TURN) % TURN;
    if (Math.hypot(x, z) < reach[cell]) { inside[i] = 1; part[i] = owner[cell]; }
  }
  const outer = squaredDistance(inside), inner = squaredDistance(inside.map((v) => 1 - v));
  const distance = Float32Array.from(inside, (v, i) => (v ? 0.5 - Math.sqrt(inner[i]) : Math.sqrt(outer[i]) - 0.5) * step);

  const at = (x, y, z) => {
    const a = (x - X) / step, b = (y - Y) / step, c = (z - Z) / step, h = Math.floor(a), j = Math.floor(b), k = Math.floor(c);
    if (h < 0 || j < 0 || k < 0 || h >= nx - 1 || j >= ny - 1 || k >= nz - 1) return 9;
    const p = a - h, q = b - j, r = c - k, o = (j * nz + k) * nx + h, line = nx, layer = nz * nx, d = distance;
    const row = (s) => (1 - p) * d[s] + p * d[s + 1];
    return (1 - q) * ((1 - r) * row(o) + r * row(o + line)) + q * ((1 - r) * row(o + layer) + r * row(o + layer + line));
  };
  /** Name of the part a point is inside of; undefined outside. A tone-hole disc counts as its key. */
  const partAt = (x, y, z) => {
    const h = Math.round((x - X) / step), j = Math.round((y - Y) / step), k = Math.round((z - Z) / step);
    return h < 0 || j < 0 || k < 0 || h >= nx || j >= ny || k >= nz ? undefined : names[part[(j * nz + k) * nx + h]]?.replace("_hole", "");
  };
  /** Unit direction in which the distance grows. */
  const away = (x, y, z) => {
    const e = 0.5, g = [at(x + e, y, z) - at(x - e, y, z), at(x, y + e, z) - at(x, y - e, z), at(x, y, z + e) - at(x, y, z - e)], l = Math.hypot(...g) || 1;
    return g.map((v) => v / l);
  };
  return { at, partAt, away };
}

/** Squared distance (in cells) from every cell to the nearest marked cell: exact, one axis after another (Felzenszwalb and Huttenlocher). */
function squaredDistance(marked) {
  const { nx, ny, nz } = GRID, d = Float32Array.from(marked, (v) => (v ? 0 : 1e6)), longest = Math.max(nx, ny, nz);
  const f = new Float64Array(longest), z = new Float64Array(longest + 1), v = new Int32Array(longest);
  const line = (start, stride, n) => {
    for (let q = 0; q < n; q++) f[q] = d[start + q * stride];
    let k = 0;
    v[0] = 0; z[0] = -1e20; z[1] = 1e20;
    for (let q = 1; q < n; q++) {
      let s;
      do { const p = v[k]; s = (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p); } while (s <= z[k] && --k >= 0);
      k++;
      v[k] = q; z[k] = s; z[k + 1] = 1e20;
    }
    k = 0;
    for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[start + q * stride] = (q - v[k]) ** 2 + f[v[k]]; }
  };
  for (let j = 0; j < ny; j++) {
    for (let k = 0; k < nz; k++) line((j * nz + k) * nx, 1, nx);
    for (let h = 0; h < nx; h++) line(j * nz * nx + h, nx, nz);
  }
  for (let i = 0; i < nz * nx; i++) line(i, nz * nx, ny);
  return d;
}
