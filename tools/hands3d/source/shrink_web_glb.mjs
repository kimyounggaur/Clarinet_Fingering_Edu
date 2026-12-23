// Packs the web model of the asset pack (glb/web/clarinet_hands_fingering_web.glb, about 7 MB) into the file the page loads
// (assets/clarinet_hands_fingering_web.glb). Bones, clips, clarinet and sleeves keep exactly the same numbers: they are only compressed
// (meshopt, no filter). The old hands, which the page shows only when the common hand cannot be loaded, get JPEG skins and smaller vertices.
// The page can unpack meshopt; Blender may not open the packed file, so keep the pack's own files for editing.
//   npm install --no-save @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer sharp
//   node tools/hands3d/source/shrink_web_glb.mjs <pack's web GLB> assets/clarinet_hands_fingering_web.glb
//   (set TOOLS_MODULES=/path/to/node_modules/ if the packages are installed somewhere else)
import fs from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const [source, target] = process.argv.slice(2);
if (!source || !target) throw new Error("usage: node shrink_web_glb.mjs <in.glb> <out.glb>");
const req = createRequire(process.env.TOOLS_MODULES ? process.env.TOOLS_MODULES.replace(/\/?$/, "/") : import.meta.url);
const load = (name) => import(pathToFileURL(req.resolve(name)));
const { NodeIO } = await load("@gltf-transform/core");
const { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } = await load("@gltf-transform/extensions");
const { reorder } = await load("@gltf-transform/functions");
const { MeshoptDecoder, MeshoptEncoder } = await load("meshoptimizer");
const sharp = req("sharp");
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(source), root = doc.getRoot();

for (const texture of root.listTextures()) {
  if (!/^T_Hand_/.test(texture.getName())) continue;
  const quality = /Normal/.test(texture.getName()) ? 92 : 88;
  texture.setImage(await sharp(texture.getImage()).removeAlpha().jpeg({ quality, chromaSubsampling: "4:4:4", mozjpeg: true }).toBuffer()).setMimeType("image/jpeg");
}

// 0–1 or -1–1 values of the hands as small whole numbers. Positions stay as they are, so the skeleton needs no change.
const small = { NORMAL: [Int8Array, 127], TANGENT: [Int8Array, 127], TEXCOORD_0: [Uint16Array, 65535], WEIGHTS_0: [Uint8Array, 255] };
const hands = root.listMeshes().filter((mesh) => /^Hand_[LR]$/.test(mesh.getName()));
if (hands.length !== 2) throw new Error("expected the meshes Hand_L and Hand_R");
const done = new Set();
for (const mesh of hands) for (const part of mesh.listPrimitives()) for (const [name, [Type, most]] of Object.entries(small)) {
  const accessor = part.getAttribute(name);
  if (!accessor || done.has(accessor)) continue;
  done.add(accessor);
  const from = accessor.getArray(), to = Type.from(from, (v) => Math.round(Math.max(-most, Math.min(most, v * most))));
  if (name === "WEIGHTS_0") for (let i = 0; i < to.length; i += 4) {           // rounding must not change the sum
    const four = to.subarray(i, i + 4), most4 = four.indexOf(Math.max(...four));
    four[most4] += 255 - four.reduce((sum, v) => sum + v, 0);
  }
  accessor.setArray(to).setNormalized(true);
}
doc.createExtension(KHRMeshQuantization).setRequired(true);
await doc.transform(reorder({ encoder: MeshoptEncoder, target: "size" }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
fs.writeFileSync(target, await io.writeBinary(doc));
console.log(`${source.split("/").pop()} ${(fs.statSync(source).size / 1048576).toFixed(2)} MiB -> ${target} ${(fs.statSync(target).size / 1048576).toFixed(2)} MiB`);
