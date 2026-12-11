"""Stage 1: right-hand asset in Blender — retopo, UV, nails, WebXR-named armature, skin weights.
usage: python blender_hand.py -- <hi.npz> <mid.npz> <out.blend>
Blender world == hand-local frame (X ulnar, Y distal, Z dorsal), metres.
"""
import sys, os, math, time
import numpy as np
import bpy, bmesh
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import handgeo as hg
from build_hand import cast_rays

argv = sys.argv[sys.argv.index("--") + 1:]
HI, MID, OUT = argv[0], argv[1], argv[2]
VOXEL = float(argv[3]) if len(argv) > 3 else 0.0024
CM = 0.01


def mesh_from_np(name, V, F, link=True):
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(V)); me.vertices.foreach_set("co", np.asarray(V, np.float32).ravel())
    F = np.asarray(F, np.int32)
    nper = F.shape[1]
    me.loops.add(F.size); me.loops.foreach_set("vertex_index", F.ravel())
    me.polygons.add(len(F)); me.polygons.foreach_set("loop_start", np.arange(0, F.size, nper, dtype=np.int32))
    me.polygons.foreach_set("loop_total", np.full(len(F), nper, np.int32))
    me.update(); me.validate()
    ob = bpy.data.objects.new(name, me)
    if link:
        bpy.context.scene.collection.objects.link(ob)
    return ob


def activate(ob):
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)


def outward_normals(ob):
    activate(ob)
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode="OBJECT")


t0 = time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)
sk = hg.Skeleton()

# ---------------------------------------------------------------- high poly (bake source)
d = np.load(HI)
hp = mesh_from_np("hand_R_highpoly", d["verts"] * CM, d["faces"])
hp.data.shade_smooth(); outward_normals(hp)

# ---------------------------------------------------------------- low poly: voxel remesh + shrinkwrap
d2 = np.load(MID)
lp = mesh_from_np("hand_R", d2["verts"] * CM, d2["faces"])
activate(lp)
lp.data.remesh_voxel_size = VOXEL
lp.data.remesh_voxel_adaptivity = 0.0
bpy.ops.object.voxel_remesh()
lp.data.shade_smooth(); outward_normals(lp)
print("lowpoly faces", len(lp.data.polygons), "verts", len(lp.data.vertices), f"{time.time()-t0:.1f}s")

# ---------------------------------------------------------------- nails (separate shell meshes)
recs = hg.build_prims(sk, details=True).array()


def nail_mesh(dip, Rd, L3, half_w, tag, nu=12, nv=16, thick=0.045, lift=0.03, start=0.30, end_back=0.10, wfrac=0.80):
    X, Y, Z = Rd[:, 0], Rd[:, 1], Rd[:, 2]
    us = np.linspace(-1, 1, nu)
    vs = np.linspace(0, 1, nv)
    y0 = start * L3; y1 = L3 - end_back
    org, dirs, grid_uv = [], [], []
    for v in vs:
        for u in us:
            vv = 0.10 * u * u + v * (1 - 0.10 * u * u - 0.05 * u * u)
            y = y0 + vv * (y1 - y0)
            wn = half_w * wfrac * (0.90 + 0.10 * math.sin(math.pi * min(v * 1.2, 1.0)))
            p = dip + Y * y + X * (u * wn) + Z * 2.0
            org.append(p); dirs.append(-Z); grid_uv.append(((u + 1) / 2, v))
    org = np.array(org); dirs = np.array(dirs)
    t = cast_rays(recs, org, dirs, 4.0)
    hit = org + dirs * t[:, None]
    hit = hit.reshape(nv, nu, 3)
    # keep the free edge from following the fingertip curvature down: extrapolate last rows
    for j in range(nv):
        if vs[j] > 0.80:
            jr = np.searchsorted(vs, 0.80) - 1
            a, b = hit[jr - 1], hit[jr]
            step = (b - a) / (vs[jr] - vs[jr - 1])
            hit[j] = np.maximum(hit[j], 0) * 0 + b + step * (vs[j] - vs[jr])
    # surface normals ~ Z, slight transverse curvature preserved from the skin
    top = hit + Z * lift
    # tuck the cuticle end under the skin fold
    for j in range(nv):
        if vs[j] < 0.12:
            top[j] -= Z * (lift + 0.02) * (1 - vs[j] / 0.12)
    bot = top - Z * thick
    V = np.concatenate([top.reshape(-1, 3), bot.reshape(-1, 3)])
    n = nu * nv
    F = []
    idx = lambda i, j: j * nu + i
    for j in range(nv - 1):
        for i in range(nu - 1):
            a, b, c, e = idx(i, j), idx(i + 1, j), idx(i + 1, j + 1), idx(i, j + 1)
            F.append((a, b, c, e))                    # top
            F.append((n + a, n + e, n + c, n + b))    # bottom (reversed)
    ring = [idx(i, 0) for i in range(nu)] + [idx(nu - 1, j) for j in range(1, nv)] + \
           [idx(i, nv - 1) for i in range(nu - 2, -1, -1)] + [idx(0, j) for j in range(nv - 2, 0, -1)]
    for k in range(len(ring)):
        a, b = ring[k], ring[(k + 1) % len(ring)]
        F.append((b, a, n + a, n + b))
    uv = np.array(grid_uv * 2)
    return V * CM, F, uv


nail_objs = []
for f in hg.FINGERS + ["thumb"]:
    if f == "thumb":
        dip, Rd = sk.joints["thumb-phalanx-distal"]; L3 = hg.P["thumb_len"][2]; hw = 0.90; bone = "thumb-phalanx-distal"
    else:
        n = hg.XR_FINGER[f]
        dip, Rd = sk.joints[n + "-phalanx-distal"]; L3 = hg.P["len"][f][2]
        hw = hg.P["w"]["tip"] * hg.P["scale"][f] * 1.08; bone = n + "-phalanx-distal"
    V, F, uv = nail_mesh(dip, Rd, L3, hw, f)
    ob = mesh_from_np("nail_" + f, V, F)
    me = ob.data
    uvl = me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index
            uvl.data[li].uv = uv[vi]
    ob["bone"] = bone
    me.shade_smooth()
    nail_objs.append(ob)

# ---------------------------------------------------------------- UVs on the skin mesh
activate(lp)
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
bpy.ops.uv.pack_islands(margin=0.004, rotate=True)
bpy.ops.object.mode_set(mode="OBJECT")
lp.data.uv_layers[0].name = "UVMap"

# ---------------------------------------------------------------- armature (WebXR joint names)
arm_data = bpy.data.armatures.new("Armature_R")
arm = bpy.data.objects.new("Armature_R", arm_data)
bpy.context.scene.collection.objects.link(arm)
activate(arm)
bpy.ops.object.mode_set(mode="EDIT")
eb = arm_data.edit_bones
J = sk.joints
for name in hg.JOINT_ORDER:
    pos, R = J[name]
    kids = hg.CHILD.get(name, [])
    if name == "wrist":
        length = 4.0
    elif name.endswith("-tip"):
        length = 0.6
    else:
        length = float(np.linalg.norm(J[kids[0]][0] - pos)) if kids else 1.0
    b = eb.new(name)
    b.head = Vector((pos * CM).tolist())
    b.tail = Vector(((pos + R[:, 1] * length) * CM).tolist())
    b.align_roll(Vector(R[:, 2].tolist()))
for name in hg.JOINT_ORDER:
    par = hg.PARENT[name]
    if par:
        eb[name].parent = eb[par]
        eb[name].use_connect = False
bpy.ops.object.mode_set(mode="OBJECT")
for name in hg.JOINT_ORDER:
    if name.endswith("-tip"):
        arm_data.bones[name].use_deform = False
# verify frames
err = 0
for name in hg.JOINT_ORDER:
    M = np.array(arm_data.bones[name].matrix_local)[:3, :3]
    R = J[name][1]
    err = max(err, np.abs(M - R).max())
print("bone frame max error", round(err, 5))

# ---------------------------------------------------------------- weights
# heat weighting is solved on a 10x duplicate (the solver fails on this metre-scale mesh), weights copied back by index
lp10 = lp.copy(); lp10.data = lp.data.copy(); bpy.context.scene.collection.objects.link(lp10)
arm10 = arm.copy(); arm10.data = arm.data.copy(); bpy.context.scene.collection.objects.link(arm10)
for o in (lp10, arm10):
    o.scale = (10, 10, 10)
activate(lp10); arm10.select_set(True); bpy.context.view_layer.objects.active = arm10
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
activate(lp10); arm10.select_set(True); bpy.context.view_layer.objects.active = arm10
bpy.ops.object.parent_set(type="ARMATURE_AUTO")
for g in lp10.vertex_groups:
    lp.vertex_groups.new(name=g.name)
for v in lp10.data.vertices:
    for g in v.groups:
        lp.vertex_groups[lp10.vertex_groups[g.group].name].add([v.index], g.weight, "REPLACE")
bpy.data.objects.remove(lp10, do_unlink=True); bpy.data.objects.remove(arm10, do_unlink=True)
lp.parent = arm
amod = lp.modifiers.new("Armature", "ARMATURE"); amod.object = arm
groups = {g.name for g in lp.vertex_groups}
print("vertex groups", len(groups))
unweighted = sum(1 for v in lp.data.vertices if sum(g.weight for g in v.groups) < 1e-4)
print("unweighted skin verts", unweighted)
activate(lp)
sw = lp.modifiers.new("sw", "SHRINKWRAP"); sw.target = hp; sw.wrap_method = "NEAREST_SURFACEPOINT"
bpy.ops.object.modifier_move_to_index(modifier="sw", index=0)
bpy.ops.object.modifier_apply(modifier="sw")
outward_normals(lp)
# nails: rigid to their distal bone
for ob in nail_objs:
    vg = ob.vertex_groups.new(name=ob["bone"])
    vg.add(list(range(len(ob.data.vertices))), 1.0, "REPLACE")
    ob.parent = arm
    mod = ob.modifiers.new("Armature", "ARMATURE"); mod.object = arm

# limit weights to 4 influences and normalise (glTF / three.js)
activate(lp)
bpy.ops.object.vertex_group_limit_total(group_select_mode="ALL", limit=4)
bpy.ops.object.vertex_group_normalize_all(group_select_mode="ALL", lock_active=False)

# join nails into the skin mesh as a second material slot
skin_mat = bpy.data.materials.new("M_Skin"); nail_mat = bpy.data.materials.new("M_Nail")
lp.data.materials.append(skin_mat)
for ob in nail_objs:
    ob.data.materials.append(nail_mat)
activate(lp)
for ob in nail_objs:
    ob.select_set(True)
bpy.context.view_layer.objects.active = lp
bpy.ops.object.join()
print("joined mesh polys", len(lp.data.polygons), "verts", len(lp.data.vertices))
hp.hide_render = True
bpy.ops.wm.save_as_mainfile(filepath=OUT)
print("saved", OUT, f"{time.time()-t0:.1f}s")
