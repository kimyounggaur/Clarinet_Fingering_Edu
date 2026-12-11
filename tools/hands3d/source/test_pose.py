"""Render a posed hand from a stage .blend to check skinning.
usage: python test_pose.py -- <in.blend> <out.png> <posename>
"""
import sys, os, math
import numpy as np
import bpy
from mathutils import Vector, Quaternion
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import handgeo as hg
from pose_utils import basis_rotations

argv = sys.argv[sys.argv.index("--") + 1:]
src, out, pname = argv[0], argv[1], argv[2]
bpy.ops.wm.open_mainfile(filepath=src)
sc = bpy.context.scene

POSES = {
    "curl": {"index": dict(mcp=35, pip=75, dip=40), "middle": dict(mcp=40, pip=80, dip=45),
             "ring": dict(mcp=45, pip=85, dip=45), "pinky": dict(mcp=50, pip=80, dip=40),
             "thumb": dict(cmc_abd=20, cmc_flex=25, mcp=30, ip=40)},
    "fist": {"index": dict(mcp=80, pip=95, dip=60), "middle": dict(mcp=85, pip=100, dip=60),
             "ring": dict(mcp=85, pip=100, dip=60), "pinky": dict(mcp=85, pip=95, dip=55),
             "thumb": dict(cmc_abd=35, cmc_flex=35, mcp=40, ip=50)},
    "spread": {"index": dict(abd=15, mcp=0, pip=5, dip=5), "middle": dict(abd=0, mcp=0, pip=5, dip=5),
               "ring": dict(abd=-12, mcp=0, pip=5, dip=5), "pinky": dict(abd=-25, mcp=0, pip=5, dip=5),
               "thumb": dict(cmc_abd=-20, cmc_flex=-10, mcp=0, ip=0)},
}
rest = hg.Skeleton()
posed = hg.Skeleton(pose=POSES[pname])
B = basis_rotations(rest, posed)
arm = bpy.data.objects["Armature_R"]
for name, (q, loc) in B.items():
    pb = arm.pose.bones[name]
    pb.rotation_mode = "QUATERNION"
    pb.rotation_quaternion = Quaternion(q.tolist())
    pb.location = Vector((loc * 0.01).tolist())
bpy.context.view_layer.update()

hand = bpy.data.objects["hand_R"]
for m in (hand.data.materials if "--flat" in sys.argv else []):
    m.use_nodes = True
    bs = m.node_tree.nodes["Principled BSDF"]
    if m.name == "M_Nail":
        bs.inputs["Base Color"].default_value = (0.86, 0.62, 0.58, 1); bs.inputs["Roughness"].default_value = 0.25
    else:
        bs.inputs["Base Color"].default_value = (0.80, 0.55, 0.42, 1); bs.inputs["Roughness"].default_value = 0.5
        bs.inputs["Subsurface Weight"].default_value = 0.25; bs.inputs["Subsurface Radius"].default_value = (1.0, 0.35, 0.2)
        bs.inputs["Subsurface Scale"].default_value = 0.004

sc.render.engine = "CYCLES"; sc.cycles.samples = 16; sc.cycles.use_denoising = True
sc.render.resolution_x = 560; sc.render.resolution_y = 640
world = bpy.data.worlds.new("w"); sc.world = world; world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.92, 0.93, 0.95, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.6
for i, (rot, en) in enumerate([((math.radians(50), 0, math.radians(30)), 3.0), ((math.radians(-40), math.radians(20), math.radians(-60)), 1.5)]):
    L = bpy.data.objects.new(f"sun{i}", bpy.data.lights.new(f"sun{i}", "SUN")); L.data.energy = en; L.rotation_euler = rot
    sc.collection.objects.link(L)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
cam.data.lens = 70
ctr = Vector((0, 0.075, 0))
from PIL import Image
tiles = []
for vname, dv in {"side": Vector((-1, 0.15, 0.25)), "front": Vector((-0.3, 0.6, -0.75)), "back": Vector((0.3, 0.2, 1.0))}.items():
    dv.normalize(); cam.location = ctr + dv * 0.42
    cam.rotation_euler = (ctr - cam.location).to_track_quat("-Z", "Y").to_euler()
    fn = f"/tmp/tp_{vname}.png"; sc.render.filepath = fn; bpy.ops.render.render(write_still=True)
    tiles.append(Image.open(fn).convert("RGB"))
W, H = tiles[0].size
cv = Image.new("RGB", (W * len(tiles), H), "white")
for i, t in enumerate(tiles):
    cv.paste(t, (i * W, 0))
cv.save(out); print("saved", out)
