"""Stage 2: bake skin textures (PNG) for the right hand and build glTF-ready materials.
usage: python blender_bake.py -- <stage1.blend> <texdir> <out.blend> [res] [ao_samples]
"""
import sys, os, math, time
import numpy as np
import bpy
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import handgeo as hg

argv = sys.argv[sys.argv.index("--") + 1:]
SRC, TEX, OUT = argv[0], argv[1], argv[2]
RES = int(argv[3]) if len(argv) > 3 else 2048
AOS = int(argv[4]) if len(argv) > 4 else 48
os.makedirs(TEX, exist_ok=True)
t0 = time.time()
bpy.ops.wm.open_mainfile(filepath=SRC)
sc = bpy.context.scene
sc.render.engine = "CYCLES"; sc.cycles.device = "CPU"
arm = bpy.data.objects["Armature_R"]; arm.data.pose_position = "REST"
lp = bpy.data.objects["hand_R"]; hp = bpy.data.objects["hand_R_highpoly"]
hp.hide_render = False
bpy.context.view_layer.update()


def activate(ob):
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)


# ------------------------------------------------------------------ vertex masks (bind pose)
sk = hg.Skeleton()
me = lp.data
nV = len(me.vertices)
P = np.empty(nV * 3, np.float32); me.vertices.foreach_get("co", P); P = P.reshape(-1, 3) * 100.0  # cm
N = np.empty(nV * 3, np.float32); me.vertices.foreach_get("normal", N); N = N.reshape(-1, 3)
gname = {g.index: g.name for g in lp.vertex_groups}
dom = np.full(nV, "wrist", dtype=object); best = np.zeros(nV)
for v in me.vertices:
    for g in v.groups:
        if g.weight > best[v.index]:
            best[v.index] = g.weight; dom[v.index] = gname[g.group]
Zb = np.array([sk.joints[n][1][:, 2] for n in dom])
for i, n in enumerate(dom):
    if n == "wrist" or n.endswith("metacarpal") and not n.startswith("thumb"):
        Zb[i] = np.array([0, 0, 1.0])
dors = np.clip((np.einsum("ij,ij->i", N, Zb) + 0.15) * 1.6, 0, 1)


def gauss(c, s):
    return np.exp(-np.sum((P - c) ** 2, 1) / (2 * s * s))


knuck = np.zeros(nV); tip = np.zeros(nV); fold = np.zeros(nV)
for f in hg.FINGERS:
    n = hg.XR_FINGER[f]; s = hg.P["scale"][f]
    m, Rp = sk.joints[n + "-phalanx-proximal"]; pip, Rm = sk.joints[n + "-phalanx-intermediate"]
    dip, Rd = sk.joints[n + "-phalanx-distal"]; L3 = hg.P["len"][f][2]
    _, Rmc = sk.joints[n + "-metacarpal"]
    knuck += 0.9 * gauss(m + Rmc[:, 2] * 0.75, 0.55 * s)
    knuck += 1.0 * gauss(pip + hg.nrm(Rp[:, 2] + Rm[:, 2]) * 0.75 * s, 0.42 * s)
    knuck += 0.8 * gauss(dip + hg.nrm(Rm[:, 2] + Rd[:, 2]) * 0.62 * s, 0.32 * s)
    tip += gauss(dip + Rd[:, 1] * 0.78 * L3 - Rd[:, 2] * 0.15, 0.55 * s)
    fold += gauss(dip + Rd[:, 1] * 0.30 * L3 + Rd[:, 2] * 0.60 * s, 0.22 * s)
tmp, Rtp = sk.joints["thumb-phalanx-proximal"]; tip_, Rtd = sk.joints["thumb-phalanx-distal"]
knuck += 0.8 * gauss(tmp + Rtp[:, 2] * 0.85, 0.5) + 0.7 * gauss(tip_ + Rtd[:, 2] * 0.7, 0.38)
tip += gauss(tip_ + Rtd[:, 1] * 0.8 * hg.P["thumb_len"][2] - Rtd[:, 2] * 0.2, 0.65)
fold += gauss(tip_ + Rtd[:, 1] * 0.30 * hg.P["thumb_len"][2] + Rtd[:, 2] * 0.70, 0.26)
knuck = np.clip(knuck, 0, 1) * (0.35 + 0.65 * dors)
tip = np.clip(tip, 0, 1); fold = np.clip(fold, 0, 1) * dors
palm = (1 - dors) * np.clip((P[:, 1] + 0.5) / 2.0, 0, 1)                      # palmar side, distal to wrist
fore = np.clip((-P[:, 1] - 0.5) / 3.0, 0, 1)                                   # forearm fade
attr = me.color_attributes.new("Masks", "FLOAT_COLOR", "POINT")
attr.data.foreach_set("color", np.column_stack([dors, knuck, tip, np.ones(nV)]).astype(np.float32).ravel())
attr2 = me.color_attributes.new("Masks2", "FLOAT_COLOR", "POINT")
attr2.data.foreach_set("color", np.column_stack([palm, fold, fore, np.ones(nV)]).astype(np.float32).ravel())
print("masks done", f"{time.time()-t0:.1f}s")


# ------------------------------------------------------------------ helpers for node trees
def new_img(name, res, noncolor=True, alpha=False):
    im = bpy.data.images.new(name, res, res, alpha=alpha, float_buffer=False)
    im.colorspace_settings.name = "Non-Color" if noncolor else "sRGB"
    return im


def set_target(mat, img):
    nt = mat.node_tree
    node = nt.nodes.get("BAKE_TARGET") or nt.nodes.new("ShaderNodeTexImage")
    node.name = "BAKE_TARGET"; node.image = img
    nt.nodes.active = node; node.select = True


skin = bpy.data.materials["M_Skin"]; nail = bpy.data.materials["M_Nail"]
for m in (skin, nail):
    m.use_nodes = True
dummy = new_img("dummy", 64)

# high-poly material with pore bump (normal bake picks up the shading normal)
hpm = bpy.data.materials.new("M_HP"); hpm.use_nodes = True
nt = hpm.node_tree; bs = nt.nodes["Principled BSDF"]
tc = nt.nodes.new("ShaderNodeTexCoord")
nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 3800.0; nz.inputs["Detail"].default_value = 2.0
vor = nt.nodes.new("ShaderNodeTexVoronoi"); vor.inputs["Scale"].default_value = 2600.0; vor.feature = "F1"
mix = nt.nodes.new("ShaderNodeMath"); mix.operation = "MULTIPLY_ADD"; mix.inputs[1].default_value = 0.5
nt.links.new(tc.outputs["Object"], nz.inputs["Vector"]); nt.links.new(tc.outputs["Object"], vor.inputs["Vector"])
nt.links.new(nz.outputs["Fac"], mix.inputs[0]); nt.links.new(vor.outputs["Distance"], mix.inputs[2])
bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.22; bump.inputs["Distance"].default_value = 0.00012
nt.links.new(mix.outputs[0], bump.inputs["Height"]); nt.links.new(bump.outputs["Normal"], bs.inputs["Normal"])
hp.data.materials.clear(); hp.data.materials.append(hpm)

bk = sc.render.bake
bk.margin = 12; bk.margin_type = "EXTEND"


def bake(kind, img_skin, samples, to_active=False, **kw):
    sc.cycles.samples = samples
    set_target(skin, img_skin); set_target(nail, dummy)
    if to_active:
        bpy.ops.object.select_all(action="DESELECT"); hp.select_set(True); lp.select_set(True)
        bpy.context.view_layer.objects.active = lp
    else:
        activate(lp)
    t = time.time()
    bpy.ops.object.bake(type=kind, use_selected_to_active=to_active, **kw)
    print("baked", kind, img_skin.name, f"{time.time()-t:.1f}s")


# ---- normal (tangent space, OpenGL) from the high poly
img_n = new_img("T_Hand_Normal", RES)
bake("NORMAL", img_n, 4, to_active=True, cage_extrusion=0.0004, max_ray_distance=0.0009, normal_space="TANGENT")
# ---- ambient occlusion from the high poly (creases)
img_ao = new_img("T_Hand_AO", RES)
sc.world = sc.world or bpy.data.worlds.new("w")
sc.world.light_settings.distance = 0.006
bake("AO", img_ao, AOS, to_active=True, cage_extrusion=0.0004, max_ray_distance=0.0009)


# ---- albedo & roughness: emission bakes of procedural shaders on the low poly
def emission_tree(kind):
    nt = skin.node_tree
    for n in list(nt.nodes):
        if n.name not in ("BAKE_TARGET",):
            nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial"); em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(em.outputs[0], out.inputs["Surface"])
    ca = nt.nodes.new("ShaderNodeVertexColor"); ca.layer_name = "Masks"
    ca2 = nt.nodes.new("ShaderNodeVertexColor"); ca2.layer_name = "Masks2"
    sp = nt.nodes.new("ShaderNodeSeparateColor"); sp2 = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(ca.outputs["Color"], sp.inputs[0]); nt.links.new(ca2.outputs["Color"], sp2.inputs[0])
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n1 = nt.nodes.new("ShaderNodeTexNoise"); n1.inputs["Scale"].default_value = 90.0; n1.inputs["Detail"].default_value = 6.0
    n2 = nt.nodes.new("ShaderNodeTexNoise"); n2.inputs["Scale"].default_value = 420.0; n2.inputs["Detail"].default_value = 4.0
    n3 = nt.nodes.new("ShaderNodeTexNoise"); n3.inputs["Scale"].default_value = 18.0; n3.inputs["Detail"].default_value = 3.0
    for n in (n1, n2, n3):
        nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    return nt, em, sp, sp2, n1, n2, n3


def lin(c):
    c = np.asarray(c, float) / 255.0
    return tuple(np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)) + (1.0,)


def mixc(nt, fac, a, b, blend="MIX"):
    m = nt.nodes.new("ShaderNodeMix"); m.data_type = "RGBA"; m.blend_type = blend
    if isinstance(fac, float):
        m.inputs[0].default_value = fac
    else:
        nt.links.new(fac, m.inputs[0])
    for idx, v in ((6, a), (7, b)):
        if isinstance(v, tuple):
            m.inputs[idx].default_value = v
        else:
            nt.links.new(v, m.inputs[idx])
    return m.outputs[2]


def mathn(nt, op, a, b=None, c=None, clamp=False):
    m = nt.nodes.new("ShaderNodeMath"); m.operation = op; m.use_clamp = clamp
    for i, v in enumerate((a, b, c)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            m.inputs[i].default_value = v
        else:
            nt.links.new(v, m.inputs[i])
    return m.outputs[0]


# albedo
nt, em, sp, sp2, n1, n2, n3 = emission_tree("albedo")
DORSAL = lin((222, 168, 136)); PALM = lin((230, 182, 152)); RED = lin((205, 118, 102)); TIP = lin((214, 132, 118))
FORE = lin((218, 166, 134)); VEIN = lin((170, 150, 160))
c = mixc(nt, sp2.outputs[0], DORSAL, PALM)                                    # palm
c = mixc(nt, sp2.outputs[2], c, FORE)                                         # forearm
c = mixc(nt, mathn(nt, "MULTIPLY", sp.outputs[1], 0.55), c, RED)              # knuckles
c = mixc(nt, mathn(nt, "MULTIPLY", sp.outputs[2], 0.50), c, TIP)              # fingertips
c = mixc(nt, mathn(nt, "MULTIPLY", sp2.outputs[1], 0.45), c, RED)             # nail folds
# dorsal veins: low-frequency noise ridges on the back of the hand/forearm
ridge = mathn(nt, "ABSOLUTE", mathn(nt, "SUBTRACT", n3.outputs["Fac"], 0.5))
vein = mathn(nt, "MULTIPLY", mathn(nt, "SUBTRACT", 0.035, ridge, clamp=True), 9.0)
vein = mathn(nt, "MULTIPLY", vein, mathn(nt, "MULTIPLY", sp.outputs[0], mathn(nt, "SUBTRACT", 1.0, sp.outputs[2], clamp=True)))
c = mixc(nt, mathn(nt, "MULTIPLY", vein, 0.35, clamp=True), c, VEIN)
# mottling
mot = mathn(nt, "MULTIPLY_ADD", n1.outputs["Fac"], 0.16, 0.92)
mot2 = mathn(nt, "MULTIPLY_ADD", n2.outputs["Fac"], 0.08, 0.96)
c = mixc(nt, 1.0, c, mathn(nt, "MULTIPLY", mot, mot2), blend="MULTIPLY")
nt.links.new(c, em.inputs["Color"])
img_c = new_img("T_Hand_BaseColor_raw", RES, noncolor=True)   # store linear, convert later
bake("EMIT", img_c, 2)

# roughness
nt, em, sp, sp2, n1, n2, n3 = emission_tree("rough")
r = mathn(nt, "MULTIPLY_ADD", sp2.outputs[0], -0.06, 0.56)                    # palm slightly smoother
r = mathn(nt, "MULTIPLY_ADD", sp.outputs[2], -0.10, r)                        # fingertips oilier
r = mathn(nt, "MULTIPLY_ADD", sp.outputs[1], 0.05, r)                         # knuckles drier
r = mathn(nt, "MULTIPLY_ADD", n2.outputs["Fac"], 0.10, mathn(nt, "SUBTRACT", r, 0.05))
r = mathn(nt, "ADD", r, 0.0, clamp=True)
cc = nt.nodes.new("ShaderNodeCombineColor"); nt.links.new(r, cc.inputs[0]); nt.links.new(r, cc.inputs[1]); nt.links.new(r, cc.inputs[2])
nt.links.new(cc.outputs[0], em.inputs["Color"])
img_r = new_img("T_Hand_Rough_raw", RES)
bake("EMIT", img_r, 2)
print("bakes done", f"{time.time()-t0:.1f}s")


# ------------------------------------------------------------------ post process -> PNG
def px(img):
    a = np.empty(img.size[0] * img.size[1] * 4, np.float32); img.pixels.foreach_get(a)
    return a.reshape(img.size[1], img.size[0], 4)


def to_srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(x, 1 / 2.4) - 0.055)


from PIL import Image, ImageFilter
ao = px(img_ao)[..., 0]
ao_img = Image.fromarray((np.clip(ao, 0, 1) * 255).astype(np.uint8)[::-1]).filter(ImageFilter.GaussianBlur(1.2))
ao = np.asarray(ao_img, np.float32)[::-1] / 255.0
ao = np.clip(ao, 0, 1)
ao_soft = np.clip(0.35 + 0.65 * ao, 0, 1)
col = px(img_c)[..., :3]
crease = np.clip(1 - ao, 0, 1)
tint = np.array([0.62, 0.30, 0.25])  # creases redder/darker
col = col * (1 - 0.55 * crease[..., None]) + tint * col * 0.55 * crease[..., None]
col = col * (0.82 + 0.18 * ao[..., None])
Image.fromarray((to_srgb(col)[::-1] * 255 + 0.5).astype(np.uint8)).save(os.path.join(TEX, "T_Hand_BaseColor.png"))
rough = px(img_r)[..., 0]
rough = np.clip(rough + 0.12 * crease, 0.25, 0.85)
orm = np.stack([ao_soft, rough, np.zeros_like(rough)], -1)
Image.fromarray((orm[::-1] * 255 + 0.5).astype(np.uint8)).save(os.path.join(TEX, "T_Hand_ORM.png"))
nrm = px(img_n)[..., :3]
Image.fromarray((np.clip(nrm, 0, 1)[::-1] * 255 + 0.5).astype(np.uint8)).save(os.path.join(TEX, "T_Hand_Normal.png"))

# ------------------------------------------------------------------ nail textures (procedural, 512)
R = 512
u = np.linspace(0, 1, R)[None, :].repeat(R, 0); v = np.linspace(0, 1, R)[:, None].repeat(R, 1)
uu = (u - 0.5) * 2
bed = np.array([232, 168, 160]) / 255.0; pinkdeep = np.array([214, 140, 136]) / 255.0
lun = np.array([238, 214, 206]) / 255.0; free = np.array([240, 232, 222]) / 255.0
c = bed[None, None] * (1 - 0.25 * (uu ** 2))[..., None] + pinkdeep[None, None] * 0.25 * (uu ** 2)[..., None]
lunula = np.clip((0.22 - v - 0.10 * (1 - uu ** 2) * 0 + 0.08 * uu ** 2) / 0.06, 0, 1) * np.clip(1 - uu ** 2 * 1.4, 0, 1)
c = c * (1 - lunula[..., None]) + lun * lunula[..., None]
edge = np.clip((v - (0.905 + 0.04 * uu ** 2)) / 0.035, 0, 1) * 0.75
c = c * (1 - edge[..., None]) + free * edge[..., None]
rng = np.random.default_rng(3)
ridges = 1 + 0.008 * np.sin(uu * 55 + rng.normal(0, 0.3, (1, R)))
c = np.clip(c * ridges[..., None], 0, 1)
Image.fromarray((c[::-1] * 255).astype(np.uint8)).save(os.path.join(TEX, "T_Nail_BaseColor.png"))
nr = np.full((R, R, 3), 0.5); nr[..., 2] = 1.0
nr[..., 0] = 0.5 + 0.06 * np.cos(uu * 55)
Image.fromarray((nr[::-1] * 255).astype(np.uint8)).save(os.path.join(TEX, "T_Nail_Normal.png"))
print("png written", f"{time.time()-t0:.1f}s")


# ------------------------------------------------------------------ final glTF-ready materials
def build_pbr(mat, base, normal=None, orm=None, rough=0.5, spec=0.5, sss=0.0):
    nt = mat.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial"); bs = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bs.outputs[0], out.inputs["Surface"])
    ib = nt.nodes.new("ShaderNodeTexImage"); ib.image = bpy.data.images.load(base); ib.image.colorspace_settings.name = "sRGB"
    nt.links.new(ib.outputs["Color"], bs.inputs["Base Color"])
    if normal:
        inn = nt.nodes.new("ShaderNodeTexImage"); inn.image = bpy.data.images.load(normal); inn.image.colorspace_settings.name = "Non-Color"
        nm = nt.nodes.new("ShaderNodeNormalMap"); nt.links.new(inn.outputs["Color"], nm.inputs["Color"]); nt.links.new(nm.outputs[0], bs.inputs["Normal"])
    if orm:
        io = nt.nodes.new("ShaderNodeTexImage"); io.image = bpy.data.images.load(orm); io.image.colorspace_settings.name = "Non-Color"
        spn = nt.nodes.new("ShaderNodeSeparateColor"); nt.links.new(io.outputs["Color"], spn.inputs[0])
        nt.links.new(spn.outputs["Green"], bs.inputs["Roughness"]); nt.links.new(spn.outputs["Blue"], bs.inputs["Metallic"])
        # glTF occlusion via the exporter's custom group
        grp = bpy.data.node_groups.get("glTF Material Output")
        if grp is None:
            grp = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
            grp.interface.new_socket("Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
        gn = nt.nodes.new("ShaderNodeGroup"); gn.node_tree = grp
        nt.links.new(spn.outputs["Red"], gn.inputs["Occlusion"])
    else:
        bs.inputs["Roughness"].default_value = rough
    bs.inputs["Specular IOR Level"].default_value = spec
    bs.inputs["IOR"].default_value = 1.4
    if sss:
        bs.inputs["Subsurface Weight"].default_value = sss
        bs.inputs["Subsurface Radius"].default_value = (1.0, 0.36, 0.2)
        bs.inputs["Subsurface Scale"].default_value = 0.0045
    return bs


build_pbr(skin, os.path.join(TEX, "T_Hand_BaseColor.png"), os.path.join(TEX, "T_Hand_Normal.png"), os.path.join(TEX, "T_Hand_ORM.png"), spec=0.45, sss=0.3)
nb = build_pbr(nail, os.path.join(TEX, "T_Nail_BaseColor.png"), os.path.join(TEX, "T_Nail_Normal.png"), rough=0.28, spec=0.6, sss=0.1)
# remove bake helpers
for name in ("dummy", "T_Hand_Normal", "T_Hand_AO", "T_Hand_BaseColor_raw", "T_Hand_Rough_raw"):
    im = bpy.data.images.get(name)
    if im:
        bpy.data.images.remove(im)
hp.hide_render = True
arm.data.pose_position = "POSE"
bpy.ops.wm.save_as_mainfile(filepath=OUT)
print("saved", OUT, f"{time.time()-t0:.1f}s")
