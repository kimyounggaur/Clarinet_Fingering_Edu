"""Render fingering PNGs from the scene .blend.
usage: python render_notes.py -- <scene.blend> <outdir> <res_x> <samples> <view> <note ids...|ALL>
view: front | front34 | closeL | closeR
"""
import sys, os, math, json, time
T0 = time.time()
import bpy
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import appdata as ad

argv = sys.argv[sys.argv.index("--") + 1:]
SRC, OUT, RX, SPP, VIEW = argv[0], argv[1], int(argv[2]), int(argv[3]), argv[4]
ids = argv[5:]
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=SRC)
sc = bpy.context.scene
arm = bpy.data.objects["Hands_Armature"]

DATA = ad.load()
PAT = {"rest": []}
NAME = {"rest": "rest"}
for n in DATA:
    PAT[n["id"]] = n["primary"]
    if n["alternate"]:
        PAT[n["id"] + "_alt"] = n["alternate"]
if ids == ["ALL"]:
    ids = list(PAT.keys())


def mk(name, color, metallic, rough, emit=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*color, 1); b.inputs["Emission Strength"].default_value = emit
    return m


M_PRESS = mk("M_KeyPressed", (0.78, 0.03, 0.07), 0.35, 0.28, emit=0.6)
M_LINK = mk("M_KeyLinked", (0.95, 0.42, 0.46), 0.3, 0.32, emit=0.25)
M_METAL = bpy.data.materials["M_Key_Metal"]

# subtle wood grain for renders only
wood = bpy.data.materials["M_Clarinet_Wood"]; nt = wood.node_tree; bs = nt.nodes["Principled BSDF"]
tc = nt.nodes.new("ShaderNodeTexCoord"); wv = nt.nodes.new("ShaderNodeTexWave"); wv.wave_type = "BANDS"; wv.bands_direction = "Z"
wv.inputs["Scale"].default_value = 3.0; wv.inputs["Distortion"].default_value = 18.0; wv.inputs["Detail"].default_value = 3.0
mp = nt.nodes.new("ShaderNodeMapRange"); mp.inputs["To Min"].default_value = 0.26; mp.inputs["To Max"].default_value = 0.40
nt.links.new(tc.outputs["Object"], wv.inputs["Vector"]); nt.links.new(wv.outputs["Fac"], mp.inputs["Value"]); nt.links.new(mp.outputs[0], bs.inputs["Roughness"])

# ---------------- lighting & camera
for o in list(bpy.data.objects):
    if o.type in ("LIGHT", "CAMERA"):
        bpy.data.objects.remove(o, do_unlink=True)
world = bpy.data.worlds.get("W") or bpy.data.worlds.new("W"); sc.world = world; world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.86, 0.88, 0.92, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.22


def area(name, loc, target, size, energy, color=(1, 1, 1)):
    L = bpy.data.lights.new(name, "AREA"); L.size = size; L.energy = energy; L.color = color
    o = bpy.data.objects.new(name, L); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()


area("key", (-0.9, -1.2, 0.5), (0, 0, -0.2), 1.2, 190)
area("fill", (1.0, -1.0, -0.1), (0, 0, -0.2), 1.3, 70, (0.95, 0.97, 1.0))
area("rim", (0.3, 1.2, 0.6), (0, 0, -0.2), 0.8, 160)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam); sc.camera = cam
VIEWS = {
    "front": dict(loc=(-0.30, -1.62, -0.12), tgt=(0.0, 0.0, -0.215), lens=58, ry=1.62),
    "front34": dict(loc=(-0.78, -1.30, -0.05), tgt=(0.0, 0.0, -0.20), lens=60, ry=1.62),
    "fingering": dict(loc=(-0.30, -1.52, -0.13), tgt=(0.0, 0.0, -0.196), lens=104, ry=1.45),
    "closeL": dict(loc=(-0.15, -0.62, -0.02), tgt=(0.0, 0.0, -0.125), lens=60, ry=1.1),
    "closeR": dict(loc=(-0.20, -0.62, -0.20), tgt=(0.0, 0.0, -0.29), lens=60, ry=1.1),
}
v = VIEWS[VIEW]
cam.location = v["loc"]; cam.data.lens = v["lens"]
cam.rotation_euler = (Vector(v["tgt"]) - Vector(v["loc"])).to_track_quat("-Z", "Y").to_euler()
sc.render.engine = "CYCLES"; sc.cycles.samples = SPP; sc.cycles.use_denoising = True
sc.cycles.max_bounces = 5; sc.cycles.diffuse_bounces = 2; sc.cycles.glossy_bounces = 2; sc.cycles.transmission_bounces = 2
sc.cycles.use_adaptive_sampling = True; sc.cycles.adaptive_threshold = 0.03; sc.render.use_persistent_data = True
sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False
sc.render.resolution_x = RX; sc.render.resolution_y = int(RX * v["ry"])
sc.render.film_transparent = True
sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGBA"
sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"

keys = {int(o.name[4:]): o for o in bpy.data.objects if o.name.startswith("key_")}
orig = {k: [s.material for s in o.material_slots] for k, o in keys.items()}

for nid in ids:
    pat = set(PAT[nid])
    linked = {5, 12} | ({24} if (15 in pat or 16 in pat) else set())
    for k, o in keys.items():
        for i, s in enumerate(o.material_slots):
            if orig[k][i] is M_METAL and k in pat:
                s.material = M_LINK if k in linked else M_PRESS
            else:
                s.material = orig[k][i]
    arm.animation_data.action = bpy.data.actions[nid]
    sc.frame_set(0)
    sc.render.filepath = os.path.join(OUT, f"{nid}.png")
    bpy.ops.render.render(write_still=True)
    print("rendered", nid, round(time.time() - T0, 1), flush=True)
