// Measures the fitted hands in all 62 fingerings, both hand files, the way the page poses them, and fails when a fingertip is off.
// usage: cd tools/view3d && npm run check-fit
import fs from "node:fs";
import { CELL_COUNT, distanceField, heightMap, instrumentParts, touchSurfaces } from "./clarinet.mjs";
import { CLIPS, FILES, FINGERS, fingerStates, openLab, touched, touchedParts } from "./lab.mjs";
import { overlaps } from "./solver.mjs";

/** Millimetres. sunk: metal inside the finger; rim: where a tone hole is least covered; stray: skin inside a part that finger does not press. */
const ALLOWED = { gap: 0.1, sunk: 3.5, rim: 1, stray: 0.5, crossed: 0.3 };
const fit = JSON.parse(fs.readFileSync(new URL("../src/hand_fit.json", import.meta.url), "utf8"));
let field = null, bad = 0;

for (const file of [FILES.hand, FILES.light]) {
  const lab = await openLab({ hand: file, fit }), parts = instrumentParts(lab.app), surfaces = touchSurfaces(parts);
  field ||= distanceField(parts);
  const worst = { gap: 0, sunk: 0, rim: 0, stray: 0, crossed: 0 }, where = {}, sunk = [];
  const note = (what, value, place) => { if (value > worst[what]) { worst[what] = value; where[what] = place; } if (value > ALLOWED[what]) { bad++; console.log(`  too much ${what}: ${value.toFixed(2)} mm, ${place}`); } };
  let touches = 0, holes = 0;
  for (const clip of Object.keys(CLIPS)) {
    lab.show(clip);
    for (const [side, { skin }] of Object.entries(lab.sides)) {
      const at = skin.pose(), states = fingerStates(clip, side), own = states.map(touchedParts);
      states.forEach((state, f) => touched(state).forEach((key) => {
        const surface = surfaces[key], place = `${clip} ${side} ${FINGERS[f]} on ${key}`, heights = heightMap(surface, at, skin.fingerTriangles[f], -1, [-12, 14]);
        let nearest = Infinity;
        for (let i = 0; i < CELL_COUNT; i++) if (heights[i] - surface.top[i] < nearest) nearest = heights[i] - surface.top[i];
        touches++;
        note("gap", Math.max(0, nearest), place);
        note("sunk", Math.max(0, -nearest), place);
        sunk.push(Math.max(0, -nearest));
        if (!surface.rim) return;
        holes++;
        note("rim", Math.max(0, ...surface.rim(48).map((cell) => (Number.isNaN(heights[cell]) ? 9 : heights[cell] - surface.rimHeight))), place);
      }));
      for (let i = 0; i < skin.count; i++) {
        const x = at[i * 3], y = at[i * 3 + 1], z = at[i * 3 + 2], d = field.at(x, y, z), f = skin.finger[i];
        if (d < 0 && !own[f]?.includes(field.partAt(x, y, z))) note("stray", -d, `${clip} ${side} ${FINGERS[f] || "palm"} in ${field.partAt(x, y, z)}`);
      }
      for (let f = 0; f < 4; f++) for (let g = f + 1; g < 5; g++) { const o = overlaps(skin, f, g, 0)[0]; if (o) note("crossed", -o.gap, `${clip} ${side} ${FINGERS[f]} and ${FINGERS[g]}`); }
    }
  }
  console.log(`${file}: ${touches} touches (${holes} tone holes) in ${Object.keys(CLIPS).length} fingerings; metal in the skin ${(sunk.reduce((a, b) => a + b) / sunk.length).toFixed(2)} mm on average`);
  for (const [what, value] of Object.entries(worst)) console.log(`  largest ${what.padEnd(7)} ${value.toFixed(2)} mm (allowed ${ALLOWED[what]})  ${where[what] || ""}`);
}
console.log(bad ? `check-fit: FAIL — ${bad} places` : "check-fit: PASS");
process.exit(bad ? 1 : 0);
