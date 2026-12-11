"""Optimise the clarinet hold for one hand and save the wrist pose + plot.
usage: python run_hold.py <R|L> <iters>
"""
import sys, os, time, json, pickle
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import handgeo as hg, clarinet as cl, ik

side = sys.argv[1]; iters = int(sys.argv[2])
t = time.time()
x, T, cache = ik.optimise_hold(side, iters=iters)
print("time", round(time.time() - t, 1))
pickle.dump(dict(x=x, cache=cache), open(os.path.join(HERE, "tmp", f"hold_{side}.pkl"), "wb"))

import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
Rw, pw = ik.wrist_from(x)
fig, axs = plt.subplots(1, 3, figsize=(15, 7))
views = [("front (x-z)", 0, 2), ("side (y-z)", 1, 2), ("top (x-y)", 0, 1)]
for ax, (title, a, b) in zip(axs, views):
    ax.set_title(title); ax.set_aspect("equal")
    # clarinet outline
    zs = np.linspace(-45, 2, 50)
    rr = np.array([cl.body_radius(z) for z in zs])
    if b == 2:
        ax.plot(rr, zs, "k-", lw=0.8); ax.plot(-rr, zs, "k-", lw=0.8)
    else:
        th = np.linspace(0, 2 * np.pi, 60); ax.plot(1.4 * np.cos(th), 1.4 * np.sin(th), "k-")
    for k in cl.KEYS:
        p, n = ik.kp(k, side == "L")
        ax.plot(p[a], p[b], "o", ms=3, color="red" if cl.KEYS[k]["kind"] != "linked" else "gray")
        ax.annotate(str(k), (p[a], p[b]), fontsize=6)
    for f, labels in T.items():
        for lab in labels:
            q = cache[(f, lab)]
            ch = ik.thumb_fk(q, Rw, pw) if f == "thumb" else ik.finger_fk(f, q, Rw, pw)
            pts = np.array([ch["m"], ch["pip"], ch["dip"], ch["tip"]])
            ax.plot(pts[:, a], pts[:, b], "-", lw=1.2, alpha=0.5 if lab == "hover" else 1.0,
                    color={"thumb": "C0", "index": "C1", "middle": "C2", "ring": "C3", "pinky": "C4"}[f])
    # palm outline
    pts = np.array([pw] + [pw + Rw @ ik.LOC[f]["m"] for f in ik.FING] + [pw])
    ax.plot(pts[:, a], pts[:, b], "k--", lw=0.8)
    ax.plot(pw[a], pw[b], "ks")
    ax.grid(alpha=0.3)
plt.tight_layout(); plt.savefig(os.path.join(HERE, "tmp", f"hold_{side}.png"), dpi=80)
print("plot saved")
