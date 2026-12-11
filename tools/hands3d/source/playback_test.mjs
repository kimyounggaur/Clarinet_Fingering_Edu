// Load the scene GLB in three.js (Node), play every clip and compare bone world positions with the solver's joints.
import fs from 'fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
globalThis.self = globalThis;
globalThis.createImageBitmap = undefined;           // textures are not decoded in Node; geometry/skin/anim are
const buf = fs.readFileSync(process.argv[2]);
const expected = JSON.parse(fs.readFileSync('expected_joints.json', 'utf8'));
const loader = new GLTFLoader();
loader.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', (gltf) => {
  const scene = gltf.scene;
  const mixer = new THREE.AnimationMixer(scene);
  let skinned = 0; scene.traverse(o => { if (o.isSkinnedMesh) skinned++; });
  console.log('clips', gltf.animations.length, 'skinnedMeshes', skinned);
  const keys = []; scene.traverse(o => { if (/^key_\d\d$/.test(o.name)) keys.push(o.name); });
  console.log('key nodes', keys.length, keys.slice(0, 3).join(','), '...');
  let worst = 0, worstClip = '', n = 0;
  const v = new THREE.Vector3();
  for (const clip of gltf.animations) {
    mixer.stopAllAction();
    const act = mixer.clipAction(clip); act.reset().play(); mixer.update(0); scene.updateMatrixWorld(true);
    const exp = expected[clip.name];
    if (!exp) { console.log('no expectation for', clip.name); continue; }
    for (const [jn, p] of Object.entries(exp)) {
      const bone = scene.getObjectByName(jn.replace(/[\[\]\.:\/]/g, '_'));
      if (!bone) { console.log('missing bone', jn); continue; }
      bone.getWorldPosition(v);
      const d = Math.hypot(v.x - p[0], v.y - p[1], v.z - p[2]);
      if (d > worst) { worst = d; worstClip = clip.name + ' ' + jn; }
      n++;
    }
  }
  console.log(`checked ${n} joint positions over ${gltf.animations.length} clips; max deviation ${(worst * 1000).toFixed(3)} mm at ${worstClip}`);
  // skinning sanity: deformed vertex bounds differ between two clips
  const hand = scene.getObjectByName('Hand_R') || scene.getObjectByName('Hand_R_1');
  const bbox = (name) => { mixer.stopAllAction(); mixer.clipAction(gltf.animations.find(c => c.name === name)).reset().play(); mixer.update(0); scene.updateMatrixWorld(true);
    const b = new THREE.Box3(); const p = new THREE.Vector3(); let mesh; hand.traverse(o => { if (o.isSkinnedMesh && !mesh) mesh = o; });
    const pos = mesh.geometry.attributes.position; for (let i = 0; i < pos.count; i += 7) { mesh.getVertexPosition(i, p); p.applyMatrix4(mesh.matrixWorld); b.expandByPoint(p); } return b; };
  const a = bbox('rest'), b = bbox('E3');
  console.log('right-hand skinned bbox rest', a.min.toArray().map(x => x.toFixed(3)), '-> E3', b.min.toArray().map(x => x.toFixed(3)));
}, (e) => { console.error('LOAD ERROR', e); process.exit(1); });
