// Measures the fitted hands in all 62 fingerings, both hand files, the way the page poses them, and fails when a finger is off.
// usage: cd tools/view3d && npm run check-fit
import fs from "node:fs";
import { CELL_COUNT, distanceField, heightMap, instrumentParts, touchSurfaces } from "./clarinet.mjs";
import { CLIPS, FILES, FINGERS, fingerStates, openLab, touched, touchedParts } from "./lab.mjs";
import { overlaps } from "./solver.mjs";

/**
 * Millimetres that are still good.
 * gap: between a finger and the key it presses; sunk: metal inside the finger; rim: where a closed tone hole is least covered;
 * stray: skin inside a part that finger does not press; crossed: fingers inside each other
 */
const AT_MOST = { gap: 0.1, sunk: 3.5, rim: 1, stray: 0.5, crossed: 0.3 };
/**
 * lifted: between the clarinet and a finger that presses nothing; open: between the skin and the ring of a tone hole that must be open;
 * seen: per cent of the open thumb hole in sight from straight behind while the thumb holds the register key alone
 */
const AT_LEAST = { lifted: 2.5, open: 1, seen: 90 };

const fit = JSON.parse(fs.readFileSync(new URL("../src/hand_fit.json", import.meta.url), "utf8"));
let field = null, bad = 0;

for (const file of [FILES.hand, FILES.light]) {
  const lab = await openLab({ hand: file, fit }), parts = instrumentParts(lab.app), surfaces = touchSurfaces(parts), sunk = [];
  field ||= distanceField(parts);
  const worst = Object.fromEntries([...Object.keys(AT_MOST).map((what) => [what, { value: 0, place: "" }]), ...Object.keys(AT_LEAST).map((what) => [what, { value: Infinity, place: "" }])]);
  const note = (what, value, place) => {
    const sign = what in AT_MOST ? 1 : -1, limit = AT_MOST[what] ?? AT_LEAST[what];
    if ((value - worst[what].value) * sign > 0) worst[what] = { value, place };
    if ((value - limit) * sign > 0) { bad++; console.log(`  not good: ${what} ${value.toFixed(2)}, ${place}`); }
  };
  let holes = 0;
  for (const clip of Object.keys(CLIPS)) {
    lab.show(clip);
    const pressed = new Set();
    for (const [side, { skin }] of Object.entries(lab.sides)) {
      const at = skin.pose(), states = fingerStates(clip, side), own = states.map(touchedParts);
      states.forEach((state, f) => touched(state).forEach((key) => {
        const surface = surfaces[key], place = `${clip} ${side} ${FINGERS[f]} on ${key}`, heights = heightMap(surface, at, skin.fingerTriangles[f], -1, [-12, 14]);
        let nearest = Infinity;
        for (let i = 0; i < CELL_COUNT; i++) if (heights[i] - surface.top[i] < nearest) nearest = heights[i] - surface.top[i];
        pressed.add(key);
        note("gap", Math.max(0, nearest), place);
        note("sunk", Math.max(0, -nearest), place);
        sunk.push(Math.max(0, -nearest));
        if (!surface.rim) return;
        holes++;
        note("rim", Math.max(0, ...surface.rim(48).map((cell) => (Number.isNaN(heights[cell]) ? 9 : heights[cell] - surface.rimHeight))), place);
      }));
      const above = states.map((state) => (state === "hover" ? Infinity : NaN));
      for (let i = 0; i < skin.count; i++) {
        const x = at[i * 3], y = at[i * 3 + 1], z = at[i * 3 + 2], d = field.at(x, y, z), f = skin.finger[i];
        if (d < above[f]) above[f] = d;
        if (d < 0 && !own[f]?.includes(field.partAt(x, y, z))) note("stray", -d, `${clip} ${side} ${FINGERS[f] || "palm"} in ${field.partAt(x, y, z) || "an edge"}`);
      }
      above.forEach((d, f) => { if (states[f] === "hover") note("lifted", d, `${clip} ${side} ${FINGERS[f]}`); });
      for (let f = 0; f < 4; f++) for (let g = f + 1; g < 5; g++) { const o = overlaps(skin, f, g, 0)[0]; if (o) note("crossed", -o.gap, `${clip} ${side} ${FINGERS[f]} and ${FINGERS[g]}`); }
    }
    for (const [key, surface] of Object.entries(surfaces)) {
      if (!surface.rim || pressed.has(key)) continue;
      const over = Object.values(lab.sides).map(({ skin }) => heightMap(surface, skin.points, skin.triangles, -1, [-4, 40]));
      note("open", Math.min(...over.flatMap((heights) => surface.disc.map((cell) => (Number.isNaN(heights[cell]) ? Infinity : heights[cell] - surface.rimHeight)))), `${clip} hole ${key}`);
      if (key === "3" && fingerStates(clip, "L")[0] === "1") note("seen", surface.disc.filter((cell) => over.every((heights) => Number.isNaN(heights[cell]))).length / surface.disc.length * 100, clip);
    }
  }
  console.log(`${file}: ${sunk.length} touches (${holes} tone holes) in ${Object.keys(CLIPS).length} fingerings; metal in the skin ${(sunk.reduce((a, b) => a + b) / sunk.length).toFixed(2)} mm on average`);
  for (const [what, { value, place }] of Object.entries(worst)) console.log(`  ${what.padEnd(8)}${value.toFixed(2).padStart(6)}  (${what in AT_MOST ? `at most ${AT_MOST[what]}` : `at least ${AT_LEAST[what]}`})  ${place}`);
}
console.log(bad ? `check-fit: FAIL — ${bad} places` : "check-fit: PASS");
process.exit(bad ? 1 : 0);
