// The common hand (공용 손 v1) on the app's hand skeleton: both hands, the forearms and the sleeves, and the fingertip fit.
// No page code and no data imports here, so that the Node tools in ../fit use exactly what the page uses.
import { BufferAttribute, BufferGeometry, Matrix4, Mesh, Object3D, Quaternion, Vector3 } from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { MasterHandRig } from "./master-hand-three.js";

const FINGERS = ["index", "middle", "ring", "pinky"];
/** The app bones the hand follows; in the app's GLB each name has an L_ or R_ prefix. */
export const FOLLOWED = ["wrist", "thumb-metacarpal", "thumb-phalanx-proximal", "thumb-phalanx-distal", "thumb-tip",
  ...FINGERS.flatMap((f) => ["phalanx-proximal", "phalanx-intermediate", "phalanx-distal", "tip"].map((p) => `${f}-finger-${p}`))];
/** The app bones the fingertip fit turns (hand_fit.json stores three angles for each, in this order). */
export const FITTED = ["wrist", "thumb-metacarpal", "thumb-phalanx-proximal", "thumb-phalanx-distal",
  ...FINGERS.flatMap((f) => ["proximal", "intermediate", "distal"].map((p) => `${f}-finger-phalanx-${p}`))];

// Where the forearms point (metres, clarinet coordinates): 25 cm behind the wrists of the app's rest pose. The hand may bend at the wrist.
const ELBOW = { R: [-0.062, -0.279, -0.353], L: [0.181, -0.143, -0.309] };
// The app's sleeve was made for its own thinner arm: widened, and moved towards the back of the hand, for this one.
const SLEEVE = { wide: 1.1, thick: 1.24, back: 0.0075 };

function skinnedMesh(root) {
  let mesh = null;
  root.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; });
  if (!mesh) throw new Error("공용 손 파일에 손 메시가 없습니다");
  mesh.frustumCulled = false;                             // bind-pose bounds do not follow the animated hand
  return mesh;
}

/** The app's sleeve as a rigid mesh on the forearm bone of the common hand. */
function makeSleeve(app, side, rig, size) {
  let worn = null;
  app.traverse((o) => { if (o.isSkinnedMesh && o.name === `Sleeve_${side}`) worn = o; });
  if (!worn) return null;
  const wrist = worn.skeleton.bones.findIndex((b) => b.name === `${side}_wrist`);
  const toWrist = worn.skeleton.boneInverses[wrist].clone().multiply(worn.bindMatrix);
  // app wrist: +Y fingertips, +Z back of the hand. Common hand's forearm bone: -Z fingertips, +Y back of the hand
  const k = 1 / size, x = (side === "L" ? -1 : 1) * SLEEVE.wide * k, reach = rig.bones.wrist.at.z;
  const toForearm = new Matrix4().set(x, 0, 0, 0, 0, 0, SLEEVE.thick * k, SLEEVE.back * k, 0, -k, 0, reach, 0, 0, 0, 1);
  const geometry = worn.geometry.clone().applyMatrix4(toForearm.multiply(toWrist));
  for (const name of ["skinIndex", "skinWeight"]) geometry.deleteAttribute(name);
  if (side === "L") {                                     // mirrored above: turn the triangles round, so that they still face outwards
    const order = geometry.index.array;
    for (let i = 0; i < order.length; i += 3) [order[i + 1], order[i + 2]] = [order[i + 2], order[i + 1]];
  }
  const sleeve = new Mesh(geometry, worn.material), end = new Mesh(sleeveEnd(geometry), worn.material);
  sleeve.name = `Common_Sleeve_${side}`;
  sleeve.frustumCulled = end.frustumCulled = false;
  sleeve.add(end);
  rig.bones.forearm.bone.add(sleeve);
  return sleeve;
}

/** A disc of the same cloth just inside the elbow end of a sleeve: seen from behind, the sleeve is closed and does not show the end of the arm. */
function sleeveEnd(geometry) {
  const { position } = geometry.attributes, points = Array.from({ length: position.count }, (_, i) => new Vector3().fromBufferAttribute(position, i));
  const end = Math.max(...points.map((p) => p.z)), ring = points.filter((p) => p.z > end - 1e-4); // forearm bone: +Z is away from the hand
  const centre = ring.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(ring.length);
  const polar = ring.map((p) => ({ angle: Math.atan2(p.y - centre.y, p.x - centre.x), radius: Math.hypot(p.x - centre.x, p.y - centre.y) }));
  // the ring holds the rims of the outside and of the lining: take the outside, and go just into the cloth
  const rim = polar.filter((a) => !polar.some((b) => Math.cos(a.angle - b.angle) > 0.9995 && b.radius > a.radius + 2e-4)).sort((a, b) => a.angle - b.angle);
  const disc = rim.map(({ angle, radius }) => new Vector3(centre.x + Math.cos(angle) * radius * 0.985, centre.y + Math.sin(angle) * radius * 0.985, end - 0.004));
  const made = new BufferGeometry().setFromPoints([centre.setZ(end - 0.004), ...disc]);
  made.setIndex(disc.flatMap((_, i) => [0, i + 1, (i + 1) % disc.length + 1]));
  made.computeVertexNormals();
  return made;
}

/** The common hand's arm is cut open about 10 cm behind the wrist: closes it with a slightly domed cap in the skin of the rim. */
function closeArm(rig) {
  const { mesh } = rig, { geometry, skeleton, bindMatrix } = mesh, { position, uv } = geometry.attributes, index = geometry.index;
  const forearm = rig.bones.forearm.bone, toBone = skeleton.boneInverses[skeleton.bones.indexOf(forearm)].clone().multiply(bindMatrix);
  const at = (i) => new Vector3().fromBufferAttribute(position, i).applyMatrix4(toBone);
  let end = -Infinity;                                    // forearm bone: +Z is away from the hand
  const z = Float32Array.from({ length: position.count }, (_, i) => { const v = at(i).z; end = Math.max(end, v); return v; });
  const key = (v) => v.toArray().map((x) => Math.round(x * 1e6)).join();
  const edges = new Map();                                // edges of the triangles near the end; the rim is where only one triangle meets the edge
  for (let t = 0; t < index.count; t += 3) {
    const tri = [index.getX(t), index.getX(t + 1), index.getX(t + 2)];
    if (Math.max(...tri.map((i) => z[i])) < end - 0.01) continue;
    tri.forEach((a, k) => {
      const b = tri[(k + 1) % 3], from = key(at(a)), to = key(at(b));
      if (edges.has(`${to}|${from}`)) edges.delete(`${to}|${from}`); else if (from !== to) edges.set(`${from}|${to}`, [from, to, a]);
    });
  }
  const next = new Map([...edges.values()].filter(([, , a]) => z[a] > end - 0.004).map(([from, to, a]) => [from, [to, a]]));
  const rim = [], first = next.keys().next().value;
  for (let k = first; next.has(k) && rim.length <= next.size; k = next.get(k)[0]) { rim.push(next.get(k)[1]); if (next.get(k)[0] === first) break; }
  if (rim.length < 12 || rim.length !== next.size) throw new Error("공용 손의 팔 끝 둘레를 찾지 못했습니다");
  const centre = rim.reduce((sum, i) => sum.add(at(i)), new Vector3()).divideScalar(rim.length), RINGS = 6, DOME = 0.011;
  const xyz = [], st = [], order = [], n = rim.length;
  for (let r = 0; r <= RINGS; r++) for (const i of rim) {
    const a = (r / RINGS) * Math.PI / 2, v = at(i).sub(centre).multiplyScalar(Math.cos(a)).add(centre);
    xyz.push(v.x, v.y, v.z + DOME * Math.sin(a));
    st.push(uv.getX(i), uv.getY(i));
  }
  for (let r = 0; r < RINGS; r++) for (let k = 0; k < n; k++) {
    const a = r * n + k, b = r * n + (k + 1) % n;
    order.push(b, a, a + n, b, a + n, b + n);             // the rim runs along the skin's own triangles, the cap the other way round
  }
  const cap = new BufferGeometry();
  cap.setAttribute("position", new BufferAttribute(new Float32Array(xyz), 3));
  cap.setAttribute("uv", new BufferAttribute(new Float32Array(st), 2));
  cap.setIndex(order);
  cap.computeVertexNormals();
  const skin = mesh.material.clone();
  skin.normalMap = null;
  const lid = new Mesh(cap, skin);
  lid.name = "Arm_End";
  lid.frustumCulled = false;
  forearm.add(lid);
}

/**
 * Puts the common hand on the app's skeleton.
 * app: scene of the app's GLB, hand: scene of the common hand's GLB, drivers: master_hand_drivers.json.
 * Throws when the hand does not fit the skeleton. follow() moves the hands to the app's bones: call it after every animation step.
 */
export function createHands(app, hand, drivers) {
  const sides = { R: { root: hand }, L: { root: clone(hand) } };
  for (const [side, s] of Object.entries(sides)) {
    s.bones = Object.fromEntries(FOLLOWED.map((j) => [j, app.getObjectByName(`${side}_${j}`)]));
    const missing = FOLLOWED.find((j) => !s.bones[j]);
    if (missing) throw new Error(`앱 뼈대에 ${side}_${missing}이(가) 없습니다`);
    s.elbow = new Object3D();
    s.elbow.name = `${side}_elbow`;
    s.elbow.position.fromArray(ELBOW[side]);
    s.elbow.updateMatrixWorld(true);
    s.bones.forearm = s.elbow;
    s.rig = new MasterHandRig(skinnedMesh(s.root), { drivers });
  }
  const follow = () => {
    sides.R.rig.follow(sides.R.bones);
    sides.L.rig.follow(sides.L.bones, { mirror: true });
  };
  follow();
  for (const s of Object.values(sides)) closeArm(s.rig);
  const sleeves = Object.entries(sides).map(([side, s]) => makeSleeve(app, side, s.rig, s.rig.map.size)).filter(Boolean);
  return { sides, roots: [sides.R.root, sides.L.root], sleeves, follow };
}

/**
 * Writes the fitted hand poses (hand_fit.json) into the app's clips, so that fading between clips keeps working.
 * Every pose is stored as turns of the "rest" clip: degrees about the bone's own axes, and the wrist's shift in millimetres.
 * The tracks get arrays of their own (clips of one GLB may share an array), so animation actions made earlier must be made again.
 */
export function applyFit(clips, fit) {
  const byName = new Map([...clips].map((c) => [c.name, c]));
  const tracks = (clip) => new Map(clip.tracks.map((t) => [t.name, t]));
  const rest = new Map([...tracks(byName.get(fit.base))].map(([name, t]) => [name, Array.from(t.values)]));
  const q0 = new Quaternion(), turn = new Quaternion(), axis = new Vector3();
  const write = (track, value) => { track.values = Float32Array.from(track.values, (_, i) => value[i % value.length]); };
  for (const [name, use] of Object.entries(fit.clips)) {
    const own = tracks(byName.get(name));
    for (const side of ["R", "L"]) {
      const pose = fit.poses[side][use[side]];
      FITTED.forEach((bone, b) => {
        const id = `${side}_${bone}.quaternion`, [x, y, z] = pose.turn.slice(b * 3, b * 3 + 3), angle = Math.hypot(x, y, z);
        q0.fromArray(rest.get(id));
        if (angle > 1e-6) q0.multiply(turn.setFromAxisAngle(axis.set(x, y, z).divideScalar(angle), angle * Math.PI / 180));
        write(own.get(id), q0.toArray());
      });
      const at = `${side}_wrist.position`;
      write(own.get(at), rest.get(at).slice(0, 3).map((v, i) => v + pose.shift[i] / 1000));
    }
  }
}
