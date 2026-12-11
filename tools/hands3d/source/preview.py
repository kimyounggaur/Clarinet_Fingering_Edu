"""Quick Cycles preview of a hand npz (cm units, hand-local frame).
usage: python preview.py <in.npz> <out.png> [res] [samples]
"""
import sys, math, os
import numpy as np
import bpy
from mathutils import Vector, Matrix

args = sys.argv[1:]
src, out = args[0], args[1]
res = int(args[2]) if len(args) > 2 else 420
spp = int(args[3]) if len(args) > 3 else 12

bpy.ops.wm.read_factory_settings(use_empty=True)
d = np.load(src)
V = d["verts"].astype(np.float64) * 0.01
F = d["faces"]
# hand frame -> world (fingers up, dorsal toward -Y)
M = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)
V = V @ M.T
me = bpy.data.meshes.new("hand")
me.vertices.add(len(V)); me.vertices.foreach_set("co", V.astype(np.float32).ravel())
me.loops.add(F.size); me.loops.foreach_set("vertex_index", F.astype(np.int32).ravel())
me.polygons.add(len(F)); me.polygons.foreach_set("loop_start", np.arange(0, F.size, 3, dtype=np.int32))
me.polygons.foreach_set("loop_total", np.full(len(F), 3, np.int32))
me.update(); me.validate()
me.shade_smooth()
ob = bpy.data.objects.new("hand", me); bpy.context.scene.collection.objects.link(ob)
# make normals outward
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode="OBJECT")

mat = bpy.data.materials.new("skin"); mat.use_nodes = True
bsdf = mat.node_tree.nodes["Principled BSDF"]
bsdf.inputs["Base Color"].default_value = (0.80, 0.55, 0.42, 1)
bsdf.inputs["Roughness"].default_value = 0.48
bsdf.inputs["Subsurface Weight"].default_value = 0.25
bsdf.inputs["Subsurface Radius"].default_value = (1.0, 0.35, 0.2)
bsdf.inputs["Subsurface Scale"].default_value = 0.004
me.materials.append(mat)

sc = bpy.context.scene
sc.render.engine = "CYCLES"; sc.cycles.samples = spp; sc.cycles.use_denoising = True
sc.render.resolution_x = res; sc.render.resolution_y = int(res * 1.25)
sc.render.film_transparent = False
world = bpy.data.worlds.new("w"); sc.world = world; world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.92, 0.93, 0.95, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.55
for i, (rot, en) in enumerate([((math.radians(50), 0, math.radians(30)), 3.2), ((math.radians(-40), math.radians(20), math.radians(-60)), 1.6)]):
    L = bpy.data.objects.new(f"sun{i}", bpy.data.lights.new(f"sun{i}", "SUN")); L.data.energy = en; L.rotation_euler = rot; L.data.angle = math.radians(8)
    sc.collection.objects.link(L)

sel = V[(d["verts"][:,1] > -3.0)]
bb = np.array([sel.min(0), sel.max(0)]); ctr = Vector(bb.mean(0).tolist()); size = (bb[1] - bb[0]).max()
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
cam.data.lens = 85

views = {"dorsal": Vector((0, -1, 0.05)), "palmar": Vector((0, 1, 0.05)), "radial": Vector((-1, -0.25, 0.1)), "ulnar": Vector((1, 0.2, 0.1))}
from PIL import Image
tiles = []
for name, dv in views.items():
    dv.normalize()
    dist = size * 2.55
    cam.location = ctr + dv * dist
    cam.rotation_euler = (ctr - cam.location).to_track_quat("-Z", "Y").to_euler()
    fn = f"/tmp/prev_{name}.png"; sc.render.filepath = fn
    bpy.ops.render.render(write_still=True)
    tiles.append(Image.open(fn).convert("RGB"))
W, H = tiles[0].size
canvas = Image.new("RGB", (W * len(tiles), H), "white")
for i, t in enumerate(tiles):
    canvas.paste(t, (i * W, 0))
canvas.save(out)
print("saved", out)
