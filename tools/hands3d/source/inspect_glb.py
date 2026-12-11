import json, struct, sys
for fn in sys.argv[1:]:
    b = open(fn, "rb").read()
    magic, ver, length = struct.unpack("<4sII", b[:12])
    clen, ctype = struct.unpack("<I4s", b[12:20])
    j = json.loads(b[20:20 + clen])
    anims = j.get("animations", [])
    print(fn.split("/")[-1], f"{len(b)/1e6:.1f}MB", "nodes", len(j.get("nodes", [])), "meshes", len(j.get("meshes", [])),
          "skins", len(j.get("skins", [])), "joints/skin", [len(s["joints"]) for s in j.get("skins", [])],
          "materials", [m["name"] for m in j.get("materials", [])], "images", len(j.get("images", [])),
          "anims", len(anims))
    if anims:
        print("  first anims:", [a["name"] for a in anims[:6]], "... channels in first:", len(anims[0]["channels"]))
    names = [n.get("name") for n in j["nodes"]]
    print("  sample nodes:", [n for n in names if n and (n.startswith("key_") or "wrist" in n or n.startswith("Hand") or n.startswith("Sleeve"))][:12])
    tri = 0
    for m in j["meshes"]:
        for p in m["primitives"]:
            if "indices" in p: tri += j["accessors"][p["indices"]]["count"] // 3
    print("  triangles", tri)
