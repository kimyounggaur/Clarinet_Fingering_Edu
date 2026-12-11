"""Reference sheet renders of the standalone hands (bind pose, textured).
usage: python render_sheet.py -- <hands_stage3.blend> <outdir>
"""
import sys, os, math
import bpy
from mathutils import Vector
argv = sys.argv[sys.argv.index("--") + 1:]
SRC, OUT = argv
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=SRC)
sc = bpy.context.scene
for im in bpy.data.images:
    if "/out/textures/" in im.filepath:
        im.filepath = im.filepath.replace("/out/textures/", "/out/png/textures/"); im.reload()
    print("image", im.name, im.filepath, im.has_data or im.size[0] > 0)
for o in list(bpy.data.objects):
    if o.type in ("LIGHT", "CAMERA"):
        bpy.data.objects.remove(o, do_unlink=True)
hr, hl = bpy.data.objects["Hand_R"], bpy.data.objects["Hand_L"]
hl.location.x = 0.0
w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.9, 0.91, 0.93, 1); w.node_tree.nodes["Background"].inputs[1].default_value = 0.35
def area(name, loc, size, energy):
    L = bpy.data.lights.new(name, "AREA"); L.size = size; L.energy = energy
    o = bpy.data.objects.new(name, L); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector((0, 0.08, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
area("k", (-0.5, 0.2, 0.7), 0.8, 38); area("f", (0.6, 0.0, -0.4), 1.0, 16); area("r", (0.2, 0.6, -0.5), 0.6, 18)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
cam.data.lens = 85
sc.render.engine = "CYCLES"; sc.cycles.samples = 40; sc.cycles.use_denoising = True
sc.render.resolution_x = 700; sc.render.resolution_y = 860; sc.render.film_transparent = True
sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"
ctr = Vector((0, 0.075, 0.0))
views = {"R_dorsal": (hr, Vector((0, 0.05, 1))), "R_palmar": (hr, Vector((0, 0.05, -1))), "R_radial": (hr, Vector((-1, 0.0, 0.15))),
         "R_34": (hr, Vector((-0.6, -0.25, 0.75))), "L_dorsal": (hl, Vector((0, 0.05, 1))), "L_palmar": (hl, Vector((0, 0.05, -1)))}
for name, (ob, dv) in views.items():
    hr.hide_render = ob is not hr; hl.hide_render = ob is not hl
    dv.normalize(); cam.location = ctr + dv * 0.62
    up = "Y"
    cam.rotation_euler = (ctr - cam.location).to_track_quat("-Z", up).to_euler()
    sc.render.filepath = os.path.join(OUT, f"{name}.png"); bpy.ops.render.render(write_still=True)
    print("rendered", name, flush=True)
