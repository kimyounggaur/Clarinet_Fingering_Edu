// 공용 손 v1 도우미 (three.js). master_hand_v1_web.glb, master_hand_v1_light.glb, master_hand_v1.glb에 모두 쓴다.
//
//   import { MasterHandRig } from './master-hand-three.js';
//   const spec = await (await fetch('master_hand_spec.json')).json();
//   const rig = new MasterHandRig(skinnedMesh, spec);          // 불러온 직후, 자세를 넣기 전에 한 번
//   rig.setPose(spec.poses.fist);                              // 규격의 자세, 또는 같은 형식으로 만든 자세
//   mixer.update(dt); rig.update();                            // 손 GLB의 동작을 쓸 때: 매 프레임 mixer 다음에
//   mixer.update(dt); rig.follow(appBones);                    // 앱의 기존 뼈대와 동작을 그대로 따라갈 때: 매 프레임
//   hand.matrixAutoUpdate = false; hand.matrix.copy(rig.setGrip(grip, [1, 0, 1]));   // grip-trumpet.json: 1번과 3번 밸브를 누름
//   rig.contact('index-finger-pad', v);                        // 접촉 기준점의 위치
//
// 왼손: setPose만 쓰면 손 전체를 scale.x = -1로 뒤집는다. follow를 쓰면 { mirror: true }를 준다(뒤집기까지 해 준다).
// v0의 함수(setPose, setGrip, update, contact)와 자세 형식이 그대로 있고, setLengths와 follow가 새로 생겼다.
// mesh.frustumCulled = false로 두고, 재질에 정점 속성을 더할 때는 follow나 setLengths보다 먼저 mesh.geometry에 넣는다.
import * as THREE from 'three';

const DEG = 180 / Math.PI, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const FINGERS = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
const TIPS = ['thumb-tip', ...FINGERS.map((f) => f + '-tip')];
const CHAINS = [['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal'], ...FINGERS.map((f) => [f + '-phalanx-proximal', f + '-phalanx-intermediate', f + '-phalanx-distal'])];

function hat(v, at, k) { // 각도 구간을 직선으로 잇는 세기. k번째 각도에서 1
  const n = at.length - 1, s = Math.sign(at[n]), end = at[n] * s; v *= s;
  if (v <= 0) return 0;
  if (v >= end) return k === n ? Math.min(v / end, 1.12) : 0;
  for (let i = 0; i < n; i++) {
    const a = at[i] * s, b = at[i + 1] * s;
    if (v <= b) { const t = (v - a) / (b - a); return k === i ? 1 - t : k === i + 1 ? t : 0; }
  }
  return 0;
}

export class MasterHandRig {
  constructor(mesh, spec) {
    this.mesh = mesh; this.spec = spec; this.bones = {}; this.shapes = true;
    for (const b of mesh.skeleton.bones) this.bones[b.name] = { bone: b, rest: b.quaternion.clone(), inv: b.quaternion.clone().invert(), at: b.position.clone(), v: new THREE.Vector3() };
    this.index = spec.drivers.map((d) => mesh.morphTargetDictionary[d.shape]);
    if (this.index.includes(undefined)) throw new Error('손 파일에 굽힘 보정 모양이 없거나 규격과 다릅니다: ' + spec.drivers.filter((_, i) => this.index[i] === undefined).map((d) => d.shape).slice(0, 5).join(', '));
    this.q = new THREE.Quaternion(); this.axis = new THREE.Vector3(); this.map = null; // map: follow가 처음 불릴 때 알아낸 앱 뼈대와의 관계
    this.thumbSwing = 0.25; // 엄지 뿌리뼈 방향: 0 = 앱의 방향 그대로, 1 = 이 손의 뿌리 관절에서 본 방향
    this.source = mesh.geometry; this.inverses = mesh.skeleton.boneInverses; // 파일 그대로의 모양 (뼈 길이를 바꿔도 여기서 다시 만든다)
  }

  // { 관절: [x, y, z] } 편 손에서 돌아간 회전 벡터(도). 적지 않은 관절은 편 손으로 돌아간다
  setPose(pose) {
    for (const [name, j] of Object.entries(this.bones)) {
      const r = pose[name]; j.bone.quaternion.copy(j.rest);
      if (!r) continue;
      const a = Math.hypot(...r);
      if (a > 1e-9) j.bone.quaternion.multiply(this.q.setFromAxisAngle(this.axis.set(...r).divideScalar(a), a / DEG));
    }
    this.update();
  }

  // 악기를 쥔 자세 파일(grip-trumpet.json). down = 버튼마다 누른 정도(0~1). 손(미터)을 악기 자리에 놓는 행렬을 돌려준다
  setGrip(grip, down) {
    const pose = { ...grip.rest }, S = grip.steps;
    grip.buttons.forEach((b, i) => {
      const K = grip.keys[b.finger], x = clamp(down[i], 0, 1); let k = 0; while (k < S.length - 2 && x > S[k + 1]) k++;
      const t = (x - S[k]) / (S[k + 1] - S[k]), v = K[k].map((a, j) => a + (K[k + 1][j] - a) * t);
      pose[b.finger + '-phalanx-proximal'] = [v[0], v[1], 0]; pose[b.finger + '-phalanx-intermediate'] = [v[2], 0, 0]; pose[b.finger + '-phalanx-distal'] = [v[3], 0, 0];
    });
    this.setPose(pose); const m = grip.handToInstrument.map((r) => [r[0], r[1], r[2], r[3] / 1000]);
    return new THREE.Matrix4().set(...m[0], ...m[1], ...m[2], 0, 0, 0, 1);
  }

  // 뼈 길이. { 관절: [x, y, z] } 부모 관절에서 본 위치(미터). 적지 않은 관절은 원래 길이로 돌아간다.
  // 살도 함께 옮긴다: 관절 둘레의 살은 관절을 따라가고, 달라진 길이는 뼈 몸통에서 고르게 나뉜다.
  setLengths(at = {}) {
    for (const [name, j] of Object.entries(this.bones)) if (at[name]) j.bone.position.fromArray(at[name]); else j.bone.position.copy(j.at);
    this.reshape(at);
  }

  reshape(at, share = false) {
    const mesh = this.mesh, body = BODIES.get(this.source) || BODIES.set(this.source, bodyOf(this)).get(this.source), now = restJoints(this, at), move = new Float32Array(now.length * 3); let far = 0;
    now.forEach((m, i) => { for (let k = 0; k < 3; k++) { move[i * 3 + k] = m.elements[12 + k] - body.rest[i].elements[12 + k]; far = Math.max(far, Math.abs(move[i * 3 + k])); } });
    if (far < 5e-5) { mesh.geometry = this.source; mesh.skeleton.boneInverses = this.inverses; return; }
    if (share) { // 양손이 같은 길이면 모양 하나를 같이 쓴다 (그래픽 메모리 절약)
      const kept = FITS.get(this.source) || FITS.set(this.source, []).get(this.source), same = kept.find((f) => f.move.every((x, i) => Math.abs(x - move[i]) < 5e-5));
      if (same) { mesh.geometry = same.geometry; mesh.skeleton.boneInverses = same.inverses; return; }
    }
    const src = this.source.attributes.position, n = src.count, e = body.back.elements, { from, joint, part } = body;
    if (share || !this.own) { // 위치만 새로 만들고 나머지 자료는 원본과 같이 쓴다
      const g = new THREE.BufferGeometry(), o = this.source; for (const k in o.attributes) g.setAttribute(k, o.attributes[k]);
      g.setIndex(o.index); g.morphAttributes = o.morphAttributes; g.morphTargetsRelative = o.morphTargetsRelative; for (const q of o.groups) g.addGroup(q.start, q.count, q.materialIndex);
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); mesh.geometry = g; if (!share) this.own = g;
    } else mesh.geometry = this.own;
    const g = mesh.geometry, out = g.attributes.position;
    for (let i = 0; i < n; i++) {
      let x = 0, y = 0, z = 0;
      for (let k = from[i]; k < from[i + 1]; k++) { const w = part[k], q = joint[k] * 3; x += w * move[q]; y += w * move[q + 1]; z += w * move[q + 2]; }
      out.array[i * 3] = src.getX(i) + e[0] * x + e[4] * y + e[8] * z; out.array[i * 3 + 1] = src.getY(i) + e[1] * x + e[5] * y + e[9] * z; out.array[i * 3 + 2] = src.getZ(i) + e[2] * x + e[6] * y + e[10] * z;
    }
    out.needsUpdate = true; g.boundingSphere = g.boundingBox = null;
    mesh.skeleton.boneInverses = now.map((m) => m.clone().invert().multiply(body.bind));
    if (share) FITS.get(this.source).push({ move, geometry: g, inverses: mesh.skeleton.boneInverses });
  }

  // 관절 각도에서 굽힘 보정 모양의 세기를 계산한다
  update() {
    for (const j of Object.values(this.bones)) {
      const q = this.q.copy(j.inv).multiply(j.bone.quaternion);
      if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w);
      const s = Math.hypot(q.x, q.y, q.z), k = s < 1e-7 ? 2 : 2 * Math.atan2(s, q.w) / s;
      j.v.set(q.x * k, q.y * k, q.z * k).multiplyScalar(DEG);
    }
    const g = (n, axis) => this.bones[n].v[axis], w = this.mesh.morphTargetInfluences;
    this.spec.drivers.forEach((d, i) => {
      let v = 0;
      if (!this.shapes) v = 0;
      else if (d.type === 'ramp') v = hat(g(d.joint, d.axis), d.degrees, d.key);
      else if (d.type === 'ramp-min') { const s = Math.sign(d.degrees[d.degrees.length - 1]); v = hat(s * Math.max(0, Math.min(g(d.joints[0], d.axis) * s, g(d.joints[1], d.axis) * s)), d.degrees, d.key); }
      else v = clamp(g(d.a[0], d.a[1]) / d.a[2], 0, 1.2) * clamp(g(d.b[0], d.b[1]) / d.b[2], 0, 1.2);
      w[this.index[i]] = v;
    });
  }

  contact(name, out = new THREE.Vector3()) {
    const c = this.spec.contacts.find((x) => x.name === name), b = this.bones[c.joint].bone;
    b.updateWorldMatrix(true, false);
    return b.localToWorld(out.set(...c.position));
  }

  // 앱의 뼈대를 그대로 따라간다. source = { 관절 이름: 앱의 뼈(Object3D) }.
  // 필요한 관절: wrist와 손가락마다 세 마디(엄지는 metacarpal, proximal, distal). 손가락 끝(-tip)과 forearm은 있으면 넣는다.
  // 관절 위치와 방향은 앱의 것을 그대로 쓰고, 굽힘 보정만 이 손의 것을 더한다. 뼈의 축, 단위, 손 크기는 처음 불릴 때 스스로 알아낸다.
  // 처음 한 번 손 전체 크기를 앱의 손에 맞추고, 남는 마디 길이 차이만큼 살을 늘이거나 줄인다(fit: false면 살은 그대로 두고 관절만 옮긴다).
  // 엄지 뿌리 관절만은 앱마다 자리가 달라서 이 손의 자리를 바탕으로 한다: 다음 관절은 앱의 자리에 정확히 두고, 뿌리는 길이를 지키는 자리로 민다.
  // root는 이 손의 묶음(GLB 안의 묶음을 스스로 찾는다). 이 묶음의 자리와 크기를 앱의 손목에 맞춘다.
  follow(source, { mirror = false, root = holderOf(this.mesh), fit = true } = {}) {
    source.wrist.updateWorldMatrix(true, true);
    if (!this.map) this.map = matchBones(this, source, mirror);
    const { size, turn, shift, axes } = this.map, back = turn.clone().invert(), inv = source.wrist.matrixWorld.clone().invert();
    const m = new THREE.Matrix4(), s = new THREE.Vector3(), b0 = new THREE.Quaternion(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), flip = mirror ? -1 : 1;
    const at = (name) => { // 이 손의 손목에서 본 위치와 방향. 왼손은 거울로 뒤집어 오른손으로 본다
      const p = new THREE.Vector3(), a = axes[name];
      m.multiplyMatrices(inv, source[name].matrixWorld).decompose(p, b0, s);
      Z.copy(a.tip).applyQuaternion(b0).negate(); Y.copy(a.back).applyQuaternion(b0); Z.x *= flip; Y.x *= flip; p.x *= flip;
      const q = new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(X.crossVectors(Y, Z), Y, Z));
      return [p.divideScalar(size).sub(shift).applyQuaternion(back), q.premultiply(back)];
    };
    const M = new THREE.Vector3(), Q = new THREE.Quaternion(), lengths = {};
    CHAINS.forEach((chain, f) => {
      // 부모: 손허리뼈(편 손 그대로) 또는 손목
      const up = f ? this.bones[FINGERS[f - 1] + '-metacarpal'] : null;
      M.set(0, 0, 0); Q.identity();
      if (up) { M.copy(up.at); Q.copy(up.rest); up.bone.position.copy(up.at); up.bone.quaternion.copy(up.rest); }
      for (const name of chain) {
        const [p, q] = at(name), b = this.bones[name].bone;
        if (name === 'thumb-metacarpal') {
          const next = at(chain[1])[0], own = this.bones[chain[1]].at, dir = next.clone().sub(this.bones[name].at).normalize();
          q.premultiply(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(own.clone().normalize().applyQuaternion(q), dir), this.thumbSwing)); p.copy(next).sub(own.clone().applyQuaternion(q));
        }
        const iq = Q.clone().invert();
        b.position.copy(p).sub(M).applyQuaternion(iq); b.quaternion.copy(iq).multiply(q);
        if (f || name === 'thumb-phalanx-distal') lengths[name] = b.position.toArray();
        M.copy(p); Q.copy(q);
      }
    });
    if (fit && !this.fitted) { this.reshape(lengths, true); this.fitted = true; }
    if (source.forearm) { // 앱에 아래팔 뼈가 있으면 손목이 꺾인 방향도 따라간다 (팔의 비틀림은 옮기지 않는다)
      const { bone: wrist, rest, at: arm } = this.bones.wrist, a = arm.clone().normalize().applyQuaternion(rest.clone().invert());
      const elbow = X.setFromMatrixPosition(m.multiplyMatrices(inv, source.forearm.matrixWorld)); elbow.x *= flip; const u = elbow.negate().applyQuaternion(back);
      if (u.length() > 0.02 * size) wrist.quaternion.copy(rest).multiply(new THREE.Quaternion().setFromUnitVectors(u.normalize(), a));
    }
    // 손 전체를 앱의 손목 자리에 놓는다
    root.updateWorldMatrix(true, true);
    const own = m.copy(root.matrixWorld).invert().multiply(this.bones.wrist.bone.matrixWorld).clone().invert();
    const world = source.wrist.matrixWorld.clone().multiply(new THREE.Matrix4().makeScale(size * flip, size, size)).multiply(new THREE.Matrix4().compose(shift, turn, new THREE.Vector3(1, 1, 1))).multiply(own);
    if (root.parent) world.premultiply(root.parent.matrixWorld.clone().invert());
    root.matrixAutoUpdate = false; root.matrix.copy(world); root.updateMatrixWorld(true);
    this.update();
  }
}

const FITS = new WeakMap(), BODIES = new WeakMap(); // 파일의 모양 → 길이를 맞춰 만든 모양들, 정점이 따라 움직일 관절

// 편 손의 관절 행렬 (뼈대 맨 위 뼈의 부모에서 본 값, 미터). at에 적힌 관절은 그 길이로
function restJoints(rig, at = {}) {
  const bones = rig.mesh.skeleton.bones, one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), out = [];
  const go = (i) => { if (out[i]) return out[i]; const b = bones[i], j = rig.bones[b.name], m = new THREE.Matrix4().compose(at[b.name] ? p.fromArray(at[b.name]) : p.copy(j.at), j.rest, one), up = bones.indexOf(b.parent); if (up >= 0) m.premultiply(go(up)); return (out[i] = m); };
  bones.forEach((_, i) => go(i)); return out;
}

// 정점마다 어느 관절을 얼마나 따라 움직일지. 뼈의 시작 관절과 다음 관절 사이에서는 놓인 자리에 따라 나눈다
function bodyOf(rig) {
  const bones = rig.mesh.skeleton.bones, id = Object.fromEntries(bones.map((b, i) => [b.name, i])), rest = restJoints(rig), bind = rest[0].clone().multiply(rig.inverses[0]), P = rest.map((m) => new THREE.Vector3().setFromMatrixPosition(m));
  const next = new Map(); CHAINS.forEach((c, f) => c.forEach((name, k) => next.set(id[name], id[c[k + 1] || TIPS[f]])));
  const roots = FINGERS.map((f) => [id[f + '-metacarpal'], id[f + '-phalanx-proximal']]), palm = new Set([id.wrist, ...roots.map((r) => r[0])]);
  const { position, skinIndex, skinWeight } = rig.source.attributes, n = position.count, from = new Uint32Array(n + 1), joint = [], part = [], x = new THREE.Vector3(), line = new THREE.Line3(), c = new THREE.Vector3(), sum = new Float32Array(bones.length);
  for (let i = 0; i < n; i++) {
    x.fromBufferAttribute(position, i).applyMatrix4(bind); sum.fill(0);
    for (let k = 0; k < 4; k++) {
      const w = skinWeight.getComponent(i, k), b = skinIndex.getComponent(i, k); if (!w) continue;
      if (next.has(b)) { const e = next.get(b), t = line.set(P[b], P[e]).closestPointToPointParameter(x, true); sum[b] += w * (1 - t); sum[e] += w * t; }
      else if (palm.has(b)) { // 손바닥: 가까운 손허리뼈일수록 그 손가락 뿌리를 많이 따라간다
        const near = roots.map(([a, e]) => { const t = line.set(P[a], P[e]).closestPointToPointParameter(x, true); return [e, t, 1 / (line.at(t, c).distanceToSquared(x) + 1e-5) ** 2]; }), all = near.reduce((s, r) => s + r[2], 0);
        for (const [e, t, v] of near) sum[e] += (w * t * v) / all;
      }
    }
    for (let b = 0; b < sum.length; b++) if (sum[b] > 1e-4) { joint.push(b); part.push(sum[b]); }
    from[i + 1] = joint.length;
  }
  return { rest, bind, back: bind.clone().invert(), from, joint: Uint8Array.from(joint), part: Float32Array.from(part) };
}

// 손 메시와 뼈대를 함께 담은 가장 가까운 묶음 (GLB 안에 있으므로 앱의 다른 물체를 움직이지 않는다)
function holderOf(mesh) {
  let o = mesh.skeleton.bones[0]; while (o.isBone && o.parent) o = o.parent;
  for (; o; o = o.parent) { let hit = false; o.traverse((x) => { hit ||= x === mesh; }); if (hit) return o; }
  return mesh.parent;
}

// 앱의 뼈대를 처음 볼 때 한 번: 크기의 비, 손바닥이 놓인 자리, 뼈마다 어느 축이 손끝(tip)과 손등(back)인지
function matchBones(rig, source, mirror) {
  const inv = source.wrist.matrixWorld.clone().invert(), flip = (v) => { if (mirror) v.x = -v.x; return v; }, bones = rig.mesh.skeleton.bones, rest = restJoints(rig);
  const home = rest[bones.indexOf(rig.bones.wrist.bone)].clone().invert(), mine = (j) => home.clone().multiply(rest[bones.indexOf(rig.bones[j].bone)]);
  const own = (j) => new THREE.Vector3().setFromMatrixPosition(mine(j)), app = (j) => flip(new THREE.Vector3().setFromMatrixPosition(source[j].matrixWorld).applyMatrix4(inv));
  const length = (get) => CHAINS.slice(1).reduce((sum, chain) => sum + chain.reduce((t, j, i) => t + get(j).distanceTo(get(i ? chain[i - 1] : 'wrist')), 0), 0);
  const size = length(app) / length(own), palm = ['wrist', ...FINGERS.map((f) => f + '-phalanx-proximal')];
  const fits = fitPalm(palm.map(own), palm.map((j) => app(j).divideScalar(size)));
  const near = (v, not) => { // 가장 가까운 축 (not과 나란한 축은 뺀다)
    const e = v.toArray().map((x, i) => (not && Math.abs(not.getComponent(i)) > 0.5 ? 0 : x)), k = e.reduce((b, x, i) => (Math.abs(x) > Math.abs(e[b]) ? i : b), 0);
    return new THREE.Vector3().setComponent(k, Math.sign(e[k]));
  };
  const key = (v) => v.toArray().map(Math.round).join(), most = (list) => { const n = new Map(); for (const x of list) n.set(x, (n.get(x) || 0) + 1); return [...n].reduce((a, b) => (b[1] > a[1] ? b : a), ['', 0]); };
  const bone = (j) => { const q = new THREE.Quaternion(); inv.clone().multiply(source[j].matrixWorld).decompose(new THREE.Vector3(), q, new THREE.Vector3()); return q; }; // 앱 손목에서 본 방향
  // 뼈의 좌표에서 다음 관절이 있는 쪽. 끝마디는 손가락 끝(-tip)이 없으면 앞 마디와 같다고 본다
  const ahead = {}; CHAINS.forEach((chain, f) => chain.forEach((j, k) => { const next = source[chain[k + 1] || TIPS[f]]; ahead[j] = next ? new THREE.Vector3().setFromMatrixPosition(next.matrixWorld).applyMatrix4(source[j].matrixWorld.clone().invert()).normalize() : ahead[chain[k - 1]].clone(); }));
  // 손가락뼈 여덟 개(끝마디 빼고)가 모두 같은 축을 손끝 쪽으로 쓰면 축이 뼈에 맞춰진 뼈대다
  const aligned = CHAINS.slice(1).every((c) => c.slice(0, 2).every((j) => near(ahead[j]).dot(ahead[j]) > 0.94 && key(near(ahead[j])) === key(near(ahead[CHAINS[1][0]]))));
  if (!aligned && CHAINS.slice(1).some((c, f) => !source[TIPS[f + 1]] && ahead[c[0]].dot(ahead[c[1]]) < 0.96)) throw new Error('follow: 뼈마다 축이 달라 끝마디의 방향을 알 수 없습니다. source에 손가락 끝(-tip) 관절도 넣어 주세요.');
  const tryFit = ({ q: turn, p: shift }) => {
    const back = turn.clone().invert(), axes = {};
    CHAINS.forEach((chain) => chain.forEach((j) => {
      const b = bone(j), a = near(ahead[j]), snap = aligned && a.dot(ahead[j]) > 0.94, tip = snap ? a : ahead[j].clone();
      // 손등 쪽: 이 손의 같은 뼈를 앱의 손끝 방향으로 돌려 놓았을 때의 손등
      const R = mine(j), t0 = new THREE.Vector3().setFromMatrixColumn(R, 2).negate(), d0 = new THREE.Vector3().setFromMatrixColumn(R, 1), t1 = flip(tip.clone().applyQuaternion(b)).applyQuaternion(back);
      const want = flip(d0.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(t0, t1)).applyQuaternion(turn)).applyQuaternion(b.clone().invert());
      axes[j] = { tip, back: snap ? near(want, tip) : want.addScaledVector(tip, -want.dot(tip)).normalize(), snap };
    }));
    // 축이 맞춰진 뼈대는 한 손의 뼈들이 손등 쪽도 같은 축을 쓴다. 손가락뼈 열둘 가운데 아홉 이상이 같으면 나머지와 엄지도 그 축을 따른다
    // (크게 돌아간 뼈나 엄지는 이 손의 손등으로 짐작하면 90도 틀릴 수 있다)
    if (aligned) {
      const [best, n] = most(CHAINS.slice(1).flat().filter((j) => axes[j].snap).map((j) => key(axes[j].tip) + '/' + key(axes[j].back))), [t, d] = best.split('/');
      if (n > 8) for (const a of Object.values(axes)) if (a.snap && key(a.tip) === t) a.back.fromArray(d.split(',').map(Number));
    }
    let bend = 0; for (const chain of CHAINS.slice(1)) for (let k = 1; k < 3; k++) bend += axes[chain[k]].tip.clone().applyQuaternion(bone(chain[k])).dot(axes[chain[k - 1]].back.clone().applyQuaternion(bone(chain[k - 1]))); // 손등 쪽으로 굽은 정도(사인 값의 합)
    return { size, turn, shift, axes, bend, aligned };
  };
  // 손가락이 손바닥 쪽으로 굽는 답을 고른다. 두 번째 답은 첫 번째만큼 잘 맞을 때만 본다
  const first = tryFit(fits[0]); if (first.bend < 0.3) return first;
  const second = fits[1].error < fits[0].error * 1.5 + 0.002 && tryFit(fits[1]); if (second && second.bend < first.bend) return second;
  if (first.bend < 0.8) return first; // 거의 편 손
  throw new Error('follow: 손가락이 손등 쪽으로 굽어 보입니다. ' + (mirror ? '오른손이면 mirror를 빼세요.' : '왼손이면 { mirror: true }를 주세요.'));
}

// 두 손바닥(손목과 손가락 뿌리 네 곳)을 겹치는 회전과 이동: b ≈ q·a + p. 잘 맞는 순서로 둘을 돌려준다.
// 다섯 점은 거의 한 평면이라, 손을 뒤집어 놓은 두 번째 답도 비슷하게 맞을 수 있다.
function fitPalm(a, b) {
  const n = a.length, ca = new THREE.Vector3(), cb = new THREE.Vector3(); a.forEach((v) => ca.add(v)); b.forEach((v) => cb.add(v)); ca.divideScalar(n); cb.divideScalar(n);
  const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  a.forEach((v, i) => { const x = v.clone().sub(ca).toArray(), y = b[i].clone().sub(cb).toArray(); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) S[r][c] += x[r] * y[c]; });
  const [[xx, xy, xz], [yx, yy, yz], [zx, zy, zz]] = S, N = [[xx + yy + zz, yz - zy, zx - xz, xy - yx], [yz - zy, xx - yy - zz, xy + yx, zx + xz], [zx - xz, xy + yx, yy - xx - zz, yz + zy], [xy - yx, zx + xz, yz + zy, zz - xx - yy]];
  const V = [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => +(r === c))); // 대칭 행렬의 고유 벡터(야코비 회전). 값이 클수록 잘 맞는 회전이다
  for (let sweep = 0; sweep < 12; sweep++) for (let i = 0; i < 3; i++) for (let j = i + 1; j < 4; j++) {
    if (Math.abs(N[i][j]) < 1e-18) continue;
    const t = 0.5 * Math.atan2(2 * N[i][j], N[j][j] - N[i][i]), c = Math.cos(t), s = Math.sin(t);
    for (let k = 0; k < 4; k++) { const x = N[k][i], y = N[k][j]; N[k][i] = c * x - s * y; N[k][j] = s * x + c * y; }
    for (let k = 0; k < 4; k++) { const x = N[i][k], y = N[j][k]; N[i][k] = c * x - s * y; N[j][k] = s * x + c * y; const u = V[k][i], v = V[k][j]; V[k][i] = c * u - s * v; V[k][j] = s * u + c * v; }
  }
  return [0, 1, 2, 3].sort((i, j) => N[j][j] - N[i][i]).slice(0, 2).map((k) => {
    const q = new THREE.Quaternion(V[1][k], V[2][k], V[3][k], V[0][k]).normalize(), p = cb.clone().sub(ca.clone().applyQuaternion(q));
    return { q, p, error: Math.sqrt(a.reduce((e, v, i) => e + v.clone().applyQuaternion(q).add(p).distanceToSquared(b[i]), 0) / n) };
  });
}
