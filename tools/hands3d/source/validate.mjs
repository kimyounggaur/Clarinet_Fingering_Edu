import fs from 'fs';
import validator from 'gltf-validator';
for (const fn of process.argv.slice(2)) {
  const data = new Uint8Array(fs.readFileSync(fn));
  const r = await validator.validateBytes(data, { maxIssues: 50 });
  const i = r.issues;
  console.log(fn.split('/').pop(), `errors=${i.numErrors} warnings=${i.numWarnings} infos=${i.numInfos} hints=${i.numHints}`,
    `| anims=${r.info.animationCount} materials=${r.info.materialCount} tris=${r.info.totalTriangleCount} maxInfluences=${r.info.maxInfluences}`);
  for (const m of i.messages.filter(m => m.severity <= 1).slice(0, 8)) console.log('   ', m.severity === 0 ? 'ERROR' : 'WARN', m.code, m.pointer || '', m.message.slice(0, 120));
}
