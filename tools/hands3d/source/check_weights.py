import sys, bpy, numpy as np, bmesh
bpy.ops.wm.open_mainfile(filepath=sys.argv[sys.argv.index('--')+1])
ob = bpy.data.objects.get("hand_R") or bpy.data.objects.get("Hand_R")
me = ob.data
names = {g.index: g.name for g in ob.vertex_groups}
tot = np.zeros(len(me.vertices)); cnt = {}
for v in me.vertices:
    for g in v.groups:
        tot[v.index] += g.weight; cnt[names[g.group]] = cnt.get(names[g.group], 0) + (g.weight > 0.01)
print("verts", len(me.vertices), "unweighted", int((tot < 1e-4).sum()))
for n in sorted(cnt): print(f"  {n:34s} {cnt[n]}")
bm = bmesh.new(); bm.from_mesh(me)
bm.verts.ensure_lookup_table()
# connected components
seen = set(); comps = []
for v in bm.verts:
    if v.index in seen: continue
    stack = [v]; seen.add(v.index); n = 0
    while stack:
        x = stack.pop(); n += 1
        for e in x.link_edges:
            o = e.other_vert(x)
            if o.index not in seen: seen.add(o.index); stack.append(o)
    comps.append(n)
print("components", sorted(comps, reverse=True)[:8], "nonmanifold edges", sum(1 for e in bm.edges if not e.is_manifold))
