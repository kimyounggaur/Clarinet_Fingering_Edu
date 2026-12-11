"""Stage 3: build the mirrored left hand and export standalone hand GLBs (WebXR joint names, bind pose).
usage: python blender_export_hands.py -- <stage2.blend> <outdir> <stage3.blend>
"""
import sys, os, math
import numpy as np
import bpy, bmesh
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import handgeo as hg

argv = sys.argv[sys.argv.index("--") + 1:]
SRC, OUTDIR, OUTBLEND = argv
os.makedirs(OUTDIR, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=SRC)
CM = 0.01
S = np.diag([-1.0, 1, 1])


def activate(obs, active):
    bpy.ops.object.select_all(action="DESELECT")
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = active


hp = bpy.data.objects.get("hand_R_highpoly")
if hp:
    bpy.data.objects.remove(hp, do_unlink=True)
armR = bpy.data.objects["Armature_R"]; handR = bpy.data.objects["hand_R"]
armR.data.pose_position = "POSE"
for pb in armR.pose.bones:
    pb.rotation_mode = "QUATERNION"; pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
handR.name = "Hand_R"; handR.data.name = "Hand_R"
armR.name = "Hand_R_Armature"; armR.data.name = "Hand_R_Armature"
for m in handR.data.color_attributes[:]:
    handR.data.color_attributes.remove(m)

# ---------------- left hand: mirrored mesh + mirrored armature
meL = handR.data.copy(); meL.name = "Hand_L"
bm = bmesh.new(); bm.from_mesh(meL)
bmesh.ops.scale(bm, vec=(-1, 1, 1), verts=bm.verts)
bmesh.ops.reverse_faces(bm, faces=bm.faces)
bm.to_mesh(meL); bm.free(); meL.update()
handL = bpy.data.objects.new("Hand_L", meL); bpy.context.scene.collection.objects.link(handL)
for vg in handR.vertex_groups:
    handL.vertex_groups.new(name=vg.name)
# copy weights (vertex order preserved)
for v in handR.data.vertices:
    for g in v.groups:
        handL.vertex_groups[g.group].add([v.index], g.weight, "REPLACE")
armL_data = bpy.data.armatures.new("Hand_L_Armature")
armL = bpy.data.objects.new("Hand_L_Armature", armL_data); bpy.context.scene.collection.objects.link(armL)
activate([armL], armL)
bpy.ops.object.mode_set(mode="EDIT")
for b in armR.data.bones:
    eb = armL_data.edit_bones.new(b.name)
    M = np.array(b.matrix_local)
    head = S @ M[:3, 3]; Y = S @ M[:3, 1]; Z = S @ M[:3, 2]
    eb.head = Vector(head.tolist()); eb.tail = Vector((head + Y * b.length).tolist())
    eb.align_roll(Vector(Z.tolist()))
for b in armR.data.bones:
    if b.parent:
        armL_data.edit_bones[b.name].parent = armL_data.edit_bones[b.parent.name]
bpy.ops.object.mode_set(mode="OBJECT")
for b in armR.data.bones:
    armL_data.bones[b.name].use_deform = b.use_deform
handL.parent = armL
mod = handL.modifiers.new("Armature", "ARMATURE"); mod.object = armL
print("left hand built", len(handL.data.vertices))


def export(arm, mesh, fn):
    activate([arm, mesh], arm)
    bpy.ops.export_scene.gltf(filepath=fn, export_format="GLB", use_selection=True, export_yup=True,
                              export_apply=False, export_texcoords=True, export_normals=True, export_tangents=True,
                              export_materials="EXPORT", export_image_format="AUTO", export_skins=True,
                              export_def_bones=False, export_animations=False, export_morph=False,
                              export_cameras=False, export_lights=False, export_extras=False)
    print("exported", fn, os.path.getsize(fn) // 1024, "KB")


export(armR, handR, os.path.join(OUTDIR, "hand_right.glb"))
export(armL, handL, os.path.join(OUTDIR, "hand_left.glb"))
bpy.ops.wm.save_as_mainfile(filepath=OUTBLEND)
print("saved", OUTBLEND)
