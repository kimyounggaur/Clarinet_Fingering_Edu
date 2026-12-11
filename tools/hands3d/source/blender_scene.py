"""Stage 4: clarinet + both hands in the hold pose + 62 pose clips -> scene .blend and GLB.
usage: python blender_scene.py -- <stage3.blend> <note_poses.json> <out.blend> <out.glb>
"""
import sys, os, math, json
import numpy as np
import bpy, bmesh
from mathutils import Vector, Matrix, Quaternion
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import handgeo as hg, clarinet as cl
from pose_utils import basis_rotations, mat_to_quat

argv = sys.argv[sys.argv.index("--") + 1:]
SRC, POSES, OUTBLEND, OUTGLB = argv
bpy.ops.wm.open_mainfile(filepath=SRC)
sc = bpy.context.scene
CM = 0.01
S = np.diag([-1.0, 1, 1])
POSE = json.load(open(POSES))


def activate(obs, active):
    if bpy.context.object and bpy.context.object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = active


def mat(name, color, metallic=0.0, rough=0.5, spec=0.5, coat=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1.0)
    b.inputs["Metallic"].default_value = metallic; b.inputs["Roughness"].default_value = rough
    b.inputs["Specular IOR Level"].default_value = spec
    if coat:
        b.inputs["Coat Weight"].default_value = coat; b.inputs["Coat Roughness"].default_value = 0.08
    return m


M_WOOD = mat("M_Clarinet_Wood", (0.005, 0.0045, 0.0042), rough=0.36, spec=0.35, coat=0.0)
M_METAL = mat("M_Key_Metal", (0.90, 0.90, 0.91), metallic=1.0, rough=0.16)
M_HOLE = mat("M_ToneHole", (0.004, 0.004, 0.004), rough=0.7)
M_REED = mat("M_Reed", (0.74, 0.60, 0.36), rough=0.55)
M_RUBBER = mat("M_Mouthpiece", (0.012, 0.012, 0.013), rough=0.22, spec=0.6)
M_SLEEVE = mat("M_Sleeve", (0.018, 0.020, 0.028), rough=0.9, spec=0.3)
M_PAD = mat("M_KeyPad", (0.62, 0.55, 0.45), rough=0.8)

col_cl = bpy.data.collections.new("Clarinet"); sc.collection.children.link(col_cl)


def link(ob, col=col_cl):
    col.objects.link(ob)
    return ob


def mesh_obj(name, V, F, material, col=col_cl, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in V], [], [tuple(f) for f in F])
    me.update()
    if smooth:
        me.shade_smooth()
    me.materials.append(material)
    ob = bpy.data.objects.new(name, me); link(ob, col)
    return ob


def lathe(name, prof, material, seg=72, cap_top=True, cap_bot=True):
    """prof: list of (z_cm, r_cm) bottom->top"""
    V, F = [], []
    for z, r in prof:
        for i in range(seg):
            a = 2 * math.pi * i / seg
            V.append((r * math.cos(a) * CM, r * math.sin(a) * CM, z * CM))
    n = len(prof)
    for j in range(n - 1):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg
            F.append((a, b, b + seg, a + seg))
    if cap_bot:
        V.append((0, 0, prof[0][0] * CM)); c = len(V) - 1
        for i in range(seg):
            F.append((c, (i + 1) % seg, i))
    if cap_top:
        V.append((0, 0, prof[-1][0] * CM)); c = len(V) - 1
        for i in range(seg):
            F.append(((n - 1) * seg + i, (n - 1) * seg + (i + 1) % seg, c))
    return mesh_obj(name, V, F, material)


def frame_at(th_deg, z):
    th = math.radians(th_deg)
    n = np.array([math.sin(th), -math.cos(th), 0.0]); t = np.array([math.cos(th), math.sin(th), 0.0])
    return np.column_stack([t, [0, 0, 1.0], n])


def place(ob, pos_cm, R):
    M = np.eye(4); M[:3, :3] = R; M[:3, 3] = np.asarray(pos_cm) * CM
    ob.matrix_world = Matrix(M.tolist())


def rounded_box(name, sx, sy, sz, material, bevel=0.35, col=col_cl):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= sx * CM; v.co.y *= sy * CM; v.co.z *= sz * CM
    bmesh.ops.bevel(bm, geom=bm.verts[:] + bm.edges[:], offset=min(sx, sy, sz) * CM * bevel, segments=3, affect="EDGES")
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.shade_smooth(); me.materials.append(material)
    ob = bpy.data.objects.new(name, me); link(ob, col)
    return ob


def cylinder(name, r, h, material, seg=32, col=col_cl):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r * CM, radius2=r * CM, depth=h * CM)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.shade_smooth(); me.materials.append(material)
    ob = bpy.data.objects.new(name, me); link(ob, col)
    return ob


def torus(name, R, r, material, col=col_cl):
    bm = bmesh.new()
    segs, rings = 40, 12
    vs = []
    for i in range(segs):
        a = 2 * math.pi * i / segs
        for j in range(rings):
            b = 2 * math.pi * j / rings
            x = (R + r * math.cos(b)) * math.cos(a); y = (R + r * math.cos(b)) * math.sin(a); z = r * math.sin(b)
            vs.append(bm.verts.new((x * CM, y * CM, z * CM)))
    for i in range(segs):
        for j in range(rings):
            a = vs[i * rings + j]; b = vs[((i + 1) % segs) * rings + j]
            c = vs[((i + 1) % segs) * rings + (j + 1) % rings]; d = vs[i * rings + (j + 1) % rings]
            bm.faces.new((a, b, c, d))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.shade_smooth(); me.materials.append(material)
    ob = bpy.data.objects.new(name, me); link(ob, col)
    return ob


def join(objs, name):
    activate(objs, objs[0])
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active; ob.name = name; ob.data.name = name
    return ob


# ------------------------------------------------------------------ clarinet body
bell = [(-56.0, 3.42), (-55.5, 3.40), (-54.0, 3.02), (-52.0, 2.60), (-50.0, 2.22), (-48.0, 1.94), (-46.0, 1.70), (-44.5, 1.60)]
lower = [(-44.5, 1.42), (-30.0, 1.42), (-24.6, 1.42), (-24.4, 1.60), (-23.2, 1.62)]
upper = [(-23.2, 1.36), (-2.0, 1.36), (-0.5, 1.42), (0.0, 1.45)]
barrel = [(0.0, 1.62), (1.0, 1.66), (3.0, 1.70), (5.0, 1.66), (6.0, 1.62)]
mpc = [(6.0, 1.42), (6.6, 1.42), (8.0, 1.38), (10.0, 1.30), (11.5, 1.22), (12.0, 1.18)]
body_parts = [lathe("cl_bell", bell, M_WOOD), lathe("cl_lower_joint", lower, M_WOOD), lathe("cl_upper_joint", upper, M_WOOD),
              lathe("cl_barrel", barrel, M_WOOD)]
mouth = lathe("cl_mouthpiece", mpc, M_RUBBER)
# beak: flattened cone toward the tip
beak = lathe("cl_beak", [(12.0, 1.18), (13.0, 1.02), (13.8, 0.80), (14.2, 0.45), (14.35, 0.05)], M_RUBBER)
beak.scale = (1.0, 0.72, 1.0); beak.location = (0, -0.0028, 0)
reed = rounded_box("cl_reed", 1.25, 0.14, 6.0, M_REED, bevel=0.3)
reed.location = (0, 0.0118, 0.112)
reed.rotation_euler = (math.radians(-3.5), 0, 0)
lig = lathe("cl_ligature", [(9.0, 1.36), (9.1, 1.40), (10.4, 1.34), (10.5, 1.30)], M_METAL)
rings = [lathe(f"cl_ring_{i}", [(z0, r), (z0 + 0.05, r + 0.05), (z1 - 0.05, r + 0.05), (z1, r)], M_METAL)
         for i, (z0, z1, r) in enumerate([(-56.2, -55.4, 3.44), (-44.9, -44.3, 1.68), (-23.5, -23.1, 1.66), (-0.3, 0.1, 1.70), (5.8, 6.2, 1.70)])]
body = join(body_parts, "Clarinet_Body")
trim = join([mouth, beak, lig] + rings, "Clarinet_Mouthpiece_Rings")

# ------------------------------------------------------------------ keys (one object per app key id)
key_objs = {}
for k, K in cl.KEYS.items():
    R = frame_at(K["th"], K["z"])
    rb = cl.body_radius(K["z"])
    parts = []
    if K["kind"] == "ring":
        rr = K["size"][0] * 0.48
        t = torus(f"k{k}_ring", rr, 0.085, M_METAL); place(t, np.array(cl.surf(K["th"], K["z"], 0.30)[0]), R); parts.append(t)
        h = cylinder(f"k{k}_hole", rr * 0.72, 0.6, M_HOLE); place(h, np.array(cl.surf(K["th"], K["z"], -0.24)[0]), R); parts.append(h)
        for s in (-1, 1):   # small posts
            pst = cylinder(f"k{k}_post{s}", 0.09, 0.32, M_METAL, seg=12)
            pp = np.array(cl.surf(K["th"] + s * 23, K["z"], 0.16)[0]); place(pst, pp, frame_at(K["th"] + s * 23, K["z"])); parts.append(pst)
    elif K["kind"] in ("spatula", "lever", "side"):
        w, L = K["size"]
        sp = rounded_box(f"k{k}_touch", w, L, 0.18, M_METAL, bevel=0.45)
        place(sp, np.array(cl.surf(K["th"], K["z"], K["off"])[0]), R); parts.append(sp)
        arm_ = cylinder(f"k{k}_arm", 0.07, K["off"] + 0.1, M_METAL, seg=10)
        Ra = np.column_stack([R[:, 0], R[:, 2], -R[:, 1]])
        place(arm_, np.array(cl.surf(K["th"], K["z"] + L * 0.35, K["off"] * 0.5)[0]), np.column_stack([R[:, 0], -R[:, 2], R[:, 1]]) @ np.diag([1, 1, 1]))
        arm_.rotation_euler = arm_.matrix_world.to_euler()
        # orient the arm radially
        Mr = np.eye(4); Mr[:3, :3] = np.column_stack([R[:, 0], R[:, 1], R[:, 2]]); Mr[:3, 3] = np.array(cl.surf(K["th"], K["z"] + L * 0.35, K["off"] * 0.5)[0]) * CM
        arm_.matrix_world = Matrix(Mr.tolist())
        parts.append(arm_)
    else:  # linked cap / pad cup
        r = K["size"][0] * 0.5
        cup = cylinder(f"k{k}_cup", r, 0.22, M_METAL); place(cup, np.array(cl.surf(K["th"], K["z"], K["off"])[0]), R); parts.append(cup)
    key_objs[k] = join(parts, f"key_{k:02d}") if len(parts) > 1 else parts[0]
    key_objs[k].name = f"key_{k:02d}"
    key_objs[k]["app_key_id"] = k; key_objs[k]["key_name"] = K["name"]
# thumb rest
tr = rounded_box("thumb_rest_plate", 1.1, 1.8, 0.2, M_METAL, bevel=0.4)
place(tr, np.array(cl.surf(180, cl.THUMB_REST["z"] + 0.3, 0.12)[0]), frame_at(180, cl.THUMB_REST["z"]))
hook = rounded_box("thumb_rest_hook", 1.0, 0.28, 1.1, M_METAL, bevel=0.4)
place(hook, np.array(cl.surf(180, cl.THUMB_REST["z"] - 0.05, 0.60)[0]), frame_at(180, cl.THUMB_REST["z"]))
thumbrest = join([tr, hook], "Thumb_Rest")
# decorative axles
axles = []
for th, z0, z1 in [(42, -3.5, -16.0), (-40, -9.0, -22.0), (-32, -25.0, -35.0), (35, -17.0, -22.5), (150, -5.0, -8.6)]:
    zc = (z0 + z1) / 2; h = abs(z1 - z0)
    a = cylinder(f"axle_{th}", 0.09, h, M_METAL, seg=12)
    p = np.array(cl.surf(th, zc, 0.42)[0])
    M = np.eye(4); M[:3, 3] = p * CM; a.matrix_world = Matrix(M.tolist()); axles.append(a)
join(axles, "Key_Axles")
print("clarinet built")

# ------------------------------------------------------------------ hands: pose to the hold (rest) and bake as new rest
def skel_from(o, mirror=False):
    q = o["q"]
    pose = {}
    for f in hg.FINGERS:
        a = np.degrees(q[f]); pose[f] = dict(abd=a[0], twist=a[1], mcp=a[2], pip=a[3], dip=a[4])
    t = np.degrees(q["thumb"])
    pose["thumb"] = dict(cmc_abd=t[0], cmc_flex=t[1], cmc_twist=t[2], mcp_abd=t[3], mcp=t[4], ip=t[5])
    return hg.Skeleton(pose=pose, wrist_R=np.array(o["wrist_R"]), wrist_pos=np.array(o["wrist_p"]))


def conj_left(q, loc):
    w, x, y, z = q
    return np.array([w, x, -y, -z]), np.array([-loc[0], loc[1], loc[2]])


bind = hg.Skeleton()
rest = {"R": skel_from(POSE["rest"]["R"]), "L": skel_from(POSE["rest"]["L"])}


def apply_pose(arm, basis, left=False):
    for name, (q, loc) in basis.items():
        if left:
            q, loc = conj_left(q, loc)
        pb = arm.pose.bones[name]; pb.rotation_mode = "QUATERNION"
        pb.rotation_quaternion = Quaternion(q.tolist()); pb.location = Vector((loc * CM).tolist())
    bpy.context.view_layer.update()


for side, armname, meshname in (("R", "Hand_R_Armature", "Hand_R"), ("L", "Hand_L_Armature", "Hand_L")):
    arm = bpy.data.objects[armname]; me = bpy.data.objects[meshname]
    arm.data.pose_position = "POSE"
    apply_pose(arm, basis_rotations(bind, rest[side]), left=(side == "L"))
    activate([me], me)
    bpy.ops.object.modifier_apply(modifier="Armature")
    me.parent = None
    me.matrix_world = Matrix.Identity(4)

# combined armature with L_/R_ prefixes, rest = hold rest pose
arm_data = bpy.data.armatures.new("Hands_Armature")
arm = bpy.data.objects.new("Hands_Armature", arm_data); sc.collection.objects.link(arm)
activate([arm], arm)
bpy.ops.object.mode_set(mode="EDIT")
lengths = {b.name: b.length for b in bpy.data.objects["Hand_R_Armature"].data.bones}
for side in ("L", "R"):
    sk = rest[side]
    for name in hg.JOINT_ORDER:
        p, R = sk.joints[name]
        Y, Z = R[:, 1], R[:, 2]
        if side == "L":
            p, Y, Z = S @ p, S @ Y, S @ Z
        eb = arm_data.edit_bones.new(f"{side}_{name}")
        eb.head = Vector((p * CM).tolist()); eb.tail = Vector((p * CM + Y * lengths[name]).tolist())
        eb.align_roll(Vector(Z.tolist()))
    for name in hg.JOINT_ORDER:
        par = hg.PARENT[name]
        if par:
            arm_data.edit_bones[f"{side}_{name}"].parent = arm_data.edit_bones[f"{side}_{par}"]
bpy.ops.object.mode_set(mode="OBJECT")
for b in arm_data.bones:
    if b.name.endswith("-tip"):
        b.use_deform = False
for side, meshname in (("L", "Hand_L"), ("R", "Hand_R")):
    me = bpy.data.objects[meshname]
    for vg in me.vertex_groups:
        vg.name = f"{side}_{vg.name}"
    me.parent = arm
    mod = me.modifiers.new("Armature", "ARMATURE"); mod.object = arm
for o in ("Hand_R_Armature", "Hand_L_Armature"):
    bpy.data.objects.remove(bpy.data.objects[o], do_unlink=True)

# ------------------------------------------------------------------ sleeves (rigid to the wrist bone)
for side in ("L", "R"):
    sk = rest[side]
    p, R = sk.joints["wrist"]
    if side == "L":
        p = S @ p; R = S @ R @ np.diag([-1, 1, 1])
    X, Y, Z = R[:, 0], R[:, 1], R[:, 2]
    V, F = [], []
    seg = 40
    stations = [(-3.6, 3.30, 2.40), (-3.4, 3.42, 2.52), (-4.2, 3.48, 2.58), (-12.0, 3.85, 2.85), (-24.0, 4.3, 3.2)]
    for (yy, a, b) in stations:
        for i in range(seg):
            t = 2 * math.pi * i / seg
            q = p + Y * yy + X * (a * math.cos(t) + 0.15) + Z * (b * math.sin(t) + 0.05)
            V.append(tuple(q * CM))
    for j in range(len(stations) - 1):
        for i in range(seg):
            a_, b_ = j * seg + i, j * seg + (i + 1) % seg
            F.append((a_, a_ + seg, b_ + seg, b_))
    sl = mesh_obj(f"Sleeve_{side}", V, F, M_SLEEVE, col=sc.collection)
    activate([sl], sl)
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode="OBJECT")
    sol = sl.modifiers.new("solid", "SOLIDIFY"); sol.thickness = 0.0025
    bpy.ops.object.modifier_apply(modifier="solid")
    vg = sl.vertex_groups.new(name=f"{side}_wrist"); vg.add(list(range(len(sl.data.vertices))), 1.0, "REPLACE")
    sl.parent = arm; m2 = sl.modifiers.new("Armature", "ARMATURE"); m2.object = arm

# ------------------------------------------------------------------ actions: one per fingering (+ rest)
sc.render.fps = 24
arm.animation_data_create()
names = list(POSE.keys())
for nid in names:
    act = bpy.data.actions.new(nid); act.use_fake_user = True
    arm.animation_data.action = act
    for side in ("L", "R"):
        B = basis_rotations(rest[side], skel_from(POSE[nid][side]))
        for name, (q, loc) in B.items():
            if side == "L":
                q, loc = conj_left(q, loc)
            pb = arm.pose.bones[f"{side}_{name}"]; pb.rotation_mode = "QUATERNION"
            pb.rotation_quaternion = Quaternion(q.tolist()); pb.location = Vector((loc * CM).tolist())
            for fr in (0, 1):
                pb.keyframe_insert("rotation_quaternion", frame=fr)
                if name == "wrist":
                    pb.keyframe_insert("location", frame=fr)
arm.animation_data.action = bpy.data.actions["rest"]
sc.frame_start, sc.frame_end = 0, 1
print("actions", len(names))

# metadata for the app
arm["app_note_clips"] = json.dumps({n: POSE[n]["L"]["labels"] | {"R_" + k: v for k, v in POSE[n]["R"]["labels"].items()} for n in names})
bpy.ops.wm.save_as_mainfile(filepath=OUTBLEND)
print("saved", OUTBLEND)

# ------------------------------------------------------------------ export the scene GLB
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=OUTGLB, export_format="GLB", use_selection=False, export_yup=True,
                          export_texcoords=True, export_normals=True, export_tangents=True, export_materials="EXPORT", export_image_format="AUTO",
                          export_skins=True, export_def_bones=False, export_animations=True, export_animation_mode="ACTIONS",
                          export_force_sampling=True, export_frame_range=False, export_anim_single_armature=True,
                          export_cameras=False, export_lights=False, export_extras=True, export_morph=False)
print("exported", OUTGLB, os.path.getsize(OUTGLB) // 1024, "KB")
