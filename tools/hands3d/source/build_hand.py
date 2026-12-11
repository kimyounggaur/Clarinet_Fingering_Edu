"""Build the high-resolution right-hand surface from the SDF.
usage: python build_hand.py <voxel_cm> <out.npz>
"""
import sys, os, subprocess, time, struct
import numpy as np
from skimage import measure
sys.path.insert(0, os.path.dirname(__file__))
import handgeo as hg

HERE = os.path.dirname(os.path.abspath(__file__))
EXE = os.path.join(HERE, "sdf_eval")
TMP = os.path.join(HERE, "tmp"); os.makedirs(TMP, exist_ok=True)


def write_prims(fn, recs, dims=(1, 1, 1), origin=(0, 0, 0), vs=1.0):
    with open(fn, "wb") as f:
        f.write(struct.pack("3i", *dims))
        f.write(struct.pack("4f", *origin, vs))
        f.write(struct.pack("i", len(recs)))
        f.write(np.asarray(recs, np.float32).tobytes())


def cast_rays(recs, origins, dirs, tmax):
    fn = os.path.join(TMP, "p_rays.bin"); write_prims(fn, recs)
    r = np.concatenate([origins, dirs, np.full((len(origins), 1), tmax)], 1).astype(np.float32)
    rf = os.path.join(TMP, "rays.bin"); r.tofile(rf)
    of = os.path.join(TMP, "rays_out.bin")
    subprocess.run([EXE, "rays", fn, rf, of], check=True)
    return np.fromfile(of, np.float32)


def palm_creases(sk, recs):
    """ray-cast palm line control points onto the palmar surface; return groove primitives"""
    pr = hg.Prims()
    for name, (pts, r) in hg.palm_crease_paths().items():
        # densify the polyline
        pts = np.array(pts, float)
        dense = []
        for a, b in zip(pts[:-1], pts[1:]):
            for t in np.linspace(0, 1, 4, endpoint=False):
                dense.append(a + (b - a) * t)
        dense.append(pts[-1]); dense = np.array(dense)
        org = np.array([sk.W((x, y, -5.0)) for x, y in dense])
        d = sk.wR @ np.array([0, 0, 1.0]); dirs = np.repeat(d[None], len(org), 0)
        t = cast_rays(recs, org, dirs, 6.0)
        hit = org + dirs * t[:, None]
        ok = t > 0
        hit = hit[ok]
        n = len(hit)
        for i in range(n - 1):
            # taper the groove at both ends
            u = i / max(n - 2, 1)
            taper = np.sin(np.pi * min(max(u, 0.02), 0.98)) ** 0.5
            rr = r * (0.45 + 0.55 * taper)
            pr.groove(hit[i], hit[i + 1], rr, k=0.035)
    return pr.recs


def build(sk, vs, out, details=True, verbose=True):
    t0 = time.time()
    pr = hg.build_prims(sk, details=details)
    recs = list(pr.recs)
    if details:
        recs += palm_creases(sk, np.array(recs))
    recs = np.array(recs, np.float32)
    # grid bounds from primitive boxes
    lo = recs[:, 3:6].min(0) - 0.2; hi = recs[:, 6:9].max(0) + 0.2
    # union boxes only (subtractive boxes are inside)
    un = recs[recs[:, 1] == 0]
    lo = un[:, 3:6].min(0) - 0.15; hi = un[:, 6:9].max(0) + 0.15
    dims = np.ceil((hi - lo) / vs).astype(int) + 1
    fn = os.path.join(TMP, "p_grid.bin"); write_prims(fn, recs, tuple(int(x) for x in dims), tuple(lo), vs)
    of = os.path.join(TMP, "grid.raw")
    subprocess.run([EXE, "grid", fn, of], check=True)
    g = np.fromfile(of, np.float32).reshape(dims)
    t1 = time.time()
    verts, faces, normals, _ = measure.marching_cubes(g, 0.0, spacing=(vs, vs, vs), allow_degenerate=False)
    verts = verts + lo
    t2 = time.time()
    if verbose:
        print(f"prims={len(recs)} grid={tuple(dims)} ({np.prod(dims)/1e6:.1f}M) sdf={t1-t0:.1f}s mc={t2-t1:.1f}s verts={len(verts)} faces={len(faces)}")
    np.savez_compressed(out, verts=verts.astype(np.float32), faces=faces.astype(np.int32), normals=-normals.astype(np.float32))
    return verts, faces


if __name__ == "__main__":
    vs = float(sys.argv[1]); out = sys.argv[2]
    sk = hg.Skeleton()
    build(sk, vs, out)
